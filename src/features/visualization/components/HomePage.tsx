import { useRef, useState } from "react";
import { formatRecordedAtLabel } from "@/shared/lib/dateTime";
import { AppShell } from "@/shared/components/AppShell";
import { BowlRecordEditDialog } from "@/features/bowl-records/components/BowlRecordEditDialog";
import { IndividualRecordEditDialog } from "@/features/individual-records/components/IndividualRecordEditDialog";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import { CalendarView } from "@/features/visualization/components/CalendarView";
import { DayRecordList } from "@/features/visualization/components/DayRecordList";
import { DailyBarChartView } from "@/features/visualization/components/DailyBarChartView";
import { SummaryCards } from "@/features/visualization/components/SummaryCards";
import { ViewSwitcher } from "@/features/visualization/components/ViewSwitcher";
import { buildChartData } from "@/features/visualization/domain/breakdown";
import {
  isCurrentYearMonth,
  isFutureYearMonth,
  shiftYearMonth,
  toLocalDateKey,
} from "@/features/visualization/domain/dailySummary";
import {
  buildDayRecords,
  type DayIndividualItem,
} from "@/features/visualization/domain/dayRecords";
import {
  useDailySummary,
  useLatestRecordedAt,
} from "@/features/visualization/hooks/useDailySummary";
import type { HomeViewMode } from "@/features/visualization/types";
import { FetchErrorMessage, LoadingMessage } from "@/shared/components/QueryStatusMessage";
import { SuccessToast } from "@/shared/components/SuccessToast";
import { useSuccessMessage } from "@/shared/hooks/useSuccessMessage";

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
  const summary = useDailySummary(calendarMonth.year, calendarMonth.month);
  const { data, isPlaceholderData } = summary;
  // 内訳の区分は水皿の登録順で決まるため、水皿の一覧がそろうまで表示しない
  const bowls = useBowls();
  const activeBowlIds = bowls.data?.map((bowl) => bowl.id);
  const isLoading = summary.isLoading || bowls.isLoading;
  const isError = summary.isError || bowls.isError;

  // 修正ダイアログの対象
  const [editingBowlRecordId, setEditingBowlRecordId] = useState<string | null>(null);
  const [editingIndividual, setEditingIndividual] = useState<DayIndividualItem | null>(null);
  const [successMessage, setSuccessMessage] = useSuccessMessage();
  // ダイアログを閉じた後に、開いた行へフォーカスを戻す
  const openerRef = useRef<Element | null>(null);
  const listAreaRef = useRef<HTMLDivElement>(null);
  const rememberOpener = () => {
    openerRef.current = document.activeElement;
  };
  const focusAfterDialog = () => {
    const opener = openerRef.current;
    // 削除などで行が無くなった場合は、一覧の領域へ戻す
    if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus();
    } else {
      listAreaRef.current?.focus();
    }
  };

  const finishEdit = (message: string) => {
    setEditingBowlRecordId(null);
    setEditingIndividual(null);
    setSuccessMessage(message);
  };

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
            isRetrying={summary.isFetching || bowls.isFetching}
            onRetry={() => {
              void summary.refetch();
              void bowls.refetch();
            }}
          />
        ) : null}

        {data && activeBowlIds ? (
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
              <DailyBarChartView
                data={buildChartData(
                  data.chartSeries,
                  data.intakes,
                  new Map(data.bowlRecords.map((record) => [record.bowl_id, record.bowl_name])),
                  activeBowlIds,
                )}
                extremes={data.chartExtremes}
                today={data.today}
              />
            )}

            {/* 読み込み中は前の月のデータなので、一覧を出さない */}
            {mode === "calendar" && selectedDate && !isPlaceholderData ? (
              <div ref={listAreaRef} tabIndex={-1} className="outline-none">
                <DayRecordList
                  onSelectBowlRecord={(id) => {
                    rememberOpener();
                    setEditingBowlRecordId(id);
                  }}
                  onSelectIndividualRecord={(item) => {
                    rememberOpener();
                    setEditingIndividual(item);
                  }}
                  date={selectedDate}
                  records={buildDayRecords(
                    data.bowlRecords,
                    data.individualRecords,
                    selectedDate,
                    activeBowlIds,
                  )}
                />
              </div>
            ) : null}
          </>
        ) : null}

        {editingBowlRecordId ? (
          <BowlRecordEditDialog
            recordId={editingBowlRecordId}
            onClose={() => setEditingBowlRecordId(null)}
            onCloseAutoFocus={focusAfterDialog}
            onDone={finishEdit}
          />
        ) : null}
        {editingIndividual ? (
          <IndividualRecordEditDialog
            record={editingIndividual}
            onClose={() => setEditingIndividual(null)}
            onCloseAutoFocus={focusAfterDialog}
            onDone={finishEdit}
          />
        ) : null}
        <SuccessToast message={successMessage} />
      </div>
    </AppShell>
  );
}
