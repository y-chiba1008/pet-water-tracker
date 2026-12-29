import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { CupSoda, Droplet } from "lucide-react";
import type {
  DayBowlItem,
  DayIndividualItem,
  DayRecords,
} from "@/features/visualization/domain/dayRecords";
import { formatClockTime } from "@/shared/lib/dateTime";

type DayRecordListProps = {
  /** 選択中の日（yyyy-MM-dd） */
  date: string;
  records: DayRecords;
};

const ROW_CLASS = "flex min-h-14 items-center gap-3 border-t border-[#F5EFEB] px-4 py-3";

function formatPeriodEdge(iso: string): string {
  return format(new Date(iso), "M/d HH:mm");
}

function Amount({ amountMl }: { amountMl: number }) {
  return (
    <span className="shrink-0 text-base font-bold text-[#292524] tabular-nums">{amountMl}ml</span>
  );
}

function BowlRow({ item }: { item: DayBowlItem }) {
  return (
    <li className={ROW_CLASS}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E0F2FE] text-[#0284C7]">
        <Droplet className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-xs leading-[18px] text-[#78716C] tabular-nums">
        <p className="truncate text-sm leading-5 font-semibold text-[#292524]">{item.bowlName}</p>
        <p>
          {formatPeriodEdge(item.startTime)}〜{formatPeriodEdge(item.endTime)}
        </p>
        <p>
          {item.startAmountMl}ml → {item.endAmountMl}ml
          {item.dayAmountMl === item.cycleAmountMl
            ? null
            : `（全体 ${item.cycleAmountMl}ml のうち）`}
        </p>
      </div>
      <Amount amountMl={item.dayAmountMl} />
    </li>
  );
}

function IndividualRow({ item }: { item: DayIndividualItem }) {
  return (
    <li className={ROW_CLASS}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fff0e8] text-[#EA580C]">
        <CupSoda className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 tabular-nums">
        <p className="font-semibold text-[#292524]">{formatClockTime(item.recordedAt)}</p>
        <p className="truncate text-xs leading-[18px] text-[#78716C]">{item.userName}</p>
      </div>
      <Amount amountMl={item.amountMl} />
    </li>
  );
}

export function DayRecordList({ date, records }: DayRecordListProps) {
  const { totalMl, bowlItems, individualItems } = records;
  const isEmpty = bowlItems.length === 0 && individualItems.length === 0;
  const heading = format(parseISO(date), "M月d日（E）", { locale: ja });

  return (
    <section
      aria-label={`${heading}の記録`}
      className="overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <h2 className="text-base font-semibold text-[#292524]">{heading}</h2>
        {isEmpty ? null : (
          <p>
            <span className="text-xs text-[#78716C]">合計 </span>
            <span className="text-xl font-bold text-[#292524] tabular-nums">{totalMl}ml</span>
          </p>
        )}
      </div>
      {isEmpty ? (
        <p className="border-t border-[#F5EFEB] px-4 py-6 text-center text-[#78716C]">
          記録がありません
        </p>
      ) : (
        <ul>
          {bowlItems.map((item) => (
            <BowlRow key={item.id} item={item} />
          ))}
          {individualItems.map((item) => (
            <IndividualRow key={item.id} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}
