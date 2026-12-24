"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, LockOpen } from "lucide-react";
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

  function updateRoster() {
    const nextLocked = !locked;
    const prompt = nextLocked
      ? "Chốt danh sách? Link chia sẻ sẽ ngừng nhận người mới và bắt đầu tính khoản phải trả."
      : "Mở lại danh sách? Thành viên có thể đăng ký thêm; số tiền sẽ được tính lại khi chốt lần nữa.";
    if (!window.confirm(prompt)) return;

    setError("");
    startTransition(async () => {
      try {
        let result = await setSessionRosterLock({ session_id: sessionId, locked: nextLocked });
        if (!result.ok && "requiresConfirmation" in result && result.requiresConfirmation) {
          if (!window.confirm(result.message)) return;
          result = await setSessionRosterLock({
            session_id: sessionId,
            locked: nextLocked,
            confirm_paid_rebalance: true,
          });
        }
        if (!result.ok) {
          setError(result.message);
          return;
        }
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
      {error && <p role="alert" className="mt-2 text-right text-xs text-rose-700">{error}</p>}
    </div>
  );
}
