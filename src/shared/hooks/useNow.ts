import { useEffect, useState } from "react";

/**
 * 現在時刻を返し、一定間隔で更新する。
 * 「経過」の表示を、画面を開いたままでも古くならないようにするために使う。
 * 既定の間隔は表示の最小単位（分）に合わせて1分。
 */
export function useNow(intervalMs: number = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const update = () => {
      setNow(new Date());
    };
    // バックグラウンドや一時停止から戻った直後に、古い表示を残さない
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        update();
      }
    };
    const timer = setInterval(update, intervalMs);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs]);

  return now;
}
