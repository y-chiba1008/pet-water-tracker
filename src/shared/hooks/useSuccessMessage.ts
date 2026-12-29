import { useEffect, useState } from "react";

/** 成功の知らせ。一定時間で消える */
export function useSuccessMessage() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = window.setTimeout(() => setMessage(null), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);

  return [message, setMessage] as const;
}
