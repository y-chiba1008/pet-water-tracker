import { useState } from "react";
import { Info } from "lucide-react";
import { format, isSameDay, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import {
  BOWL_SLOT_COLORS,
  INDIVIDUAL_COLOR,
} from "@/features/visualization/components/breakdownColors";
import { BreakdownLabel } from "@/features/visualization/components/BreakdownLabel";
import {
  segmentRect,
  type BowlSlot,
  type ChartData,
  type ChartDay,
} from "@/features/visualization/domain/breakdown";

type DailyBarChartViewProps = {
  data: ChartData;
  extremes: { maxMl: number; minMl: number } | null;
  today: Date;
};

const BOWL_SLOTS: BowlSlot[] = [0, 1, 2, 3];

/** 積み上げ棒の区分1つ。下の区分との境目は隙間で分ける */
function Segment({ x, y, width, height, fill, value }: BarShapeProps) {
  // 積み上げ棒の value は [下端の値, 上端の値]
  const hasBelow = Array.isArray(value) && value[0] > 0;
  const rect = segmentRect(y, height, hasBelow);
  return rect ? <rect x={x} width={width} fill={fill} {...rect} /> : null;
}

function formatAxisDate(dateKey: string, today: Date): string {
  const date = parseISO(dateKey);
  if (isSameDay(date, today)) {
    return "今日";
  }
  return format(date, "M/d");
}

/** タップした日の合計と内訳 */
function DayDetail({ day }: { day: ChartDay }) {
  return (
    <div className="mt-2 rounded-xl border border-[#E7DFD8] bg-white px-3 py-2.5 text-xs leading-[18px] tabular-nums shadow-[0_8px_20px_-4px_rgba(120,113,108,0.12)]">
      <div className="flex items-center justify-between gap-2 font-bold text-[#292524]">
        <span>{format(parseISO(day.date), "M月d日（E）", { locale: ja })}</span>
        <span>合計 {day.totalMl}ml</span>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[#78716C]">
        {day.bowls
          .filter((bowl) => bowl.amountMl > 0)
          .map((bowl) => (
            <BreakdownLabel
              key={bowl.bowlId}
              color={BOWL_SLOT_COLORS[bowl.slot]}
              label={bowl.name}
              amountMl={bowl.amountMl}
            />
          ))}
        <BreakdownLabel color={INDIVIDUAL_COLOR} label="個別給水" amountMl={day.individualMl} />
      </div>
    </div>
  );
}

export function DailyBarChartView({ data, extremes, today }: DailyBarChartViewProps) {
  // 内訳はグラフに重ねず、下の枠に表示する
  const [detailElement, setDetailElement] = useState<HTMLDivElement | null>(null);
  const chartData = data.days.map((day) => ({
    ...day,
    label: formatAxisDate(day.date, today),
  }));

  const yMax = Math.max(extremes?.maxMl ?? 0, 50);
  const yDomainMax = Math.ceil(yMax / 50) * 50 || 50;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between rounded-xl bg-white px-4 py-2 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
        <span className="font-heading text-base leading-6 font-semibold text-[#292524]">
          直近30日間の飲水量推移
        </span>
        <span className="rounded-full bg-[#F5EFEB] px-2.5 py-1 text-[11px] leading-[14px] font-medium text-[#78716C]">
          30日間
        </span>
      </div>

      <div className="flex flex-col rounded-xl bg-white p-4 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] leading-[14px] font-medium text-[#78716C]">
          <div className="flex min-w-0 items-center gap-3">
            <ul className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1" aria-label="凡例">
              {data.legend.map((segment) => (
                <li key={segment.slot} className="flex min-w-0">
                  <BreakdownLabel color={BOWL_SLOT_COLORS[segment.slot]} label={segment.name} />
                </li>
              ))}
              <li className="flex">
                <BreakdownLabel color={INDIVIDUAL_COLOR} label="個別給水" />
              </li>
            </ul>
            <span>(ml)</span>
          </div>
          {extremes ? (
            <div className="flex items-center gap-2">
              <span>
                最高: <strong className="text-[#292524]">{extremes.maxMl}ml</strong>
              </span>
              <span>
                最低: <strong className="text-[#292524]">{extremes.minMl}ml</strong>
              </span>
            </div>
          ) : (
            <span>記録なし</span>
          )}
        </div>

        <div className="mt-1 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              barCategoryGap={1.5}
            >
              <CartesianGrid stroke="#E7DFD8" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "#78716C", fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: "#E7DFD8" }}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                domain={[0, yDomainMax]}
                width={32}
                tick={{ fill: "#A8A29E", fontSize: 10 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                portal={detailElement}
                cursor={{ fill: "rgba(120, 113, 108, 0.07)" }}
                content={({ active, payload }) => {
                  const day = payload?.[0]?.payload as ChartDay | undefined;
                  return active && day ? <DayDetail day={day} /> : null;
                }}
              />
              {/* 下から水皿の区分順に積み、一番上に個別給水を積む */}
              {BOWL_SLOTS.map((slot) => (
                <Bar
                  key={slot}
                  dataKey={(day: ChartDay) => day.slotAmounts[slot]}
                  stackId="intake"
                  fill={BOWL_SLOT_COLORS[slot]}
                  shape={Segment}
                  isAnimationActive={false}
                />
              ))}
              <Bar
                dataKey="individualMl"
                stackId="intake"
                fill={INDIVIDUAL_COLOR}
                shape={Segment}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div ref={setDetailElement} />

        <div className="mt-2 flex items-center gap-1 pt-1 text-xs leading-[18px] text-[#78716C]">
          <Info className="size-4 text-[#0284C7]" strokeWidth={1.75} />
          直近30日間の合計値を自動集計しています。
        </div>
      </div>
    </div>
  );
}
