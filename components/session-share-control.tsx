"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Link2, Link2Off, RefreshCw, X } from "lucide-react";
import { setSessionShare } from "@/app/sessions/actions";

export function SessionShareControl({ sessionId, initialShareEnabled }: { sessionId: string; initialShareEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialShareEnabled);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [pending, startTransition] = useTransition();

  function update(shareEnabled: boolean) {
    if (shareEnabled && enabled && !window.confirm("Tạo lại liên kết sẽ vô hiệu hóa liên kết cũ. Bạn muốn tiếp tục?")) return;
    if (!shareEnabled && !window.confirm("Thu hồi liên kết sẽ ngăn mọi người tiếp tục xem hoặc xác nhận thanh toán. Bạn có muốn tiếp tục?")) return;
    setMessage("");
    startTransition(async () => {
      const result = await setSessionShare({ session_id: sessionId, enabled: shareEnabled });
      if (!result.ok) {
        setMessage(result.message);
        setMessageIsError(true);
        return;
      }
      setEnabled(shareEnabled);
      setNewToken(result.token);
      setMessageIsError(false);
      setMessage(shareEnabled
        ? "Đã tạo link mới. Hãy sao chép và lưu ngay; token chỉ hiển thị lần này."
        : "Đã thu hồi link chia sẻ.");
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
        <button type="button" disabled={pending} onClick={() => update(true)} className="inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50"><RefreshCw size={16} className={pending ? "animate-spin" : ""} />Tạo lại link</button>
        <button type="button" disabled={pending} onClick={() => update(false)} className="inline-flex min-h-11 min-w-40 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><Link2Off size={16} />Thu hồi link</button>
      </> : <button type="button" disabled={pending} onClick={() => update(true)} className="inline-flex min-h-11 min-w-44 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-brand hover:text-brand disabled:opacity-50"><Link2 size={16} className={pending ? "animate-pulse" : ""} />Tạo link chia sẻ</button>}
    </div>
    {message && <div role={messageIsError ? "alert" : "status"} aria-live={messageIsError ? "assertive" : "polite"} className={`fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl border p-4 text-sm shadow-lg ${messageIsError ? "border-rose-200 bg-rose-50 text-rose-800" : "border-line bg-white text-ink"}`}>
      <span>{message}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => setMessage("")} className="shrink-0 rounded-md p-1 hover:bg-black/5"><X size={16} /></button>
    </div>}
  </>;
}
