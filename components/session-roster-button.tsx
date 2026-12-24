"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, LoaderCircle, LockOpen, X } from "lucide-react";
import { setSessionRosterLock } from "@/app/sessions/actions";
import { Button } from "@/components/ui";

export function SessionRosterButton({
  sessionId,
  locked,
}: {
  sessionId: string;
  locked: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmPaidRebalance, setConfirmPaidRebalance] = useState(false);
  const [rebalanceMessage, setRebalanceMessage] = useState("");

  function updateRoster() {
    const nextLocked = !locked;
    setError("");
    setConfirmPaidRebalance(false);
    setConfirmOpen(true);
  }

  function confirmRosterUpdate() {
    const nextLocked = !locked;
    setError("");
    startTransition(async () => {
      try {
        const result = await setSessionRosterLock({
          session_id: sessionId,
          locked: nextLocked,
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
        setError(cause instanceof Error ? cause.message : "Không thể cập nhật danh sách. Vui lòng thử lại.");
      }
    });
  }

  return (
    <div>
      <Button type="button" variant="secondary" onClick={updateRoster} disabled={pending}>
        {locked ? <LockOpen size={16} /> : <ListChecks size={16} />}
        {pending ? "Đang cập nhật..." : locked ? "Mở lại danh sách" : "Chốt danh sách"}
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
          aria-labelledby="roster-dialog-title"
          aria-describedby="roster-dialog-description"
          className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-4">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${confirmPaidRebalance ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-brand"}`}>
              {confirmPaidRebalance ? <LockOpen size={22} aria-hidden="true" /> : locked ? <LockOpen size={22} aria-hidden="true" /> : <ListChecks size={22} aria-hidden="true" />}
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
          <h2 id="roster-dialog-title" className="mt-4 text-lg font-bold text-ink">
            {confirmPaidRebalance
              ? "Xác nhận tính lại khoản thu"
              : locked
                ? "Mở lại danh sách?"
                : "Chốt danh sách?"}
          </h2>
          <p id="roster-dialog-description" className="mt-2 text-sm leading-6 text-muted">
            {confirmPaidRebalance
              ? rebalanceMessage
              : locked
                ? "Thành viên có thể đăng ký thêm. Khoản phải trả sẽ được tính lại khi chốt danh sách lần nữa."
                : "Link chia sẻ sẽ ngừng nhận người mới và bắt đầu tính khoản phải trả cho buổi đánh."}
          </p>
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmOpen(false)}>
              Hủy
            </Button>
            <Button type="button" disabled={pending} onClick={confirmRosterUpdate} aria-busy={pending}>
              {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {pending
                ? "Đang cập nhật..."
                : confirmPaidRebalance
                  ? "Tiếp tục tính lại"
                  : locked
                    ? "Mở lại danh sách"
                    : "Chốt danh sách"}
            </Button>
          </div>
        </section>
      </div>}
    </div>
  );
}
