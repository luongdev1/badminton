"use client";

import { useState, useTransition } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { confirmSessionPayment } from "@/app/sessions/actions";
import { Button } from "@/components/ui";

export function PaymentConfirmationButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  function confirm() {
    startTransition(async () => {
      const result = await confirmSessionPayment({ payment_id: paymentId });
      if (!result.ok) {
        setIsError(true);
        setMessage(result.message);
        return;
      }
      setIsError(false);
      setMessage("Đã xác nhận đã thu.");
      router.refresh();
    });
  }

  return <div className="flex shrink-0 flex-col items-end gap-1">
    <Button type="button" variant="secondary" className="min-h-9 px-2.5 text-xs" disabled={pending} onClick={confirm} aria-busy={pending}>
      {pending ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
      {pending ? "Đang xác nhận..." : "Xác nhận đã thu"}
    </Button>
    {message && <span role={isError ? "alert" : "status"} className={`max-w-40 text-right text-xs ${isError ? "text-rose-700" : "text-emerald-700"}`}>{message}</span>}
  </div>;
}
