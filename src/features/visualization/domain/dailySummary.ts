import {
  addDays,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  format,
  startOfDay,
  startOfMonth,
  subDays,
  differenceInCalendarDays,
  max as maxDate,
  min as minDate,
} from "date-fns";
import { calcWaterAmount, isAbnormal } from "@/features/bowl-records/domain/bowlRecord";

export type DailyAmount = {
  /** ローカル日付キー (yyyy-MM-dd) */
  date: string;
  amountMl: number;
};

/** 1日分の飲水量と、その内訳 */
export type DailyIntake = {
  /** 水皿 id ごとの按分後の量 */
  bowlAmounts: Map<string, number>;
  individualMl: number;
  totalMl: number;
};

export type CompletedBowlRecordForSummary = {
  bowl_id: string;
  start_time: string;
  end_time: string;
  start_amount_ml: number;
  end_amount_ml: number;
};

export type IndividualRecordForSummary = {
  recorded_at: string;
  amount_ml: number;
};

/** ISO 日時をローカル日付キー (yyyy-MM-dd) に変換する */
export function toLocalDateKey(isoOrDate: string | Date): string {
  return format(new Date(isoOrDate), "yyyy-MM-dd");
}

/** 1サイクル全体の飲水量。終了容量が開始容量より大きい異常値は 0ml とする */
export function calcCycleAmount(record: CompletedBowlRecordForSummary): number {
  return isAbnormal(record.start_amount_ml, record.end_amount_ml)
    ? 0
    : calcWaterAmount(record.start_amount_ml, record.end_amount_ml);
}

/**
 * 1サイクルの飲水量を、日付ごとの時間の割合で最大剰余法により分ける。日付の昇順で返す。
 * 時間が0より長い日だけを返すため、ちょうど 0:00 に終わるサイクルは終了日を含めない。
 * 開始と終了が同じ時刻なら、終了日に全量を計上する。
 * 終了容量が開始容量より大きい異常値は、水皿記録フォームの表示と同じく 0ml として扱う。
 * range を指定すると、按分はサイクル全体で行ったうえで、期間内の日だけを返す。
 */
export function splitCycleByDay(
  record: CompletedBowlRecordForSummary,
  range?: { start: Date; end: Date },
): DailyAmount[] {
  const total = calcCycleAmount(record);
  const start = new Date(record.start_time);
  const end = new Date(record.end_time);
  const cycleMs = end.getTime() - start.getTime();
  if (cycleMs === 0) {
    return toDailyAmounts([{ day: startOfDay(end), amountMl: total }], range);
  }

  const parts: { day: Date; amountMl: number; remainder: number }[] = [];
  let day = startOfDay(start);
  while (day < end) {
    // 夏時間などで1日が24時間とは限らないため、日の長さは日付の境目どうしの差で求める
    const nextDay = startOfDay(addDays(day, 1));
    const dayMs =
      Math.min(end.getTime(), nextDay.getTime()) - Math.max(start.getTime(), day.getTime());
    // 浮動小数の誤差で同じ値の日に順位が付かないように、整数の商と余りで扱う
    const scaled = total * dayMs;
    const remainder = scaled % cycleMs;
    parts.push({ day, amountMl: (scaled - remainder) / cycleMs, remainder });
    day = nextDay;
  }

  const shortage = total - parts.reduce((sum, part) => sum + part.amountMl, 0);
  // sort は安定なため、余りが同じ日は日付の早い順のまま残る
  for (const part of parts.toSorted((a, b) => b.remainder - a.remainder).slice(0, shortage)) {
    part.amountMl += 1;
  }

  return toDailyAmounts(parts, range);
}

/**
 * 期間内の日だけを日付キーに変換する。開始日時の年の打ち間違いなどで日数が非常に多い記録でも
 * 画面が固まらないように、時間のかかる日付の整形は期間内の日に限る。
 */
function toDailyAmounts(
  parts: { day: Date; amountMl: number }[],
  range?: { start: Date; end: Date },
): DailyAmount[] {
  const first = range ? startOfDay(range.start).getTime() : -Infinity;
  const last = range ? range.end.getTime() : Infinity;
  return parts
    .filter(({ day }) => day.getTime() >= first && day.getTime() <= last)
    .map(({ day, amountMl }) => ({ date: toLocalDateKey(day), amountMl }));
}

/**
 * 日付ごとに、水皿ごとの量（按分後）と個別記録の量を集計する。合計はこれらの和とする。
 * 期間の外の日には一部のサイクルの値しか入らないため、結果に含めない。
 * 進行中サイクル（呼び出し側で除外）は含めない。
 */
