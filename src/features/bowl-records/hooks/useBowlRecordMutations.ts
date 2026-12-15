import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  completeCycleAndStartNext,
  insertStartRecord,
  updateEndRecord,
} from "@/features/bowl-records/api/bowlRecordRepository";
import { BowlRecordConflictError } from "@/features/bowl-records/lib/bowlRecordErrors";
import type {
  CompleteCycleAndStartNextInput,
  InsertStartRecordInput,
  UpdateEndRecordInput,
} from "@/features/bowl-records/types";
import { dailySummaryQueryKey } from "@/features/visualization/hooks/useDailySummary";

async function invalidateBowlRecordQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ["bowl-records"] }),
    queryClient.invalidateQueries({ queryKey: dailySummaryQueryKey }),
  ]);
}

/**
 * 保存に成功したとき、またはほかの人の記録と競合して失敗したときに、記録を読み直す。
 * 通信エラーなどの失敗では読み直さない。読み直しも失敗すると取得失敗の表示に切り替わり、
 * 入力中のフォームが消えるため
 */
function invalidateOnSuccessOrConflict(queryClient: ReturnType<typeof useQueryClient>) {
  return {
    onSuccess: async () => {
      await invalidateBowlRecordQueries(queryClient);
    },
    onError: async (error: Error) => {
      if (error instanceof BowlRecordConflictError) {
        await invalidateBowlRecordQueries(queryClient);
      }
    },
  };
}

export function useInsertStartRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: InsertStartRecordInput) => insertStartRecord(input),
    ...invalidateOnSuccessOrConflict(queryClient),
  });
}

export function useUpdateEndRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateEndRecordInput) => updateEndRecord(input),
    ...invalidateOnSuccessOrConflict(queryClient),
  });
}

export function useCompleteCycleAndStartNext() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CompleteCycleAndStartNextInput) => completeCycleAndStartNext(input),
    ...invalidateOnSuccessOrConflict(queryClient),
  });
}
