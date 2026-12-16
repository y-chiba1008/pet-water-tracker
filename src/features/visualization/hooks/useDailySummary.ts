import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  fetchLatestRecordedAt,
  fetchSummaryRecords,
} from "@/features/visualization/api/summaryRepository";
import {
  aggregateDailyAmounts,
  buildDailySeries,
  calcMonthStats,
  calcSeriesExtremes,
  getChartRange,
  getSummaryFetchRange,
  toLocalDateKey,
} from "@/features/visualization/domain/dailySummary";

export const dailySummaryQueryKey = ["visualization", "daily-summary"] as const;

export type DailySummaryViewModel = {
  /** 集計の基準にした現在日時。画面の「今日」の判定にもこの値を使う */
  today: Date;
  dailyAmounts: Map<string, number>;
  todayAmountMl: number;
  latestRecordedAt: string | null;
  monthAverageMl: number | null;
  monthRecordedDays: number;
  chartSeries: { date: string; amountMl: number }[];
  chartExtremes: { maxMl: number; minMl: number } | null;
};

function buildViewModel(
  records: Awaited<ReturnType<typeof fetchSummaryRecords>>,
  now: Date,
  latestRecordedAt: string | null,
): DailySummaryViewModel {
  const completedBowls = records.bowlRecords.flatMap((record) => {
    if (record.end_time == null || record.end_amount_ml == null) {
      return [];
    }
    return [
      {
        end_time: record.end_time,
        start_amount_ml: record.start_amount_ml,
        end_amount_ml: record.end_amount_ml,
      },
    ];
  });

  const dailyAmounts = aggregateDailyAmounts(
    completedBowls,
    records.individualRecords.map((record) => ({
      recorded_at: record.recorded_at,
      amount_ml: record.amount_ml,
    })),
  );

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStats = calcMonthStats(dailyAmounts, year, month, now);
  const chartSeries = buildDailySeries(dailyAmounts, getChartRange(now));

  return {
    today: now,
    dailyAmounts,
    todayAmountMl: dailyAmounts.get(toLocalDateKey(now)) ?? 0,
    latestRecordedAt,
    monthAverageMl: monthStats.averageMl,
    monthRecordedDays: monthStats.recordedDays,
    chartSeries,
    chartExtremes: calcSeriesExtremes(chartSeries),
  };
}

export function useDailySummary(calendarYear: number, calendarMonth: number) {
  // 描画中に現在日時を取得しない（react/purity）。日付が変わったあとは、
  // staleTime を過ぎた再取得（画面のフォーカス・再表示時）で queryFn が新しい now で集計し直す
  return useQuery({
    queryKey: [...dailySummaryQueryKey, calendarYear, calendarMonth],
    queryFn: async () => {
      const now = new Date();
      const fetchRange = getSummaryFetchRange(now, calendarYear, calendarMonth);
      // 「前回の記録」は取得範囲の外にある記録も対象にするため、最新の記録日時は別に取得する
      const [records, latestRecordedAt] = await Promise.all([
        fetchSummaryRecords({
          fromIso: fetchRange.start.toISOString(),
          toIso: fetchRange.end.toISOString(),
        }),
        fetchLatestRecordedAt(),
      ]);
      return buildViewModel(records, now, latestRecordedAt);
    },
    placeholderData: keepPreviousData,
  });
}
