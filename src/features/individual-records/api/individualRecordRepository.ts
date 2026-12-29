import { IndividualRecordConflictError } from "@/features/individual-records/lib/individualRecordEdit";
import { supabase } from "@/shared/lib/supabaseClient";
import type {
  IndividualRecord,
  InsertIndividualRecordInput,
  UpdateIndividualRecordInput,
} from "@/features/individual-records/types";

export async function insertIndividualRecord(
  input: InsertIndividualRecordInput,
): Promise<IndividualRecord> {
  const { data, error } = await supabase
    .from("individual_records")
    .insert({
      recorded_at: input.recordedAt,
      amount_ml: input.amountMl,
    })
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/** すでに削除されていれば IndividualRecordConflictError を投げる。同時の修正は後の保存を採用する */
export async function updateIndividualRecord(input: UpdateIndividualRecordInput): Promise<void> {
  const { data, error } = await supabase
    .from("individual_records")
    .update({ recorded_at: input.recordedAt, amount_ml: input.amountMl })
    .eq("id", input.id)
    .select("id");

  if (error) {
    throw error;
  }
  if (data.length === 0) {
    throw new IndividualRecordConflictError();
  }
}

export async function deleteIndividualRecord(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("individual_records")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    throw error;
  }
  if (data.length === 0) {
    throw new IndividualRecordConflictError();
  }
}
