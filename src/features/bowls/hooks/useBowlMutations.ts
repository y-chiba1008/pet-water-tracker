import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBowl, deactivateBowl, updateBowlName } from "@/features/bowls/api/bowlRepository";
import { activeCyclesQueryKey } from "@/features/bowl-records/hooks/useActiveCycle";
import { bowlsQueryKey } from "@/features/bowls/hooks/useBowls";
import { dailySummaryQueryKey } from "@/features/visualization/hooks/useDailySummary";

export function useCreateBowl() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (name: string) => createBowl(name),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bowlsQueryKey });
    },
  });
}

export function useUpdateBowlName() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => updateBowlName(id, name),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bowlsQueryKey }),
        // ホームの記録一覧は水皿名を含むため、集計も読み直す
        queryClient.invalidateQueries({ queryKey: dailySummaryQueryKey }),
      ]);
    },
  });
}

export function useDeactivateBowl() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deactivateBowl(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bowlsQueryKey });
    },
    // 設置中のため DB に拒否されたときなど、画面が古い可能性があるので、サイクルも再取得する
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: activeCyclesQueryKey });
    },
  });
}
