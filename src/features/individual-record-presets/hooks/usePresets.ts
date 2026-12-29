import { useQuery } from "@tanstack/react-query";
import { fetchPresets } from "@/features/individual-record-presets/api/presetRepository";

export const presetsQueryKey = ["individual-record-presets"] as const;

export function usePresets() {
  return useQuery({
    queryKey: presetsQueryKey,
    queryFn: fetchPresets,
  });
}
