import { endOfDay, parseISO } from "date-fns";
import {
  splitCycleByDay,
  toLocalDateKey,
  type CompletedBowlRecordForSummary,
  type IndividualRecordForSummary,
} from "@/features/visualization/domain/dailySummary";

export type BowlRecordForDayList = CompletedBowlRecordForSummary & {
  id: string;
  bowl_name: string;
};

export type IndividualRecordForDayList = IndividualRecordForSummary & {
  id: string;
  user_name: string | null;
};

/** 記録一覧の水皿記録の項目 */
export type DayBowlItem = {
  id: string;
  bowlName: string;
  startTime: string;
  endTime: string;
  startAmountMl: number;
  endAmountMl: number;
  /** サイクル全体の飲水量 */
  cycleAmountMl: number;
  /** 選択した日に按分された飲水量 */
  dayAmountMl: number;
};

/** 記録一覧の個別記録の項目 */
export type DayIndividualItem = {
  id: string;
  recordedAt: string;
  amountMl: number;
  userName: string;
};

export type DayRecords = {
  totalMl: number;
  bowlItems: DayBowlItem[];
  individualItems: DayIndividualItem[];
};

/**
 * 選択した日（yyyy-MM-dd）の記録一覧を組み立てる。
 * 按分はカレンダーの集計と同じ splitCycleByDay を使うため、合計はカレンダーの値と一致する。
 * 水皿記録は水皿名順（同じ水皿では開始時刻の早い順）、個別記録は時刻の早い順に並べる。
 */
export function buildDayRecords(
  bowlRecords: BowlRecordForDayList[],
  individualRecords: IndividualRecordForDayList[],
  date: string,
): DayRecords {
  const start = parseISO(date);
  const range = { start, end: endOfDay(start) };

  const bowlItems = bowlRecords
    .toSorted(
      (a, b) =>
        a.bowl_name.localeCompare(b.bowl_name, "ja") ||
        // 同じ名前の別の水皿が混ざらないように、水皿ごとにまとめる
        a.bowl_id.localeCompare(b.bowl_id) ||
        Date.parse(a.start_time) - Date.parse(b.start_time),
    )
    .flatMap((record): DayBowlItem[] => {
      // かかっていない日は空になる
      const [part] = splitCycleByDay(record, range);
      if (!part) return [];
      // 全体の量は、期間を指定しない按分の合計とする（異常値の扱いを按分と揃える）
      const cycleAmountMl = splitCycleByDay(record).reduce((sum, p) => sum + p.amountMl, 0);
      return [
        {
          id: record.id,
          bowlName: record.bowl_name,
          startTime: record.start_time,
          endTime: record.end_time,
          startAmountMl: record.start_amount_ml,
          endAmountMl: record.end_amount_ml,
          cycleAmountMl,
          dayAmountMl: part.amountMl,
        },
      ];
    });

  const individualItems = individualRecords
    .filter((record) => toLocalDateKey(record.recorded_at) === date)
    .toSorted((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at))
    .map((record) => ({
      id: record.id,
      recordedAt: record.recorded_at,
      amountMl: record.amount_ml,
      userName: record.user_name || "名前未設定",
    }));

  const totalMl =
    bowlItems.reduce((sum, item) => sum + item.dayAmountMl, 0) +
    individualItems.reduce((sum, item) => sum + item.amountMl, 0);

  return { totalMl, bowlItems, individualItems };
}
