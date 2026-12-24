import { useEffect, useState } from "react";
import { formatTime } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";

/** The API cancels orders that are not paid after this time. */
const PAYMENT_MINUTES = 30;
const MINUTE_MS = 60_000;
const REFRESH_MS = 10_000;

function useCurrentTime(): number {
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  useEffect(() => {
    const refreshTimer = setInterval(() => setCurrentTime(Date.now()), REFRESH_MS);
    return () => clearInterval(refreshTimer);
  }, []);
  return currentTime;
}

type PaymentDeadlineProps = { createdAt: string };

export function PaymentDeadline({ createdAt }: PaymentDeadlineProps) {
  const { texts, languageCode } = useLanguage();
  const deadlineTime = Date.parse(createdAt) + PAYMENT_MINUTES * MINUTE_MS;
  const minutesLeft = Math.ceil((deadlineTime - useCurrentTime()) / MINUTE_MS);
  return (
    <p>
      {minutesLeft > 0
        ? texts.payment.payBefore(formatTime(deadlineTime, languageCode), minutesLeft)
        : texts.payment.tooLate}
    </p>
  );
}
