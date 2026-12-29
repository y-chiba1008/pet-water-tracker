/** 「前回の記録」の枠から行える操作 */
export type PreviousRecordAction = "edit" | "delete" | "undo-exchange" | "reopen";

type Period = { start_time: string; end_time: string | null };

/**
 * 「前回の記録」の枠のメニューに出す操作を返す。
 * latestCompleted は直前の終了済みの記録で、無ければ null、取得できていなければ undefined。
 * その終了時刻が設置中の記録の開始時刻と同じなら、交換でつながっているとみなす。
 * どちらも DB が返した文字列のため、そのまま比べる
 */
export function getPreviousRecordActions(
  active: Period | null,
  latestCompleted: Period | null | undefined,
): PreviousRecordAction[] {
  if (active) {
    // つながりが分からない間は、削除と取り消しを出さない
    if (latestCompleted === undefined) return ["edit"];
    const linked = latestCompleted?.end_time === active.start_time;
    return ["edit", linked ? "undo-exchange" : "delete"];
  }
  return latestCompleted ? ["reopen"] : [];
}

/**
 * 同じ水皿のほかの記録から、時刻がつながる前後の記録があるかを返す。修正の説明の表示に使う。
 * 連動の規則は DB 関数 update_bowl_record に合わせ、長さ0の記録を直すときは、
 * ほかの長さ0の記録を連動の相手にしない
 */
export function findRecordLinks(
  target: Period,
  others: Period[],
): { hasPrevious: boolean; hasNext: boolean } {
  const isZeroLength = (period: Period) => period.start_time === period.end_time;
  const candidates = isZeroLength(target) ? others.filter((other) => !isZeroLength(other)) : others;

  return {
    hasPrevious: candidates.some((other) => other.end_time === target.start_time),
    hasNext: candidates.some((other) => other.start_time === target.end_time),
  };
}
