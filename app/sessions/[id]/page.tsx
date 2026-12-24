import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3, MapPin, Pencil, UserRound, UsersRound, Wallet } from "lucide-react";
import { ExpenseManager } from "@/components/expense-manager";
import { BankPaymentCard } from "@/components/bank-payment-card";
import { SessionShareControl } from "@/components/session-share-control";
import { CloseSessionButton } from "@/components/close-session-button";
import { SessionRosterButton } from "@/components/session-roster-button";
import { PaymentConfirmationButton } from "@/components/payment-confirmation-button";
import { Badge, Card, PageHeading } from "@/components/ui";
import { longDate, money } from "@/lib/format";
import { getSessionDetail } from "@/lib/supabase/data";
import { createSupabasePublicServerClient } from "@/lib/supabase/public-server";

export default async function SessionDetailPage({ params }: { params: { id: string } }) {
  const detail = await getSessionDetail(params.id);
  if (!detail) notFound();
  const settings = detail.teamSettings;
  const { session, participants, expenses, expectedVnd, collectedVnd, outstandingVnd, expensesVnd, unallocatedVnd } = detail;
  const activeParticipants = participants.filter((participant) => participant.status !== "declined");
  const sortedParticipants = [...participants].sort((a, b) => (
    Number(a.is_session_guest) - Number(b.is_session_guest)
    || a.member_name_snapshot.localeCompare(b.member_name_snapshot, "vi")
  ));
  const maleCount = activeParticipants.filter((participant) => participant.gender === "male").length;
  const femaleCount = activeParticipants.filter((participant) => participant.gender === "female").length;
  const unknownGenderCount = activeParticipants.length - maleCount - femaleCount;
  const supabase = createSupabasePublicServerClient();
  const qrImageUrl = settings.qr_storage_path
    ? settings.qr_storage_path.startsWith("https://")
      ? settings.qr_storage_path
      : supabase.storage.from("team-bank-qr").getPublicUrl(settings.qr_storage_path).data.publicUrl
    : null;

  return (
    <>
      <Link href="/sessions" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand"><ArrowLeft size={16} />Quay lại danh sách</Link>
      <PageHeading eyebrow="Chi tiết buổi đánh" title={session.title} description={longDate(session.session_date)} action={<div className="flex flex-wrap gap-2"><SessionShareControl sessionId={session.id} initialShareEnabled={Boolean(session.share_token_hash)} />{session.status === "scheduled" && <SessionRosterButton sessionId={session.id} locked={Boolean(session.roster_locked_at)} />}{session.status === "scheduled" && <CloseSessionButton sessionId={session.id} />}<Link href={`/sessions/${session.id}/edit`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand"><Pencil size={16} />Chỉnh sửa</Link></div>} />

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-5 sm:p-7">
          <div className="flex items-start justify-between"><div><Badge tone={session.status === "scheduled" ? "green" : session.status === "completed" ? "blue" : "gray"}>{session.status === "scheduled" ? "Sắp diễn ra" : session.status === "completed" ? "Đã hoàn thành" : "Đã hủy"}</Badge><h2 className="mt-4 text-xl font-bold text-ink">Thông tin buổi đánh</h2></div><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint text-brand"><CalendarDays size={22} /></span></div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Detail icon={<CalendarDays size={18} />} label="Ngày" value={longDate(session.session_date)} />
            <Detail icon={<Clock3 size={18} />} label="Thời gian" value={`${session.starts_at.slice(0, 5)} – ${session.ends_at.slice(0, 5)}`} />
            <Detail icon={<MapPin size={18} />} label="Địa điểm" value={session.venue} />
            <Detail icon={<UsersRound size={18} />} label="Sân" value={session.court_details || "Chưa cập nhật"} />
          </div>
          <div className="mt-7 rounded-2xl bg-[#f5f9f6] p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Ghi chú</p><p className="mt-2 whitespace-pre-wrap text-sm text-ink">{session.notes || "Chưa có ghi chú cho buổi đánh này."}</p></div>
        </Card>

        <Card className="p-5 sm:p-7">
          <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Wallet size={20} /></span><div><h2 className="font-bold text-ink">Tổng quan chi phí</h2><p className="text-xs text-muted">Dữ liệu đang lưu trong đội</p></div></div>
          <div className="mt-6 space-y-4">
            <Row label="Thành viên tham gia" value={`${activeParticipants.length} người · Nam ${maleCount} · Nữ ${femaleCount}${unknownGenderCount ? ` · Chưa rõ ${unknownGenderCount}` : ""}`} />
            <Row label="Danh sách" value={session.roster_locked_at ? "Đã chốt" : "Đang mở · chưa tính tiền"} />
            {session.roster_locked_at && <Row label="Dự kiến thu theo chia đều" value={money(expectedVnd)} bold />}
            {session.roster_locked_at && <Row label="Đã thu" value={money(collectedVnd)} />}
            <Row label="Tổng khoản chi" value={money(expensesVnd)} />
            {session.roster_locked_at && <div className="flex items-center justify-between border-t border-line pt-4"><span className="text-sm text-muted">Còn cần thu</span><span className="font-bold text-amber-700">{money(outstandingVnd)}</span></div>}
          </div>
        </Card>
      </div>
      {!session.roster_locked_at
        ? <div className="mt-5 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm leading-6 text-sky-900">Danh sách đang mở. Khoản phải trả sẽ được tính khi bạn chốt danh sách.</div>
        : unallocatedVnd > 0 && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Chưa có người tham gia để chia {money(unallocatedVnd)} chi phí. Thêm người tham gia để hệ thống phân bổ khoản phải trả.</div>}

      <div className="mt-5">
        <BankPaymentCard settings={settings} qrImageUrl={qrImageUrl} />
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-5">
          <div>
            <h2 className="font-bold text-ink">Danh sách tham gia</h2>
            <p className="mt-1 text-xs text-muted">{activeParticipants.length} người · Nam {maleCount} · Nữ {femaleCount}{unknownGenderCount ? ` · Chưa rõ ${unknownGenderCount}` : ""}</p>
          </div>
          <Badge tone={session.roster_locked_at ? "blue" : "green"}>{session.roster_locked_at ? "Đã chốt" : "Đang nhận đăng ký"}</Badge>
        </div>
        {participants.length === 0
          ? <p className="p-8 text-center text-sm text-muted">Chưa có người tham gia.</p>
          : <div
            role="region"
            aria-label="Danh sách tham gia"
            tabIndex={participants.length >= 10 ? 0 : undefined}
            className={`overflow-x-auto ${participants.length >= 10 ? "max-h-[32rem] overflow-y-auto overscroll-contain" : ""}`}
          >
            <table className="w-full min-w-[960px] table-fixed text-left">
              <colgroup>
                <col className="w-[7%]" />
                <col className="w-[31%]" />
                <col className="w-[15%]" />
                <col className="w-[15%]" />
                <col className="w-[17%]" />
                <col className="w-[15%]" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-2 py-3 text-center">STT</th>
                  <th scope="col" className="px-4 py-3 sm:px-5">Thành viên</th>
                  <th scope="col" className="px-3 py-3">Tham gia</th>
                  <th scope="col" className="px-3 py-3">Phải trả</th>
                  <th scope="col" className="px-3 py-3">Thanh toán</th>
                  <th scope="col" className="px-3 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
            {sortedParticipants.map((participant, index) => {
              const isDeclined = participant.status === "declined";
              const participantStatus = isDeclined
                ? "Đã rút khỏi buổi"
                : participant.status === "attended"
                  ? "Đã tham gia"
                  : participant.status === "absent"
                    ? "Vắng mặt"
                    : "Đã xác nhận";
              const paymentStatus = !session.roster_locked_at
                ? "Chưa chốt"
                : isDeclined
                  ? "—"
                  : participant.payment_status === "paid"
                    ? `Đã thu ${money(participant.payment_amount_vnd ?? 0)}`
                    : participant.payment_status === "waived"
                      ? "Miễn thu"
                      : participant.payment_status === "refunded"
                        ? "Đã hoàn"
                        : participant.reported_paid_at
                          ? "Đã báo thanh toán"
                          : "Chưa ghi nhận";
              return <tr key={participant.id} className={`text-sm ${isDeclined ? "opacity-60" : ""}`}>
                <td className="px-2 py-3 text-center text-xs tabular-nums text-muted">{index + 1}</td>
                <td className="px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-ink">{participant.member_name_snapshot}</span>
                    {participant.gender === "male"
                      ? <span role="img" aria-label="Nam" className="shrink-0 text-lg font-bold leading-none text-sky-600">♂</span>
                      : participant.gender === "female"
                        ? <span role="img" aria-label="Nữ" className="shrink-0 text-lg font-bold leading-none text-pink-600">♀</span>
                        : <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><UserRound size={14} aria-hidden="true" />Chưa rõ</span>}
                    {participant.is_session_guest && <span className="shrink-0 text-xs text-muted">Vãng lai</span>}
                  </div>
                </td>
                <td className="px-3 py-3 text-xs text-muted">{participantStatus}</td>
                <td className="px-3 py-3 text-xs text-ink">{session.roster_locked_at && !isDeclined ? money(participant.payment_due_vnd) : <span className="text-muted">{isDeclined ? "—" : "Chưa chốt"}</span>}</td>
                <td className="px-3 py-3 text-xs text-muted">{paymentStatus}</td>
                <td className="px-3 py-3 text-right">
                  {session.roster_locked_at && !isDeclined && participant.payment_status === "pending" && participant.payment_id && participant.payment_due_vnd > 0
                    ? <PaymentConfirmationButton paymentId={participant.payment_id} />
                    : <span className="text-muted">—</span>}
                </td>
              </tr>;
            })}
              </tbody>
            </table>
          </div>}
      </Card>

      <ExpenseManager
        sessionId={session.id}
        initialExpenses={expenses}
        participants={activeParticipants.map((participant) => ({
          member_id: participant.member_id,
          member_name: participant.member_name_snapshot,
        }))}
        allocationHistory={detail.expenseAllocationHistory}
        hasConfirmedPayments={detail.hasConfirmedPayments}
      />
    </>
  );
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="flex gap-3"><span className="mt-0.5 text-brand">{icon}</span><span><span className="block text-xs text-muted">{label}</span><strong className="mt-1 block text-sm text-ink">{value}</strong></span></div>;
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted">{label}</span><span className={`text-sm ${bold ? "font-bold text-ink" : "font-medium text-ink"}`}>{value}</span></div>;
}
