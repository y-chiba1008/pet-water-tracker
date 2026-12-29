import { useQuery } from "@tanstack/react-query";
import {
  fetchAllActiveCycles,
  fetchBowlRecordEditTarget,
  fetchLatestCompletedCycle,
  fetchLatestCompletedCyclesByBowlIds,
} from "@/features/bowl-records/api/bowlRecordRepository";

export const activeCyclesQueryKey = ["bowl-records", "active"] as const;

export function latestCompletedCycleQueryKey(bowlId: string) {
  return ["bowl-records", "latest-completed", bowlId] as const;
}

export function latestCompletedCyclesByBowlIdsQueryKey(bowlIds: string[]) {
  return ["bowl-records", "latest-completed-many", ...[...bowlIds].sort()] as const;
}

export function useActiveCycles() {
  return useQuery({
    queryKey: activeCyclesQueryKey,
    queryFn: fetchAllActiveCycles,
  });
}

export function useLatestCompletedCycle(bowlId: string | null) {
  return useQuery({
    queryKey: bowlId
      ? latestCompletedCycleQueryKey(bowlId)
      : (["bowl-records", "latest-completed", "none"] as const),
    queryFn: () => {
      if (!bowlId) {
        return Promise.resolve(null);
      }
      return fetchLatestCompletedCycle(bowlId);
    },
    enabled: Boolean(bowlId),
    // 設置中の記録とのつながりの判定に使う。設置中の記録より古いキャッシュを使わないように、毎回取り直す
    staleTime: 0,
  });
}

export function useLatestCompletedCyclesByBowlIds(bowlIds: string[]) {
  const sortedBowlIds = [...bowlIds].sort();

  return useQuery({
    queryKey: latestCompletedCyclesByBowlIdsQueryKey(sortedBowlIds),
    queryFn: () => fetchLatestCompletedCyclesByBowlIds(sortedBowlIds),
    enabled: sortedBowlIds.length > 0,
  });
}

/**
 * 修正ダイアログの対象。開いたときの内容に対して競合を検出するため、開いている間は取り直さない。
 * 記録の一覧のキー（"bowl-records"）の配下に置くと、保存や削除の直後の無効化で取り直されるため、分ける
 */
export function useBowlRecordEditTarget(id: string) {
  return useQuery({
    queryKey: ["bowl-record-edit", id],
    queryFn: () => fetchBowlRecordEditTarget(id),
    staleTime: Infinity,
    gcTime: 0,
  });
}
