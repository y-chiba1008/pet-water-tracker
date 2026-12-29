/** 登録数の上限。DB のトリガーと同じ値 */
export const PRESET_LIMIT = 20;

export const PRESET_LIMIT_MESSAGE = "プリセットは20件まで登録できます。";

/** 追加が上限を理由に DB に拒否されたかを判定する（プリセットの API が返す PT409 は上限だけ） */
export function isPresetLimitError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  return Reflect.get(error, "code") === "PT409";
}
