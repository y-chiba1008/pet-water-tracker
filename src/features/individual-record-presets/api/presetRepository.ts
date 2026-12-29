import { supabase } from "@/shared/lib/supabaseClient";
import type {
  IndividualRecordPreset,
  IndividualRecordPresetInput,
} from "@/features/individual-record-presets/types";

/** 作成順に返す。登録数は20件までのため、分割して取得しない */
export async function fetchPresets(): Promise<IndividualRecordPreset[]> {
  const { data, error } = await supabase
    .from("individual_record_presets")
    .select("*")
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

export async function insertPreset(input: IndividualRecordPresetInput): Promise<void> {
  const { error } = await supabase
    .from("individual_record_presets")
    .insert({ name: input.name, amount_ml: input.amountMl });

  if (error) {
    throw error;
  }
}

export async function updatePreset(id: string, input: IndividualRecordPresetInput): Promise<void> {
  // 削除済みのプリセットを更新した場合に失敗させるため、更新した行を1件受け取る
  const { error } = await supabase
    .from("individual_record_presets")
    .update({ name: input.name, amount_ml: input.amountMl })
    .eq("id", id)
    .select("id")
    .single();

  if (error) {
    throw error;
  }
}

export async function deletePreset(id: string): Promise<void> {
  const { error } = await supabase.from("individual_record_presets").delete().eq("id", id);

  if (error) {
    throw error;
  }
}
