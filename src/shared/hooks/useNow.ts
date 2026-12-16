import { useEffect, useState } from "react";

/**
 * 現在時刻を返し、一定間隔で更新する。
 * 「経過」の表示を、画面を開いたままでも古くならないようにするために使う。
 * 既定の間隔は表示の最小単位（分）に合わせて1分。
 */
export function useNow(intervalMs: number = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => {
      clearInterval(timer);
    };
  }, [intervalMs]);

  return now;
}
