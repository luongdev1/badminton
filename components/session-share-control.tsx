"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Link2, Link2Off, LoaderCircle, RefreshCw, X } from "lucide-react";
import { setSessionShare } from "@/app/sessions/actions";
import { Button } from "@/components/ui";

export function SessionShareControl({ sessionId, initialShareEnabled }: { sessionId: string; initialShareEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialShareEnabled);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [confirmation, setConfirmation] = useState<"regenerate" | "revoke" | null>(null);
  const [confirmationError, setConfirmationError] = useState("");
  const [pending, startTransition] = useTransition();

  function requestUpdate(shareEnabled: boolean) {
    if (shareEnabled && enabled) {
      setConfirmation("regenerate");
      setConfirmationError("");
      return;
    }
    if (!shareEnabled) {
      setConfirmation("revoke");
      setConfirmationError("");
      return;
    }
    update(shareEnabled, false);
  }

  function update(shareEnabled: boolean, confirmed: boolean) {
    setMessage("");
    setConfirmationError("");
    startTransition(async () => {
      try {
        const result = await setSessionShare({ session_id: sessionId, enabled: shareEnabled });
        if (!result.ok) {
          if (confirmed) {
            setConfirmationError(result.message);
          } else {
            setMessage(result.message);
            setMessageIsError(true);
          }
          return;
        }
        setConfirmation(null);
        setEnabled(shareEnabled);
        setNewToken(result.token);
        setMessageIsError(false);
        setMessage(shareEnabled
          ? "Đã tạo link mới. Hãy sao chép và lưu ngay; token chỉ hiển thị lần này."
          : "Đã thu hồi link chia sẻ.");
      } catch (cause) {
        const error = cause instanceof Error ? cause.message : "Không thể cập nhật link chia sẻ. Vui lòng thử lại.";
        if (confirmed) {
          setConfirmationError(error);
        } else {
          setMessage(error);
          setMessageIsError(true);
        }
      }
    });
  }

  async function copyLink() {
    if (!newToken) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/share/${newToken}`);
      setMessage("Đã sao chép liên kết chia sẻ.");
      setMessageIsError(false);
    } catch {
      setMessage("Không thể sao chép liên kết. Hãy kiểm tra quyền clipboard của trình duyệt.");
      setMessageIsError(true);
    }
  }

  return <>
    <div className="flex flex-wrap items-center gap-2">
      {enabled ? <>
        <span className="inline-flex min-h-11 w-[206px] shrink-0 items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 text-xs font-semibold text-emerald-800">
          <span className="inline-flex items-center gap-2"><Check size={15} />Link đang hoạt động</span>
          <button type="button" disabled={!newToken} onClick={copyLink} title="Sao chép link mới" aria-label="Sao chép link chia sẻ mới" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-white/70 disabled:cursor-default">
            <Copy size={14} className={newToken ? "" : "invisible"} />
          </button>
        </span>
        <button type="button" disabled={pending} onClick={() => requestUpdate(true)} className="inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50"><RefreshCw size={16} className={pending ? "animate-spin" : ""} />Tạo lại link</button>
        <button type="button" disabled={pending} onClick={() => requestUpdate(false)} className="inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Link2Off size={16} />Thu hồi link</button>
      </> : <button type="button" disabled={pending} onClick={() => requestUpdate(true)} className="inline-flex min-h-11 min-w-44 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50"><Link2 size={16} className={pending ? "animate-pulse" : ""} />Tạo link chia sẻ</button>}
    </div>
    {confirmation && <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending) setConfirmation(null);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !pending) setConfirmation(null);
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-confirmation-title"
        aria-describedby="share-confirmation-description"
        className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${confirmation === "revoke" ? "bg-rose-50 text-rose-700" : "bg-sky-50 text-sky-700"}`}>
            {confirmation === "revoke" ? <Link2Off size={22} aria-hidden="true" /> : <RefreshCw size={22} aria-hidden="true" />}
          </span>
          <button
            type="button"
            aria-label="Đóng"
            disabled={pending}
            onClick={() => setConfirmation(null)}
            className="rounded-lg p-2 text-muted transition hover:bg-slate-100 hover:text-ink disabled:opacity-50"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <h2 id="share-confirmation-title" className="mt-4 text-lg font-bold text-ink">
          {confirmation === "revoke" ? "Thu hồi link chia sẻ?" : "Tạo lại link chia sẻ?"}
        </h2>
        <p id="share-confirmation-description" className="mt-2 text-sm leading-6 text-muted">
          {confirmation === "revoke"
            ? "Link hiện tại sẽ ngừng hoạt động; mọi người không thể tiếp tục xem buổi đánh hoặc báo thanh toán bằng link này."
            : "Link cũ sẽ bị vô hiệu hóa ngay. Hãy sao chép và gửi link mới cho thành viên sau khi tạo."}
        </p>
        {confirmationError && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{confirmationError}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmation(null)}>
            Hủy
          </Button>
          <Button
            type="button"
            variant={confirmation === "revoke" ? "danger" : "primary"}
            disabled={pending}
            onClick={() => update(confirmation === "regenerate", true)}
            aria-busy={pending}
          >
            {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {pending ? "Đang xử lý..." : confirmation === "revoke" ? "Thu hồi link" : "Tạo lại link"}
          </Button>
        </div>
      </section>
    </div>}
    {message && <div role={messageIsError ? "alert" : "status"} aria-live={messageIsError ? "assertive" : "polite"} className={`fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl border p-4 text-sm shadow-lg ${messageIsError ? "border-rose-200 bg-rose-50 text-rose-800" : "border-line bg-white text-ink"}`}>
      <span>{message}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => setMessage("")} className="shrink-0 rounded-md p-1 hover:bg-black/5"><X size={16} /></button>
    </div>}
  </>;
}