export function aggregateDailyAmounts(
  bowlRecords: CompletedBowlRecordForSummary[],
  individualRecords: IndividualRecordForSummary[],
  range: { start: Date; end: Date },
): Map<string, DailyIntake> {
  const firstKey = toLocalDateKey(range.start);
  const lastKey = toLocalDateKey(range.end);
  const intakes = new Map<string, DailyIntake>();

  const intakeOf = (date: string): DailyIntake => {
    const intake = intakes.get(date) ?? {
      bowlAmounts: new Map<string, number>(),
      individualMl: 0,
      totalMl: 0,
    };
    intakes.set(date, intake);
    return intake;
  };

  for (const record of bowlRecords) {
    for (const { date, amountMl } of splitCycleByDay(record, range)) {
      const intake = intakeOf(date);
      intake.bowlAmounts.set(
        record.bowl_id,
        (intake.bowlAmounts.get(record.bowl_id) ?? 0) + amountMl,
      );
      intake.totalMl += amountMl;
    }
  }

  for (const record of individualRecords) {
    const date = toLocalDateKey(record.recorded_at);
    if (date < firstKey || date > lastKey) continue;
    const intake = intakeOf(date);
    intake.individualMl += record.amount_ml;
    intake.totalMl += record.amount_ml;
  }

  return intakes;
}

/** 指定期間の全日について日別合計を並べる（記録なしは 0） */
export function buildDailySeries(
  dailyAmounts: Map<string, number>,
  range: { start: Date; end: Date },
): DailyAmount[] {
  return eachDayOfInterval({
    start: startOfDay(range.start),
    end: startOfDay(range.end),
  }).map((day) => {
    const date = toLocalDateKey(day);
    return {
      date,
      amountMl: dailyAmounts.get(date) ?? 0,
    };
  });
}

/**
 * 折れ線グラフ用の期間（直近30日・今日含む）。
 * 例: 9/22 なら 8/24〜9/22
 */
export function getChartRange(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  return {
    start: startOfDay(subDays(now, 29)),
    end: endOfDay(now),
  };
}

/** カレンダー表示用の当月レンジ */
export function getMonthRange(year: number, month: number): { start: Date; end: Date } {
  const anchor = new Date(year, month - 1, 1);
  return {
    start: startOfMonth(anchor),
    end: endOfMonth(anchor),
  };
}

/**
 * データ取得に必要な全体レンジ（表示カレンダー月 + 直近30日グラフ）
 */
export function getSummaryFetchRange(
  now: Date = new Date(),
  calendarYear: number = now.getFullYear(),
  calendarMonth: number = now.getMonth() + 1,
): {
  start: Date;
  end: Date;
} {
  const chart = getChartRange(now);
  const month = getMonthRange(calendarYear, calendarMonth);
  return {
    start: minDate([chart.start, month.start]),
    end: maxDate([chart.end, month.end]),
  };
}

/** 年月を delta ヶ月ずらす（month は 1–12） */
export function shiftYearMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const date = new Date(year, month - 1 + delta, 1);
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  };
}

/** 指定年月が now の当月かどうか */
export function isCurrentYearMonth(year: number, month: number, now: Date = new Date()): boolean {
  return year === now.getFullYear() && month === now.getMonth() + 1;
}

/** 指定年月が now の当月より未来かどうか */
export function isFutureYearMonth(year: number, month: number, now: Date = new Date()): boolean {
  if (year > now.getFullYear()) return true;
  if (year < now.getFullYear()) return false;
  return month > now.getMonth() + 1;
}

/**
 * 今月の1日平均と記録日数。
 * 平均 = 当月1日〜本日（含む）の給水量合計 / その日数
 * 記録日数は同期間のうちデータがある日の数
 */
export function calcMonthStats(
  dailyAmounts: Map<string, number>,
  year: number,
  month: number,
  now: Date = new Date(),
): { averageMl: number | null; recordedDays: number } {
  const { start, end: monthEnd } = getMonthRange(year, month);
  const today = startOfDay(now);

  if (today < start) {
    return { averageMl: null, recordedDays: 0 };
  }

  const rangeEnd = minDate([today, startOfDay(monthEnd)]);
  const dayCount = differenceInCalendarDays(rangeEnd, start) + 1;

  let sum = 0;
  let recordedDays = 0;

  for (const day of eachDayOfInterval({ start, end: rangeEnd })) {
    const amount = dailyAmounts.get(toLocalDateKey(day));
    if (amount === undefined) continue;
    sum += amount;
    recordedDays += 1;
  }

  return {
    averageMl: Math.round(sum / dayCount),
    recordedDays,
  };
}

/**
 * 期間内の全日から最高・最低を求める（記録なしの日は 0ml として含める）。
 * 全日が 0ml なら null
 */
export function calcSeriesExtremes(series: DailyAmount[]): { maxMl: number; minMl: number } | null {
  if (series.every((day) => day.amountMl === 0)) {
    return null;
  }

  const amounts = series.map((day) => day.amountMl);
  const maxMl = Math.max(...amounts);
  const minMl = Math.min(...amounts);
  return { maxMl, minMl };
}

export type TimestampedRecord = {
  at: string;
};

/** 最も新しい記録時刻（ISO）を返す */
export function findLatestRecordedAt(records: TimestampedRecord[]): string | null {
  let latest: string | null = null;
  let latestMs = -Infinity;

  for (const record of records) {
    // 不正な日時は NaN になり、次の比較が false になるため、最新にならない
    const ms = new Date(record.at).getTime();
    if (ms > latestMs) {
      latestMs = ms;
      latest = record.at;
    }
  }

  return latest;
}
