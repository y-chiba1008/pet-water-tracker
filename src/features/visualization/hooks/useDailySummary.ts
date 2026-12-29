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
  monthAverageMl: number | null;
  monthRecordedDays: number;
  chartSeries: { date: string; amountMl: number }[];
  chartExtremes: { maxMl: number; minMl: number } | null;
};

function buildViewModel(
  records: Awaited<ReturnType<typeof fetchSummaryRecords>>,
  now: Date,
  fetchRange: { start: Date; end: Date },
): DailySummaryViewModel {
  const completedBowls = records.bowlRecords.flatMap((record) => {
    if (record.end_time == null || record.end_amount_ml == null) {
      return [];
    }
    return [
      {
        bowl_id: record.bowl_id,
        start_time: record.start_time,
        end_time: record.end_time,
        start_amount_ml: record.start_amount_ml,
        end_amount_ml: record.end_amount_ml,
      },
    ];
  });

  const intakes = aggregateDailyAmounts(
    completedBowls,
    records.individualRecords.map((record) => ({
      recorded_at: record.recorded_at,
      amount_ml: record.amount_ml,
    })),
    fetchRange,
  );
  const dailyAmounts = new Map(Array.from(intakes, ([date, intake]) => [date, intake.totalMl]));

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStats = calcMonthStats(dailyAmounts, year, month, now);
  const chartSeries = buildDailySeries(dailyAmounts, getChartRange(now));

  return {
    today: now,
    dailyAmounts,
    todayAmountMl: dailyAmounts.get(toLocalDateKey(now)) ?? 0,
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
      const records = await fetchSummaryRecords({
        fromIso: fetchRange.start.toISOString(),
        toIso: fetchRange.end.toISOString(),
      });
      return buildViewModel(records, now, fetchRange);
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * 「前回の記録」用の最新の記録日時。表示月に依存しないので、月ごとの集計とは別のクエリにする。
 * dailySummaryQueryKey の配下に置くため、記録の変更時に集計と一緒に無効化される
 */
export function useLatestRecordedAt() {
  return useQuery({
    queryKey: [...dailySummaryQueryKey, "latest-recorded-at"],
    queryFn: fetchLatestRecordedAt,
  });
}
