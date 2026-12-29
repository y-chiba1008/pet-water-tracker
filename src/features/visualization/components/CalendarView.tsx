import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ja } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isCurrentYearMonth, toLocalDateKey } from "@/features/visualization/domain/dailySummary";
import { cn } from "@/lib/utils";
import { LoadingMessage } from "@/shared/components/QueryStatusMessage";

type CalendarViewProps = {
  year: number;
  month: number;
  dailyAmounts: Map<string, number>;
  canGoNext: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToCurrentMonth: () => void;
  today: Date;
  /** 選択中の日（yyyy-MM-dd） */
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
  /** true の間は日付グリッドの代わりに読み込み中の表示を出す（月の切替ボタンは操作できる） */
  isLoading?: boolean;
};

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;

function formatCellAmount(amount: number | undefined): string {
  if (amount === undefined) return "—";
  return `${amount}ml`;
}

export function CalendarView({
  year,
  month,
  dailyAmounts,
  canGoNext,
  onPrevMonth,
  onNextMonth,
  onGoToCurrentMonth,
  today,
  selectedDate,
  onSelectDate,
  isLoading = false,
}: CalendarViewProps) {
  const monthStart = startOfMonth(new Date(year, month - 1, 1));
  const monthEnd = endOfMonth(monthStart);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const isCurrentMonth = isCurrentYearMonth(year, month, today);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            aria-label="前の月"
            onClick={onPrevMonth}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#78716C] transition-colors hover:bg-[#F5EFEB]"
          >
            <ChevronLeft className="size-5" strokeWidth={1.75} />
          </button>
          <span className="font-heading truncate text-xl leading-7 font-semibold text-[#292524]">
            {format(monthStart, "yyyy年 M月", { locale: ja })}
          </span>
          <button
            type="button"
            aria-label="次の月"
            disabled={!canGoNext}
            onClick={onNextMonth}
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full transition-colors",
              canGoNext ? "text-[#78716C] hover:bg-[#F5EFEB]" : "cursor-not-allowed text-[#A8A29E]",
            )}
          >
            <ChevronRight className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        {isCurrentMonth ? (
          <span className="shrink-0 rounded-full bg-[#E0F2FE] px-2.5 py-1 text-[11px] leading-[14px] font-medium text-[#0284C7]">
            今月
          </span>
        ) : (
          <button
            type="button"
            onClick={onGoToCurrentMonth}
            className="shrink-0 rounded-full bg-[#F5EFEB] px-2.5 py-1 text-[11px] leading-[14px] font-medium text-[#78716C] transition-colors hover:bg-[#eae1da] hover:text-[#292524]"
          >
            今月へ
          </button>
        )}
      </div>

      <div className="flex flex-col rounded-xl bg-white p-4 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
        <div className="grid grid-cols-7 pb-1 text-center">
          {WEEKDAY_LABELS.map((label, index) => (
            <span
              key={label}
              className={cn(
                "py-1 text-[11px] leading-[14px] font-medium",
                index === 0 && "text-[#EA580C]/80",
                index === 6 && "text-[#0284C7]/80",
                index !== 0 && index !== 6 && "text-[#78716C]",
              )}
            >
              {label}
            </span>
          ))}
        </div>

        {isLoading ? (
          <LoadingMessage />
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const inMonth = isSameMonth(day, monthStart);
              const isToday = isSameDay(day, today);
              const key = toLocalDateKey(day);
              const amount = dailyAmounts.get(key);
              const weekday = day.getDay();
              const selectable = inMonth && (isToday || day <= today);
              const isSelected = selectable && key === selectedDate;
              const dateLabel = format(day, "M月d日（E）", { locale: ja });
              const amountLabel = amount === undefined ? "記録なし" : `${amount}ml`;

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!selectable}
                  aria-pressed={selectable ? isSelected : undefined}
                  aria-label={selectable ? `${dateLabel} ${amountLabel}` : dateLabel}
                  onClick={() => onSelectDate(key)}
                  className={cn(
                    "flex h-14 min-w-0 flex-col justify-between rounded-lg p-1 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#0284C7]",
                    !inMonth && "bg-[#fcf2eb]/40 opacity-35",
                    inMonth && !isToday && "bg-[#fcf2eb]",
                    isToday && "bg-[#E0F2FE]/70 shadow-xs",
                    isSelected && "shadow-[inset_0_0_0_2px_#0284C7,0_2px_8px_rgba(2,132,199,0.16)]",
                    isSelected && (isToday ? "bg-[#E0F2FE]" : "bg-white"),
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span
                      className={cn(
                        "text-xs leading-[18px]",
                        !inMonth && "text-[#A8A29E]",
                        inMonth && isToday && "font-bold text-[#0EA5E9]",
                        inMonth && !isToday && weekday === 0 && "text-[#EA580C]",
                        inMonth && !isToday && weekday === 6 && "text-[#0284C7]",
                        inMonth && !isToday && weekday !== 0 && weekday !== 6 && "text-[#78716C]",
                      )}
                    >
                      {format(day, "d")}
                    </span>
                    {isToday ? <span className="size-1.5 rounded-full bg-[#0EA5E9]" /> : null}
                  </span>
                  <span
                    className={cn(
                      "self-center text-[11px] leading-[14px] font-semibold tabular-nums",
                      amount === undefined
                        ? "text-[#A8A29E]"
                        : isToday
                          ? "font-bold text-[#0EA5E9]"
                          : "text-[#292524]",
                    )}
                  >
                    {formatCellAmount(amount)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
