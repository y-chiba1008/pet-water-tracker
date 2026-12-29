import {
  BowlRecordConflictError,
  isBowlRecordConflictResponse,
  toBowlRecordEditError,
} from "@/features/bowl-records/lib/bowlRecordErrors";
import { findRecordLinks } from "@/features/bowl-records/domain/recordActions";
import { supabase } from "@/shared/lib/supabaseClient";
import type {
  BowlRecord,
  BowlRecordEditTarget,
  BowlRecordVersion,
  CompleteCycleAndStartNextInput,
  InsertStartRecordInput,
  UpdateBowlRecordInput,
  UpdateEndRecordInput,
} from "@/features/bowl-records/types";

export async function fetchAllActiveCycles(): Promise<BowlRecord[]> {
  const { data, error } = await supabase.from("bowl_records").select("*").is("end_time", null);

  if (error) {
    throw error;
  }

  return data;
}

/**
 * 当該水皿の直近の完了サイクル（end_time が最も新しいもの）。
 * 終了時刻が同じ記録があるときは、reopen_bowl_record と同じく start_time、created_at の順で比べる。
 * 揃っていないと、「終了の取り消し」が競合になり続ける
 */
export async function fetchLatestCompletedCycle(bowlId: string): Promise<BowlRecord | null> {
  const { data, error } = await supabase
    .from("bowl_records")
    .select("*")
    .eq("bowl_id", bowlId)
    .not("end_time", "is", null)
    .order("end_time", { ascending: false })
    .order("start_time", { ascending: false })
    .order("created_at", { ascending: false })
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

  // 全件取得すると、PostgREST の max_rows を超えたときに最新の記録が欠けるため、水皿ごとに最新1件だけを取得する
  const records = await Promise.all(uniqueBowlIds.map((id) => fetchLatestCompletedCycle(id)));

  const latestByBowlId = new Map<string, BowlRecord>();
  for (const record of records) {
    if (record) {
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
    })
    .eq("id", input.id)
    // 終了済みの記録や、ほかの人が修正した記録を、古い画面から上書きしない
    .is("end_time", null)
    .eq("updated_at", input.expectedUpdatedAt)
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
    p_expected_updated_at: input.expectedUpdatedAt,
  });

  if (error) {
    throw isBowlRecordConflictResponse(error) ? new BowlRecordConflictError() : error;
  }

  return data;
}

/** 修正の対象と、時刻がつながっている記録の有無。削除されていれば null */
export async function fetchBowlRecordEditTarget(id: string): Promise<BowlRecordEditTarget | null> {
  const { data, error } = await supabase
    .from("bowl_records")
    .select("*, bowls(name), users!bowl_records_start_recorded_by_fkey(display_name)")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) {
    return null;
  }

  const { bowls, users, ...record } = data;
  // つながる相手は、設置中や集計の期間外の記録のこともあるため、DB から探す
  const others = () =>
    supabase.from("bowl_records").select("*").eq("bowl_id", record.bowl_id).neq("id", record.id);
  const [previous, next] = await Promise.all([
    others().eq("end_time", record.start_time),
    record.end_time === null ? null : others().eq("start_time", record.end_time),
  ]);
  if (previous.error) {
    throw previous.error;
  }
  if (next?.error) {
    throw next.error;
  }

  return {
    record,
    bowlName: bowls?.name ?? "",
    recorderName: users?.display_name ?? null,
    ...findRecordLinks(record, [...previous.data, ...(next?.data ?? [])]),
  };
}

export async function updateBowlRecord(input: UpdateBowlRecordInput): Promise<void> {
  const { error } = await supabase.rpc("update_bowl_record", {
    p_id: input.id,
    p_expected_updated_at: input.expectedUpdatedAt,
    // undefined の引数は送られず、DB 関数は変更しない
    p_start_time: input.startTime,
    p_start_amount_ml: input.startAmountMl,
    p_end_time: input.endTime,
    p_end_amount_ml: input.endAmountMl,
  });

  if (error) {
    throw toBowlRecordEditError(error);
  }
}

export async function deleteBowlRecord({
  id,
  expectedUpdatedAt,
}: BowlRecordVersion): Promise<void> {
  const { data, error } = await supabase
    .from("bowl_records")
    .delete()
    .eq("id", id)
    .eq("updated_at", expectedUpdatedAt)
    .select("id");

  if (error) {
    throw error;
  }
  if (data.length === 0) {
    throw new BowlRecordConflictError();
  }
}

export async function undoBowlExchange({
  id,
  expectedUpdatedAt,
}: BowlRecordVersion): Promise<void> {
  const { error } = await supabase.rpc("undo_bowl_exchange", {
    p_active_record_id: id,
    p_expected_updated_at: expectedUpdatedAt,
  });

  if (error) {
    throw toBowlRecordEditError(error);
  }
}

export async function reopenBowlRecord({
  id,
  expectedUpdatedAt,
}: BowlRecordVersion): Promise<void> {
  const { error } = await supabase.rpc("reopen_bowl_record", {
    p_id: id,
    p_expected_updated_at: expectedUpdatedAt,
  });

  if (error) {
    throw toBowlRecordEditError(error);
  }
}
