import { supabase } from "@/shared/lib/supabaseClient";
import { fetchAllPages, PAGE_SIZE } from "@/shared/lib/fetchAllPages";
import { findLatestRecordedAt } from "@/features/visualization/domain/dailySummary";
import type { SummaryBowlRecord, SummaryIndividualRecord } from "@/features/visualization/types";

export type SummaryRecords = {
  bowlRecords: SummaryBowlRecord[];
  individualRecords: SummaryIndividualRecord[];
};

/**
 * 指定期間の完了済み水皿記録と個別記録を取得する。
 * 水皿は期間と重なるもの（按分するため、期間の前に始まるものと後に終わるものも含む）、
 * 個別は recorded_at が期間内のものを取得する。
 * 件数上限（max_rows）で欠けないよう、id のキーセット方式で全件を取得する。
 */
export async function fetchSummaryRecords(range: {
  fromIso: string;
  toIso: string;
}): Promise<SummaryRecords> {
  const [bowlRecords, individualRecords] = await Promise.all([
    fetchAllPages<SummaryBowlRecord>((afterId) => {
      const query = supabase
        .from("bowl_records")
        // 記録一覧に水皿名を出すため結合する。削除済みの水皿も含む
        .select("*, bowls(name)")
        .not("end_time", "is", null)
        .lte("start_time", range.toIso)
        .gte("end_time", range.fromIso);
      return (afterId ? query.gt("id", afterId) : query)
        .order("id", { ascending: true })
        .limit(PAGE_SIZE);
    }),
    fetchAllPages<SummaryIndividualRecord>((afterId) => {
      const query = supabase
        .from("individual_records")
        .select("*, users(display_name)")
        .gte("recorded_at", range.fromIso)
        .lte("recorded_at", range.toIso);
      return (afterId ? query.gt("id", afterId) : query)
        .order("id", { ascending: true })
        .limit(PAGE_SIZE);
    }),
  ]);

  return { bowlRecords, individualRecords };
}

/**
 * 期間に関係なく、最新の記録日時（完了済み水皿記録の end_time と個別記録の recorded_at の新しい方）を取得する。
 * 記録が1件も無いときは null。
 */
export async function fetchLatestRecordedAt(): Promise<string | null> {
  const [bowlResult, individualResult] = await Promise.all([
    supabase
      .from("bowl_records")
      .select("end_time")
      .not("end_time", "is", null)
      .not("end_amount_ml", "is", null)
      .order("end_time", { ascending: false })
      .limit(1),
    supabase
      .from("individual_records")
      .select("recorded_at")
      .order("recorded_at", { ascending: false })
      .limit(1),
  ]);

  if (bowlResult.error) {
    throw bowlResult.error;
  }
  if (individualResult.error) {
    throw individualResult.error;
  }

  const candidates = [bowlResult.data[0]?.end_time, individualResult.data[0]?.recorded_at].flatMap(
    (value) => (value ? [value] : []),
  );
  return findLatestRecordedAt(candidates.map((at) => ({ at })));
}
