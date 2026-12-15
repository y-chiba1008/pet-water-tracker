import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  completeCycleAndStartNext,
  insertStartRecord,
  updateEndRecord,
} from "@/features/bowl-records/api/bowlRecordRepository";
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

export function useInsertStartRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: InsertStartRecordInput) => insertStartRecord(input),
    // 失敗したときも、ほかの人の記録を反映するため再取得する
    onSettled: async () => {
      await invalidateBowlRecordQueries(queryClient);
    },
  });
}

export function useUpdateEndRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateEndRecordInput) => updateEndRecord(input),
    // 失敗したときも、ほかの人の記録を反映するため再取得する
    onSettled: async () => {
      await invalidateBowlRecordQueries(queryClient);
    },
  });
}

export function useCompleteCycleAndStartNext() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CompleteCycleAndStartNextInput) => completeCycleAndStartNext(input),
    // 失敗したときも、ほかの人の記録を反映するため再取得する
    onSettled: async () => {
      await invalidateBowlRecordQueries(queryClient);
    },
  });
}
