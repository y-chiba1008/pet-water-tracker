import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  deletePreset,
  insertPreset,
  updatePreset,
} from "@/features/individual-record-presets/api/presetRepository";
import { presetsQueryKey } from "@/features/individual-record-presets/hooks/usePresets";
import type { IndividualRecordPresetInput } from "@/features/individual-record-presets/types";

// 失敗したとき（上限、ほかの人による削除など）は画面が古いため、成否にかかわらず読み直す
function useInvalidatePresets() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: presetsQueryKey });
}

export function useCreatePreset() {
  return useMutation({
    mutationFn: (input: IndividualRecordPresetInput) => insertPreset(input),
    onSettled: useInvalidatePresets(),
  });
}

export function useUpdatePreset() {
  return useMutation({
    mutationFn: ({ id, ...input }: IndividualRecordPresetInput & { id: string }) =>
      updatePreset(id, input),
    onSettled: useInvalidatePresets(),
  });
}

export function useDeletePreset() {
  return useMutation({
    mutationFn: (id: string) => deletePreset(id),
    onSettled: useInvalidatePresets(),
  });
}
