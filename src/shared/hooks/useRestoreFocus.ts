import { useCallback, useEffect, useRef } from "react";

/** 予約の有効期間（保存と再取得の描画が終わるのに十分な長さ） */
const RESTORE_WINDOW_MS = 3000;

/**
 * 保存後にフォームを作り直すと、押したボタンが DOM から外れてフォーカスが body に落ちる。
 * requestRestore() を呼んでおくと、フォーカスが失われた時点で ref の要素へフォーカスを戻す。
 *
 * フォームの作り直しは、保存直後の描画か、再取得の後の描画のどちらで起きるか決まらないため、
 * 描画のたびにフォーカスの状態を確かめる。ref の要素には tabIndex={-1} を付けておく。
 *
 * 予約は RESTORE_WINDOW_MS だけ有効とし、過ぎたら解除する。解除しないと、
 * 後でフォーカスが外れたときに、予約が残っていて急にフォーカスとスクロールが動く。
 * そのため、保存後の再取得がこの時間を超える遅い回線では、フォーカスは復元されない
 * （急な移動を避けることを優先した割り切り）。
 */

export function useRestoreFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const pendingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPending = useCallback(() => {
    pendingRef.current = false;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearPending, [clearPending]);

  useEffect(() => {
    if (!pendingRef.current) {
      return;
    }

    const active = document.activeElement;
    if (active && active !== document.body) {
      return;
    }

    clearPending();
    ref.current?.focus();
  });

  const requestRestore = useCallback(() => {
    clearPending();
    pendingRef.current = true;
    timerRef.current = setTimeout(clearPending, RESTORE_WINDOW_MS);
  }, [clearPending]);

  return { ref, requestRestore };
}
