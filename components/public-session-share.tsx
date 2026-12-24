"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import type { infer as Infer } from "zod";
import { CalendarDays, Clock3, LoaderCircle, MapPin, RefreshCw, Trash2, UserPlus, UserRound, UsersRound, X } from "lucide-react";
import { BankPaymentCard } from "@/components/bank-payment-card";
import { Button, Card, PageHeading } from "@/components/ui";
import { longDate, money } from "@/lib/format";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { publicSessionShareSchema, publicShareRequestSchema } from "@/lib/validation";

type ShareData = Infer<typeof publicSessionShareSchema>;
const SHARE_TOKEN_STORAGE_KEY = "rallyteam.public-share-token";

export function PublicSessionShare({ initialToken }: { initialToken?: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [share, setShare] = useState<ShareData | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);
  const [reportedPaymentOverrides, setReportedPaymentOverrides] = useState<Record<string, boolean>>({});
  const [participantName, setParticipantName] = useState("");
  const [participantGender, setParticipantGender] = useState<"male" | "female" | "">("");
  const [addingParticipant, setAddingParticipant] = useState(false);
  const [participantToRemove, setParticipantToRemove] = useState<{ id: string; name: string } | null>(null);
  const [removingParticipant, setRemovingParticipant] = useState(false);
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const loadShare = useCallback(async (shareToken: string, showLoading = false): Promise<boolean> => {
    if (showLoading) setLoading(true);
    try {
      const response = await fetch("/api/public-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action: "read", token: shareToken }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        if (response.status === 404) {
          window.sessionStorage.removeItem(SHARE_TOKEN_STORAGE_KEY);
          setShare(null);
          setToken(null);
          setMessage("Liên kết chia sẻ không hợp lệ hoặc đã bị thu hồi.");
          return false;
        }
        const error = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Không thể tải thông tin chia sẻ.";
        setMessage(error);
        return true;
      }
      const parsed = publicSessionShareSchema.safeParse(result);
      if (!parsed.success) {
        setMessage("Dữ liệu chia sẻ không đúng định dạng.");
        return true;
      }
      setShare(parsed.data);
      setMessage("");
      return true;
    } catch {
      setMessage("Lỗi kết nối. Kiểm tra mạng rồi tải lại trang.");
      return true;
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  async function reportPayment(paymentId: string, reportedPaid: boolean) {
    if (!token || updatingPaymentId) return;
    setReportedPaymentOverrides((current) => ({ ...current, [paymentId]: reportedPaid }));
    setUpdatingPaymentId(paymentId);
    setMessage("");
    try {
      const response = await fetch("/api/public-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          action: "report_payment",
          token,
          payment_id: paymentId,
          reported_paid: reportedPaid,
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const error = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Không thể cập nhật trạng thái thanh toán.";
        setMessage(error);
        setReportedPaymentOverrides((current) => {
          const next = { ...current };
          delete next[paymentId];
          return next;
        });
        return;
      }
      await loadShare(token);
    } catch {
      setMessage("Lỗi kết nối. Kiểm tra mạng rồi thử lại.");
      setReportedPaymentOverrides((current) => {
        const next = { ...current };
        delete next[paymentId];
        return next;
      });
    } finally {
      setUpdatingPaymentId(null);
    }
  }

  async function addParticipant(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || addingParticipant) return;
    const parsed = publicShareRequestSchema.safeParse({
      action: "add_participant",
      token,
      name: participantName,
      gender: participantGender,
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Vui lòng nhập tên và chọn giới tính.");
      return;
    }

    setAddingParticipant(true);
    setMessage("");
    try {
      const response = await fetch("/api/public-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(parsed.data),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const error = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Không thể thêm người tham gia.";
        setMessage(error);
        return;
      }
      const added = z.object({ ok: z.literal(true), added: z.boolean() }).safeParse(result);
      if (!added.success) {
        setMessage("Phản hồi thêm người tham gia không hợp lệ.");
        return;
      }
      if (added.data.added) {
        setParticipantName("");
        setParticipantGender("");
      }
      await loadShare(token);
      setMessage(added.data.added ? "Đã thêm vào danh sách buổi đánh." : "Tên này đã có trong danh sách.");
    } catch {
      setMessage("Lỗi kết nối. Kiểm tra mạng rồi thử lại.");
    } finally {
      setAddingParticipant(false);
    }
  }

  async function removeParticipant() {
    if (!token || !participantToRemove || removingParticipant) return;
    const parsed = publicShareRequestSchema.safeParse({
      action: "remove_participant",
      token,
      participant_id: participantToRemove.id,
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Người tham gia không hợp lệ.");
      return;
    }

    setRemovingParticipant(true);
    setMessage("");
    try {
      const response = await fetch("/api/public-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(parsed.data),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const error = result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error
          : "Không thể xóa người tham gia.";
        setMessage(error);
        return;
      }
      const removed = z.object({ ok: z.literal(true), removed: z.literal(true) }).safeParse(result);
      if (!removed.success) {
        setMessage("Phản hồi xóa người tham gia không hợp lệ.");
        return;
      }
      setParticipantToRemove(null);
      await loadShare(token);
    } catch {
      setMessage("Lỗi kết nối. Kiểm tra mạng rồi thử lại.");
    } finally {
      setRemovingParticipant(false);
    }
  }

  useEffect(() => {
    if (!share?.team.team_name) return;
    document.title = `${share.team.team_name} | RallyMate`;
  }, [share?.team.team_name]);

  useEffect(() => {
    const hasFragment = window.location.hash.length > 1;
    const fragmentToken = window.location.hash.slice(1);
    window.history.replaceState(null, "", "/share");
    if (initialToken && !/^[A-Za-z0-9_-]{43}$/.test(initialToken)) {
      setMessage("Liên kết chia sẻ không hợp lệ hoặc đã bị thu hồi.");
      setLoading(false);
      return;
    }
    if (!initialToken && hasFragment && !/^[A-Za-z0-9_-]{43}$/.test(fragmentToken)) {
      setMessage("Liên kết chia sẻ không hợp lệ hoặc đã bị thu hồi.");
      setLoading(false);
      return;
    }
    const shareToken = initialToken ?? (hasFragment ? fragmentToken : window.sessionStorage.getItem(SHARE_TOKEN_STORAGE_KEY));
    if (!shareToken || !/^[A-Za-z0-9_-]{43}$/.test(shareToken)) {
      setMessage("Liên kết chia sẻ không hợp lệ hoặc đã bị thu hồi.");
      setLoading(false);
      return;
    }
    window.sessionStorage.setItem(SHARE_TOKEN_STORAGE_KEY, shareToken);
    setToken(shareToken);
    void loadShare(shareToken, true);
    const interval = window.setInterval(() => {
      void loadShare(shareToken).then((shouldContinue) => {
        if (!shouldContinue) window.clearInterval(interval);
      });
    }, 15000);
    return () => window.clearInterval(interval);
  }, [initialToken, loadShare]);

  if (loading) {
    return <div className="mx-auto max-w-5xl"><Card className="p-8 text-center text-sm text-muted"><RefreshCw className="mx-auto mb-3 animate-spin text-brand" size={22} />Đang tải thông tin buổi đánh...</Card></div>;
  }
  if (!share) {
    return <div className="mx-auto max-w-xl"><Card className="p-6 text-center"><h1 className="text-lg font-bold text-ink">Không mở được link chia sẻ</h1><p role="alert" className="mt-2 text-sm leading-6 text-rose-700">{message || "Liên kết không hợp lệ hoặc đã bị thu hồi."}</p><button type="button" onClick={() => window.location.reload()} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-sm font-semibold text-white">Tải lại</button></Card></div>;
  }

  const { session, team, expenses, participants, totals } = share;
  const sortedParticipants = [...participants].sort((a, b) => (
    Number(a.is_guest) - Number(b.is_guest) || a.name.localeCompare(b.name, "vi")
  ));
  const maleCount = participants.filter((participant) => participant.gender === "male").length;
  const femaleCount = participants.filter((participant) => participant.gender === "female").length;
  const unknownGenderCount = participants.length - maleCount - femaleCount;
  const qrImageUrl = team.qr_storage_path
    ? team.qr_storage_path.startsWith("https://")
      ? team.qr_storage_path
      : supabase.storage.from("team-bank-qr").getPublicUrl(team.qr_storage_path).data.publicUrl
    : null;

  return <div className="mx-auto max-w-5xl">
    <PageHeading eyebrow={team.team_name} title={session.title} description={`${longDate(session.session_date)} · Link chia sẻ công khai`} />
    {message && !participantToRemove && <p role="status" aria-live="polite" className="mb-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">{message}</p>}
    <Card className="mb-5 p-5 sm:p-7">
      <h2 className="font-bold text-ink">Thông tin buổi đánh</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Detail icon={<CalendarDays size={18} />} label="Ngày" value={longDate(session.session_date)} />
        <Detail icon={<Clock3 size={18} />} label="Thời gian" value={`${session.starts_at.slice(0, 5)} – ${session.ends_at.slice(0, 5)}`} />
        <Detail icon={<MapPin size={18} />} label="Địa điểm" value={`${session.venue}${session.court_details ? ` · ${session.court_details}` : ""}`} />
      </div>
    </Card>

    <div className="mb-5 grid gap-3 sm:grid-cols-3">
      <Summary label="Tổng chi phí" amount={totals.expenses_vnd} />
      {share.roster_locked
        ? <>
          <Summary label="Đã xác nhận" amount={totals.collected_vnd} />
          <Summary label="Còn thiếu" amount={totals.outstanding_vnd} />
        </>
        : <Card className="p-4 sm:col-span-2"><p className="text-sm font-semibold text-ink">Đang nhận đăng ký</p><p className="mt-1 text-xs leading-5 text-muted">Khoản phải trả sẽ được tính sau khi quản lý chốt danh sách.</p></Card>}
    </div>

    {expenses.length > 0 && <Card className="mb-5 overflow-hidden">
      <div className="border-b border-line px-5 py-4"><h2 className="font-bold text-ink">Các khoản chi</h2></div>
      <div className="divide-y divide-line px-5">{expenses.map((expense, index) => <div key={`${expense.description}-${index}`} className="flex items-center justify-between gap-3 py-3"><span className="text-sm text-ink">{expense.description}</span><strong className="text-sm text-ink">{money(expense.amount_vnd)}</strong></div>)}</div>
    </Card>}

    <div className="mb-5">
      <BankPaymentCard settings={team} qrImageUrl={qrImageUrl} />
    </div>

    <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-5">
          <div>
            <h2 className="font-bold text-ink">Thành viên và thanh toán</h2>
            <p className="mt-1 text-xs text-muted">{participants.length} người · Nam {maleCount} · Nữ {femaleCount}{unknownGenderCount ? ` · Chưa rõ ${unknownGenderCount}` : ""}</p>
          </div>
          <UsersRound size={20} className="text-brand" />
        </div>
        {participants.length
          ? <div
            role="region"
            aria-label="Danh sách thành viên"
            tabIndex={participants.length >= 10 ? 0 : undefined}
            className={`overflow-x-auto ${participants.length >= 10 ? "max-h-[32rem] overflow-y-auto overscroll-contain" : ""}`}
          >
            <table className="w-full min-w-[850px] table-fixed text-left">
              <colgroup>
                <col className="w-[7%]" />
                <col className="w-[29%]" />
                <col className="w-[17%]" />
                <col className="w-[24%]" />
                <col className="w-[16%]" />
                <col className="w-[7%]" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-2 py-3 text-center">STT</th>
                  <th scope="col" className="px-4 py-3 sm:px-5">Thành viên</th>
                  <th scope="col" className="px-3 py-3">Cần chuyển</th>
                  <th scope="col" className="px-3 py-3">Báo thanh toán</th>
                  <th scope="col" className="px-3 py-3">Trạng thái</th>
                  <th scope="col" className="px-2 py-3 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
              {sortedParticipants.map((participant, index) => {
            const paymentId = participant.payment_id;
            const isPaid = share.roster_locked && participant.payment_status === "paid";
            const paymentOverride = paymentId ? reportedPaymentOverrides[paymentId] : undefined;
            const isReportedPaid = share.roster_locked && (isPaid || (paymentOverride ?? (participant.reported_paid_at !== null)));
            const statusLabel = !share.roster_locked
              ? "Chưa chốt"
              : participant.payment_status === "paid"
                ? "Đã thu"
                : participant.payment_status === "waived"
                  ? "Miễn thu"
                  : participant.payment_status === "refunded"
                    ? "Đã hoàn"
                    : isReportedPaid
                      ? "Chờ xác nhận"
                      : "Chưa ghi nhận";
            return <tr key={participant.participant_id} className="text-sm">
              <td className="px-2 py-3 text-center text-xs tabular-nums text-muted">{index + 1}</td>
              <td className="px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-semibold text-ink">{participant.name}</span>
                  {participant.gender === "male"
                    ? <span role="img" aria-label="Nam" className="shrink-0 text-lg font-bold leading-none text-sky-600">♂</span>
                    : participant.gender === "female"
                      ? <span role="img" aria-label="Nữ" className="shrink-0 text-lg font-bold leading-none text-pink-600">♀</span>
                      : <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><UserRound size={14} aria-hidden="true" />Chưa rõ</span>}
                  {participant.is_guest && <span className="shrink-0 text-xs text-muted">Vãng lai</span>}
                </div>
              </td>
              <td className="px-3 py-3 text-xs text-ink">
                {share.roster_locked ? money(participant.amount_to_pay_vnd) : <span className="text-muted">Chưa chốt</span>}
              </td>
              <td className="px-3 py-3">
                {share.roster_locked && paymentId && participant.payment_status === "pending" && participant.amount_due_vnd > 0
                  ? <label title="Tôi đã thanh toán" className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={isReportedPaid}
                      disabled={updatingPaymentId !== null}
                      onChange={(event) => void reportPayment(paymentId, event.currentTarget.checked)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    Đã chuyển
                    {updatingPaymentId === paymentId && <RefreshCw size={13} className="animate-spin text-brand" />}
                  </label>
                  : isPaid && participant.paid_at
                    ? <span className="whitespace-nowrap text-xs text-emerald-700" title={`Xác nhận lúc ${new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(participant.paid_at))}`}>Đã xác nhận</span>
                    : <span className="text-xs text-muted">—</span>}
              </td>
              <td className="px-3 py-3">
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold ${isPaid ? "bg-emerald-50 text-emerald-800" : isReportedPaid ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{statusLabel}</span>
              </td>
              <td className="px-2 py-3 text-center">
                {share.can_add_participants
                  ? <button
                    type="button"
                    title={`Xóa ${participant.name} khỏi buổi đánh`}
                    aria-label={`Xóa ${participant.name} khỏi buổi đánh`}
                    disabled={removingParticipant}
                    onClick={() => {
                      setMessage("");
                      setParticipantToRemove({ id: participant.participant_id, name: participant.name });
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                  : <span className="text-muted">—</span>}
              </td>
            </tr>;
              })}
              </tbody>
            </table>
          </div>
          : <p className="p-6 text-sm text-muted">Chưa có thành viên tham gia.</p>}
        {share.can_add_participants && <form onSubmit={addParticipant} className="space-y-4 border-t border-line bg-slate-50/60 p-4 sm:p-5">
          <div className="flex items-center gap-2"><UserPlus size={17} className="text-brand" /><h3 className="text-sm font-bold text-ink">Đăng ký tham gia</h3></div>
          <label className="block text-sm font-medium text-ink">Họ và tên<input required maxLength={120} value={participantName} onChange={(event) => setParticipantName(event.currentTarget.value)} placeholder="Nhập tên của bạn" className="mt-2 h-11 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand" /></label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">Giới tính</legend>
            <div className="flex gap-2">
              {([{ value: "male", label: "Nam" }, { value: "female", label: "Nữ" }] as const).map((option) => (
                <label key={option.value} className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink">
                  <input type="radio" name="share-participant-gender" value={option.value} checked={participantGender === option.value} onChange={() => setParticipantGender(option.value)} required className="accent-emerald-600" />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" disabled={addingParticipant || !participantName.trim() || !participantGender}>
            {addingParticipant ? <RefreshCw size={16} className="animate-spin" /> : <UserPlus size={16} />}
            {addingParticipant ? "Đang thêm..." : "Thêm vào danh sách"}
          </Button>
        </form>}
    </Card>

    {participantToRemove && <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !removingParticipant) setParticipantToRemove(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !removingParticipant) setParticipantToRemove(null);
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="remove-participant-title"
        aria-describedby="remove-participant-description"
        className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
            <Trash2 size={22} aria-hidden="true" />
          </span>
          <button
            type="button"
            aria-label="Đóng"
            disabled={removingParticipant}
            onClick={() => setParticipantToRemove(null)}
            className="rounded-lg p-2 text-muted transition hover:bg-slate-100 hover:text-ink disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <h2 id="remove-participant-title" className="mt-4 text-lg font-bold text-ink">Xóa khỏi buổi đánh?</h2>
        <p id="remove-participant-description" className="mt-2 text-sm leading-6 text-muted">
          Gỡ <strong className="font-semibold text-ink">{participantToRemove.name}</strong> khỏi danh sách buổi này? Hồ sơ thành viên trong đội sẽ không bị xóa.
        </p>
        {message && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{message}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={removingParticipant} onClick={() => setParticipantToRemove(null)}>
            Hủy
          </Button>
          <Button type="button" variant="danger" disabled={removingParticipant} onClick={() => void removeParticipant()} aria-busy={removingParticipant}>
            {removingParticipant && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {removingParticipant ? "Đang xóa..." : "Xóa khỏi buổi"}
          </Button>
        </div>
      </section>
    </div>}

    <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      {share.roster_locked
        ? "Đánh dấu “Tôi đã thanh toán” chỉ là thông báo để quản lý kiểm tra. Khoản thu chỉ được ghi nhận sau khi quản lý xác nhận; thông tin không được đối chiếu tự động với ngân hàng."
        : "Danh sách đang mở; khoản phải trả và xác nhận thanh toán sẽ xuất hiện sau khi quản lý chốt danh sách."} Dữ liệu làm mới khoảng mỗi 15 giây.
    </p>
  </div>;
}

function Summary({ label, amount }: { label: string; amount: number }) {
  return <Card className="p-4"><p className="text-xs font-medium text-muted">{label}</p><p className="mt-2 text-xl font-bold text-ink">{money(amount)}</p></Card>;
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="flex gap-3"><span className="mt-0.5 text-brand">{icon}</span><span><span className="block text-xs text-muted">{label}</span><strong className="mt-1 block text-sm text-ink">{value}</strong></span></div>;
}
