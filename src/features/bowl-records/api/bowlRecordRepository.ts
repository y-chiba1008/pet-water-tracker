import {
  BowlRecordConflictError,
  isBowlRecordConflictResponse,
} from "@/features/bowl-records/lib/bowlRecordErrors";
import { supabase } from "@/shared/lib/supabaseClient";
import type {
  BowlRecord,
  CompleteCycleAndStartNextInput,
  InsertStartRecordInput,
  UpdateEndRecordInput,
} from "@/features/bowl-records/types";

export async function fetchActiveCycle(bowlId: string): Promise<BowlRecord | null> {
  const { data, error } = await supabase
    .from("bowl_records")
    .select("*")
    .eq("bowl_id", bowlId)
    .is("end_time", null)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function fetchAllActiveCycles(): Promise<BowlRecord[]> {
  const { data, error } = await supabase.from("bowl_records").select("*").is("end_time", null);

  if (error) {
    throw error;
  }

  return data;
}

/** 当該水皿の直近の完了サイクル（end_time が最も新しいもの） */
export async function fetchLatestCompletedCycle(bowlId: string): Promise<BowlRecord | null> {
  const { data, error } = await supabase
    .from("bowl_records")
    .select("*")
    .eq("bowl_id", bowlId)
    .not("end_time", "is", null)
    .order("end_time", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

/** 複数水皿について、各 bowl_id の直近完了サイクルを返す */
export async function fetchLatestCompletedCyclesByBowlIds(
  bowlIds: string[],
): Promise<Map<string, BowlRecord>> {
  const uniqueBowlIds = [...new Set(bowlIds)];
  if (uniqueBowlIds.length === 0) {
    return new Map();
  }

  const { data, error } = await supabase
    .from("bowl_records")
    .select("*")
    .in("bowl_id", uniqueBowlIds)
    .not("end_time", "is", null)
    .order("end_time", { ascending: false });

  if (error) {
    throw error;
  }

  const latestByBowlId = new Map<string, BowlRecord>();
  for (const record of data) {
    if (!latestByBowlId.has(record.bowl_id)) {
      latestByBowlId.set(record.bowl_id, record);
    }
  }

  return latestByBowlId;
}

export async function insertStartRecord(input: InsertStartRecordInput): Promise<BowlRecord> {
  const { data, error } = await supabase
    .from("bowl_records")
    .insert({
      bowl_id: input.bowlId,
      start_time: input.startTime,
      start_amount_ml: input.startAmountMl,
      start_recorded_by: input.recordedBy,
    })
    .select("*")
    .single();

  if (error) {
    // 古い画面から開始すると、ほかの人が先に開始した記録と重なり、部分ユニークインデックスで拒否される
    throw isBowlRecordConflictResponse(error) ? new BowlRecordConflictError() : error;
  }

  return data;
}

/** 進行中サイクルを終了する。すでに終了済みなら BowlRecordConflictError を投げる */
export async function updateEndRecord(input: UpdateEndRecordInput): Promise<BowlRecord> {
  const { data, error } = await supabase
    .from("bowl_records")
    .update({
      end_time: input.endTime,
      end_amount_ml: input.endAmountMl,
      end_recorded_by: input.recordedBy,
    })
    .eq("id", input.id)
    // 終了済みの記録を、古い画面から上書きしない
    .is("end_time", null)
    .select("*")
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new BowlRecordConflictError();
  }

  return data;
}

/**
 * 進行中サイクルを終了し、続けて同じ水皿の新しいサイクルを開始する。
 * DB 関数で1つのトランザクションにまとめ、途中で失敗したときに終了だけが保存されないようにする。
 * すでに終了済みなら BowlRecordConflictError を投げる
 */
export async function completeCycleAndStartNext(
  input: CompleteCycleAndStartNextInput,
): Promise<BowlRecord> {
  const { data, error } = await supabase.rpc("complete_cycle_and_start_next", {
    p_active_record_id: input.activeRecordId,
    p_end_time: input.endTime,
    p_end_amount_ml: input.endAmountMl,
    p_start_time: input.startTime,
    p_start_amount_ml: input.startAmountMl,
    p_recorded_by: input.recordedBy,
  });

  if (error) {
    throw isBowlRecordConflictResponse(error) ? new BowlRecordConflictError() : error;
  }

  return data;
}
