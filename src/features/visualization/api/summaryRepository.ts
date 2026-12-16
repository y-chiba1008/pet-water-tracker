import { supabase } from "@/shared/lib/supabaseClient";
import { findLatestRecordedAt } from "@/features/visualization/domain/dailySummary";
import type { BowlRecordRow, IndividualRecordRow } from "@/features/visualization/types";

export type SummaryRecords = {
  bowlRecords: BowlRecordRow[];
  individualRecords: IndividualRecordRow[];
};

/** 1回の取得件数。PostgREST の max_rows（supabase/config.toml）以下にする。 */
const PAGE_SIZE = 1000;

/**
 * 件数上限（max_rows）を超えても欠けないように、ページを順に取得して全件を返す。
 * ページ間で並びがずれないよう、取得側で一意な列（id）の昇順に並べること。
 */
async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: Error | null }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) {
      throw error;
    }
    const page = data ?? [];
    all.push(...page);
    if (page.length < PAGE_SIZE) {
      return all;
    }
  }
}

/**
 * 指定期間の完了済み水皿記録と個別記録を取得する。
 * 水皿は end_time、個別は recorded_at で期間フィルタする。
 * 件数が多くても欠けないよう、ページングして全件を取得する。
 */
export async function fetchSummaryRecords(range: {
  fromIso: string;
  toIso: string;
}): Promise<SummaryRecords> {
  const [bowlRecords, individualRecords] = await Promise.all([
    fetchAllPages<BowlRecordRow>((from, to) =>
      supabase
        .from("bowl_records")
        .select("*")
        .not("end_time", "is", null)
        .gte("end_time", range.fromIso)
        .lte("end_time", range.toIso)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllPages<IndividualRecordRow>((from, to) =>
      supabase
        .from("individual_records")
        .select("*")
        .gte("recorded_at", range.fromIso)
        .lte("recorded_at", range.toIso)
        .order("id", { ascending: true })
        .range(from, to),
    ),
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
