import { useState } from "react";
import { formatRecordedAtLabel } from "@/shared/lib/dateTime";
import { AppShell } from "@/shared/components/AppShell";
import { CalendarView } from "@/features/visualization/components/CalendarView";
import { DayRecordList } from "@/features/visualization/components/DayRecordList";
import { LineChartView } from "@/features/visualization/components/LineChartView";
import { SummaryCards } from "@/features/visualization/components/SummaryCards";
import { ViewSwitcher } from "@/features/visualization/components/ViewSwitcher";
import {
  isCurrentYearMonth,
  isFutureYearMonth,
  shiftYearMonth,
  toLocalDateKey,
} from "@/features/visualization/domain/dailySummary";
import { buildDayRecords } from "@/features/visualization/domain/dayRecords";
import {
  useDailySummary,
  useLatestRecordedAt,
} from "@/features/visualization/hooks/useDailySummary";
import type { HomeViewMode } from "@/features/visualization/types";
import { FetchErrorMessage, LoadingMessage } from "@/shared/components/QueryStatusMessage";

function initialYearMonth(now = new Date()) {
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
}

export function HomePage() {
  const [mode, setMode] = useState<HomeViewMode>("calendar");
  const [calendarMonth, setCalendarMonth] = useState(initialYearMonth);
  // null は未選択（今月を表示中は今日を選択した扱いにする）
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const { data, isLoading, isError, refetch, isFetching, isPlaceholderData } = useDailySummary(
    calendarMonth.year,
    calendarMonth.month,
  );

  // 取得に失敗した場合は「前回の記録 —」と表示し、画面全体はエラーにしない
  const { data: latestRecordedAt } = useLatestRecordedAt();

  // 「今日」は集計時点の data.today に統一する（描画時の new Date() とは混ぜない）
  const nextMonth = shiftYearMonth(calendarMonth.year, calendarMonth.month, 1);
  const canGoNext = data ? !isFutureYearMonth(nextMonth.year, nextMonth.month, data.today) : false;

  const selectedDate =
    pickedDate ??
    (data && isCurrentYearMonth(calendarMonth.year, calendarMonth.month, data.today)
      ? toLocalDateKey(data.today)
      : null);

  // 月を切り替えたら、日の選択をやり直す
  const changeMonth = (next: { year: number; month: number }) => {
    setCalendarMonth(next);
    setPickedDate(null);
  };

  return (
    <AppShell title="ホーム">
      <div className="flex flex-col gap-4 pb-4">
        {isLoading ? <LoadingMessage className="pt-12" /> : null}

        {isError ? (
          <FetchErrorMessage
            className="pt-12"
            message="集計データの取得に失敗しました。もう一度お試しください。"
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        ) : null}

        {data ? (
          <>
            <SummaryCards
              todayAmountMl={data.todayAmountMl}
              latestRecordedAtLabel={
                latestRecordedAt ? formatRecordedAtLabel(latestRecordedAt, data.today) : null
              }
              monthAverageMl={data.monthAverageMl}
              monthRecordedDays={data.monthRecordedDays}
            />

            <ViewSwitcher mode={mode} onChange={setMode} />

            {mode === "calendar" ? (
              <CalendarView
                selectedDate={selectedDate}
                onSelectDate={setPickedDate}
                year={calendarMonth.year}
                month={calendarMonth.month}
                dailyAmounts={data.dailyAmounts}
                canGoNext={canGoNext}
                onPrevMonth={() =>
                  changeMonth(shiftYearMonth(calendarMonth.year, calendarMonth.month, -1))
                }
                onNextMonth={() => {
                  if (!canGoNext) return;
                  changeMonth(nextMonth);
                }}
                onGoToCurrentMonth={() => changeMonth(initialYearMonth(data.today))}
                today={data.today}
                isLoading={isPlaceholderData}
              />
            ) : (
              <LineChartView
                series={data.chartSeries}
                extremes={data.chartExtremes}
                today={data.today}
              />
            )}

            {/* 読み込み中は前の月のデータなので、一覧を出さない */}
            {mode === "calendar" && selectedDate && !isPlaceholderData ? (
              <DayRecordList
                date={selectedDate}
                records={buildDayRecords(data.bowlRecords, data.individualRecords, selectedDate)}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
