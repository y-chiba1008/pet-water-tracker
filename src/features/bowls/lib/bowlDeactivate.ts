import type { BowlRecord } from "@/features/bowl-records/types";

/** 設置中（進行中サイクルあり）の水皿の削除を DB が拒否したときの SQLSTATE */
const DEACTIVATE_REJECTED_ERROR_CODE = "PT409";

export const DEACTIVATE_ACTIVE_BOWL_MESSAGE =
  "設置中のため削除できません。最新の状態を確認し、先に終了を記録してください。";
export const DEACTIVATE_FAILED_MESSAGE = "削除に失敗しました。もう一度お試しください。";

/** 削除が、設置中の水皿であることを理由に DB に拒否されたかを判定する */
export function isDeactivateRejectedByActiveCycle(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  return Reflect.get(error, "code") === DEACTIVATE_REJECTED_ERROR_CODE;
}

/** 有効な水皿のうち、進行中サイクルがある数を数える（削除済みの水皿のサイクルは数えない） */
export function countInstalledBowls(
  bowls: { id: string }[],
  activeCycles: Pick<BowlRecord, "bowl_id">[],
): number {
  const installedBowlIds = new Set(activeCycles.map((record) => record.bowl_id));
  return bowls.filter((bowl) => installedBowlIds.has(bowl.id)).length;
}
