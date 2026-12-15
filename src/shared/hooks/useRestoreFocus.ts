import { useCallback, useEffect, useRef } from "react";

/**
 * 保存後にフォームを作り直すと、押したボタンが DOM から外れてフォーカスが body に落ちる。
 * requestRestore() を呼んでおくと、フォーカスが失われた時点で ref の要素へフォーカスを戻す。
 *
 * フォームの作り直しは、保存直後の描画か、再取得の後の描画のどちらで起きるか決まらないため、
 * 描画のたびにフォーカスの状態を確かめる。ref の要素には tabIndex={-1} を付けておく。
 */
export function useRestoreFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (!pendingRef.current) {
      return;
    }

    const active = document.activeElement;
    if (active && active !== document.body) {
      return;
    }

    pendingRef.current = false;
    ref.current?.focus();
  });

  const requestRestore = useCallback(() => {
    pendingRef.current = true;
  }, []);

  return { ref, requestRestore };
}
