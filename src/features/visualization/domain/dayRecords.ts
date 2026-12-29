import { endOfDay, parseISO } from "date-fns";
import {
  buildBreakdown,
  getBowlSlot,
  type Breakdown,
  type BowlSlot,
} from "@/features/visualization/domain/breakdown";
import {
  calcCycleAmount,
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
  /** 内訳の水皿の区分。行のアイコンの色に使う */
  bowlSlot: BowlSlot;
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
  /** 見出しの内訳 */
  breakdown: Breakdown;
  individualMl: number;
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
  activeBowlIds: string[],
): DayRecords {
  const start = parseISO(date);
  const range = { start, end: endOfDay(start) };

  const bowlAmounts = new Map<string, number>();
  const bowlNames = new Map<string, string>();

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
      bowlNames.set(record.bowl_id, record.bowl_name);
      bowlAmounts.set(record.bowl_id, (bowlAmounts.get(record.bowl_id) ?? 0) + part.amountMl);
      return [
        {
          id: record.id,
          bowlName: record.bowl_name,
          bowlSlot: getBowlSlot(record.bowl_id, activeBowlIds),
          startTime: record.start_time,
          endTime: record.end_time,
          startAmountMl: record.start_amount_ml,
          endAmountMl: record.end_amount_ml,
          // 全日の按分を合計すると、開始の年の打ち間違いなどで画面が固まるため、直接求める
          cycleAmountMl: calcCycleAmount(record),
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

  const individualMl = individualItems.reduce((sum, item) => sum + item.amountMl, 0);
  const totalMl = bowlItems.reduce((sum, item) => sum + item.dayAmountMl, 0) + individualMl;
  const breakdown = buildBreakdown(bowlAmounts, bowlNames, activeBowlIds);

  return { totalMl, breakdown, individualMl, bowlItems, individualItems };
}
