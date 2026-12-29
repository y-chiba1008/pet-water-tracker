import type { Tables } from "@/shared/types/database";

export type IndividualRecordPreset = Tables<"individual_record_presets">;

export type IndividualRecordPresetInput = {
  name: string;
  amountMl: number;
};
