import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  deleteIndividualRecord,
  insertIndividualRecord,
  updateIndividualRecord,
} from "@/features/individual-records/api/individualRecordRepository";
import { IndividualRecordConflictError } from "@/features/individual-records/lib/individualRecordEdit";
import type {
  InsertIndividualRecordInput,
  UpdateIndividualRecordInput,
} from "@/features/individual-records/types";
import { dailySummaryQueryKey } from "@/features/visualization/hooks/useDailySummary";

export function useInsertIndividualRecord() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: InsertIndividualRecordInput) => insertIndividualRecord(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: dailySummaryQueryKey });
    },
  });
}

/** 保存に成功したとき、またはすでに削除されていて失敗したときに、記録を読み直す */
function useEditIndividualRecordMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: dailySummaryQueryKey });

  return useMutation({
    mutationFn,
    onSuccess: invalidate,
    onError: async (error: Error) => {
      if (error instanceof IndividualRecordConflictError) {
        await invalidate();
      }
    },
  });
}

export function useUpdateIndividualRecord() {
  return useEditIndividualRecordMutation((input: UpdateIndividualRecordInput) =>
    updateIndividualRecord(input),
  );
}

export function useDeleteIndividualRecord() {
  return useEditIndividualRecordMutation((id: string) => deleteIndividualRecord(id));
}
