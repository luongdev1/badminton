"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { closeSession } from "@/app/sessions/actions";
import { Button } from "@/components/ui";

export function CloseSessionButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPaidRebalance, setConfirmPaidRebalance] = useState(false);
  const [rebalanceMessage, setRebalanceMessage] = useState("");

  function handleClose() {
    setConfirmPaidRebalance(false);
    setError("");
    setConfirmOpen(true);
  }

  function confirmClose() {
    setError("");
    startTransition(async () => {
      try {
        const result = await closeSession({
          session_id: sessionId,
          ...(confirmPaidRebalance ? { confirm_paid_rebalance: true } : {}),
        });
        if (!result.ok && "requiresConfirmation" in result && result.requiresConfirmation) {
          setRebalanceMessage(result.message);
          setConfirmPaidRebalance(true);
          return;
        }
        if (!result.ok) {
          setError(result.message);
          return;
        }
        setConfirmOpen(false);
        setConfirmPaidRebalance(false);
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Không thể đóng buổi đánh. Vui lòng thử lại.");
      }
    });
  }

  return (
    <div>
      <Button type="button" variant="secondary" onClick={handleClose} disabled={pending}>
        <CheckCircle2 size={16} />{pending ? "Đang đóng..." : "Đóng buổi"}
      </Button>
      {confirmOpen && <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
        onClick={(event) => {
          if (event.target === event.currentTarget && !pending) setConfirmOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !pending) setConfirmOpen(false);
        }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-session-title"
          aria-describedby="close-session-description"
          className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-4">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${confirmPaidRebalance ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-brand"}`}>
              <CheckCircle2 size={22} aria-hidden="true" />
            </span>
            <button
              type="button"
              aria-label="Đóng"
              disabled={pending}
              onClick={() => setConfirmOpen(false)}
              className="rounded-lg p-2 text-muted transition hover:bg-slate-100 hover:text-ink disabled:opacity-50"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 id="close-session-title" className="mt-4 text-lg font-bold text-ink">
            {confirmPaidRebalance ? "Xác nhận đóng buổi" : "Đóng buổi đánh?"}
          </h2>
          <p id="close-session-description" className="mt-2 text-sm leading-6 text-muted">
            {confirmPaidRebalance
              ? rebalanceMessage
              : "Danh sách sẽ được chốt và khoản phải trả được tính. Thành viên, khoản chi và lịch sử thanh toán vẫn được giữ nguyên."}
          </p>
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmOpen(false)}>
              Hủy
            </Button>
            <Button type="button" variant="primary" disabled={pending} onClick={confirmClose} aria-busy={pending}>
              {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {pending ? "Đang đóng..." : confirmPaidRebalance ? "Xác nhận đóng buổi" : "Đóng buổi"}
            </Button>
          </div>
        </section>
      </div>}
    </div>
  );
}
