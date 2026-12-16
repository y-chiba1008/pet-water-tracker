import { useMutation, useQueryClient } from "@tanstack/react-query";
import { insertIndividualRecord } from "@/features/individual-records/api/individualRecordRepository";
import type { InsertIndividualRecordInput } from "@/features/individual-records/types";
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
