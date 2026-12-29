import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";
import { CupSoda, Droplet, Pencil } from "lucide-react";
import {
  BOWL_SLOT_COLORS,
  INDIVIDUAL_COLOR,
} from "@/features/visualization/components/breakdownColors";
import { BreakdownLabel } from "@/features/visualization/components/BreakdownLabel";
import { OTHER_BOWL_SLOT } from "@/features/visualization/domain/breakdown";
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
  onSelectBowlRecord: (id: string) => void;
  onSelectIndividualRecord: (item: DayIndividualItem) => void;
};

const ROW_CLASS =
  "flex min-h-14 w-full items-center gap-3 border-t border-[#F5EFEB] px-4 py-3 text-left hover:bg-[#fff8f5]";

function formatPeriodEdge(iso: string): string {
  return format(new Date(iso), "M/d HH:mm");
}

function EditIcon() {
  return <Pencil className="size-4 shrink-0 text-[#A8A29E]" aria-hidden="true" />;
}

function Amount({ amountMl }: { amountMl: number }) {
  return (
    <span className="shrink-0 text-base font-bold text-[#292524] tabular-nums">{amountMl}ml</span>
  );
}

/** 見出しの内訳。比率の帯は区分ごと、名前と値は水皿ごとに表示する */
function BreakdownSummary({ records }: { records: DayRecords }) {
  const { breakdown, individualMl } = records;
  const segments = [
    ...breakdown.segments.map((segment) => ({
      key: String(segment.slot),
      color: BOWL_SLOT_COLORS[segment.slot],
      amountMl: segment.amountMl,
    })),
    { key: "individual", color: INDIVIDUAL_COLOR, amountMl: individualMl },
  ].filter((segment) => segment.amountMl > 0);
  if (segments.length === 0) return null;

  return (
    <div className="px-4 pb-3">
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
        {segments.map((segment) => (
          <span
            key={segment.key}
            style={{ flexGrow: segment.amountMl, flexBasis: 0, backgroundColor: segment.color }}
          />
        ))}
      </div>
      <ul
        aria-label="内訳"
        className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs leading-[18px] text-[#78716C] tabular-nums"
      >
        {breakdown.bowls
          .filter((bowl) => bowl.amountMl > 0)
          .map((bowl) => (
            <li key={bowl.bowlId} className="flex min-w-0">
              <BreakdownLabel
                color={BOWL_SLOT_COLORS[bowl.slot]}
                label={bowl.name}
                amountMl={bowl.amountMl}
              />
            </li>
          ))}
        {individualMl > 0 ? (
          <li className="flex">
            <BreakdownLabel color={INDIVIDUAL_COLOR} label="個別給水" amountMl={individualMl} />
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function BowlRow({ item, onSelect }: { item: DayBowlItem; onSelect: () => void }) {
  const color = BOWL_SLOT_COLORS[item.bowlSlot];

  return (
    <li>
      <button type="button" className={ROW_CLASS} onClick={onSelect}>
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: `color-mix(in srgb, ${color} 14%, #FFFFFF)`,
            // 「その他の水皿」の色はアイコンには薄いため、濃い灰色にする
            color: item.bowlSlot === OTHER_BOWL_SLOT ? "#78716C" : color,
          }}
        >
          <Droplet className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="block min-w-0 flex-1 text-xs leading-[18px] text-[#78716C] tabular-nums">
          <span className="block truncate text-sm leading-5 font-semibold text-[#292524]">
            {item.bowlName}
          </span>
          <span className="block">
            {formatPeriodEdge(item.startTime)}〜{formatPeriodEdge(item.endTime)}
          </span>
          <span className="block">
            {item.startAmountMl}ml → {item.endAmountMl}ml
            {item.dayAmountMl === item.cycleAmountMl
              ? null
              : `（全体 ${item.cycleAmountMl}ml のうち）`}
          </span>
        </span>
        <Amount amountMl={item.dayAmountMl} />
        <EditIcon />
      </button>
    </li>
  );
}

function IndividualRow({ item, onSelect }: { item: DayIndividualItem; onSelect: () => void }) {
  return (
    <li>
      <button type="button" className={ROW_CLASS} onClick={onSelect}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fff0e8] text-[#EA580C]">
          <CupSoda className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="block min-w-0 flex-1 tabular-nums">
          <span className="block font-semibold text-[#292524]">
            {formatClockTime(item.recordedAt)}
          </span>
          <span className="block truncate text-xs leading-[18px] text-[#78716C]">
            {item.userName}
          </span>
        </span>
        <Amount amountMl={item.amountMl} />
        <EditIcon />
      </button>
    </li>
  );
}

export function DayRecordList({
  date,
  records,
  onSelectBowlRecord,
  onSelectIndividualRecord,
}: DayRecordListProps) {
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
      <BreakdownSummary records={records} />
      {isEmpty ? (
        <p className="border-t border-[#F5EFEB] px-4 py-6 text-center text-[#78716C]">
          記録がありません
        </p>
      ) : (
        <ul>
          {bowlItems.map((item) => (
            <BowlRow key={item.id} item={item} onSelect={() => onSelectBowlRecord(item.id)} />
          ))}
          {individualItems.map((item) => (
            <IndividualRow
              key={item.id}
              item={item}
              onSelect={() => onSelectIndividualRecord(item)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
