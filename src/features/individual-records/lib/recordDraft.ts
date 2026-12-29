/**
 * プリセット管理へのリンクで移動して戻るときに、入力中の値を引き継ぐ。
 * 値は個別給水画面の履歴エントリの state に置くため、ほかの移動で開いた画面には引き継がれない。
 */
export type IndividualRecordDraft = {
  recordedAt: string;
  amountMl: number | undefined;
};

/** 履歴の state から入力中の値を読む。無いか、形が違えば undefined */
export function readRecordDraft(state: unknown): IndividualRecordDraft | undefined {
  if (typeof state !== "object" || state === null) {
    return undefined;
  }
  const draft: unknown = Reflect.get(state, "draft");
  if (typeof draft !== "object" || draft === null) {
    return undefined;
  }
  const recordedAt: unknown = Reflect.get(draft, "recordedAt");
  const amountMl: unknown = Reflect.get(draft, "amountMl");
  if (typeof recordedAt !== "string") {
    return undefined;
  }
  return { recordedAt, amountMl: typeof amountMl === "number" ? amountMl : undefined };
}
