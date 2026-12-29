import type { DailyAmount, DailyIntake } from "@/features/visualization/domain/dailySummary";

/** 色を持つ水皿の区分の数。登録順の先頭からこの数までは、水皿ごとに1区分にする */
const COLORED_BOWL_COUNT = 3;

/** 内訳の水皿の区分。0〜2 は登録順の水皿、3 は「その他の水皿」 */
export type BowlSlot = 0 | 1 | 2 | 3;

export const OTHER_BOWL_SLOT: BowlSlot = 3;

export const OTHER_BOWL_NAME = "その他の水皿";

/** 水皿1つ分の量 */
export type BowlShare = { bowlId: string; name: string; slot: BowlSlot; amountMl: number };

/** 区分1つ分の量。積み上げ棒や比率の帯の単位 */
export type BowlSegment = { slot: BowlSlot; name: string; amountMl: number };

export type Breakdown = {
  /** 水皿ごとの量。下から積む順（区分順、同じ区分では登録順。削除済みは名前順） */
  bowls: BowlShare[];
  /** 区分ごとの量。下から積む順 */
  segments: BowlSegment[];
};

/** 削除されていない水皿の登録順の ID から、水皿の区分を求める */
export function getBowlSlot(bowlId: string, activeBowlIds: string[]): BowlSlot {
  const index = activeBowlIds.indexOf(bowlId);
  return index >= 0 && index < COLORED_BOWL_COUNT ? (index as BowlSlot) : OTHER_BOWL_SLOT;
}

/**
 * 水皿ごとの量を、登録順の区分と「その他の水皿」にまとめる。
 * 4つ目以降と削除済みの水皿は「その他の水皿」になる。
 * 凡例には記録がある水皿をすべて出すため、0ml も結果に残す。
 */
export function buildBreakdown(
  bowlAmounts: Map<string, number>,
  bowlNames: Map<string, string>,
  activeBowlIds: string[],
): Breakdown {
  const order = (bowlId: string) => {
    const index = activeBowlIds.indexOf(bowlId);
    return index < 0 ? activeBowlIds.length : index;
  };

  const bowls = Array.from(bowlAmounts, ([bowlId, amountMl]) => ({
    bowlId,
    name: bowlNames.get(bowlId) ?? "",
    slot: getBowlSlot(bowlId, activeBowlIds),
    amountMl,
  })).toSorted(
    (a, b) =>
      order(a.bowlId) - order(b.bowlId) ||
      a.name.localeCompare(b.name, "ja") ||
      a.bowlId.localeCompare(b.bowlId),
  );

  const segments: BowlSegment[] = [];
  for (const bowl of bowls) {
    const last = segments.at(-1);
    if (last?.slot === bowl.slot) {
      last.amountMl += bowl.amountMl;
      continue;
    }
    segments.push({
      slot: bowl.slot,
      name: bowl.slot === OTHER_BOWL_SLOT ? OTHER_BOWL_NAME : bowl.name,
      amountMl: bowl.amountMl,
    });
  }

  return { bowls, segments };
}

/** グラフの1日分 */
export type ChartDay = {
  date: string;
  totalMl: number;
  individualMl: number;
  /** 区分ごとの量（添字が区分） */
  slotAmounts: [number, number, number, number];
  bowls: BowlShare[];
};

export type ChartData = {
  days: ChartDay[];
  /** 期間内に記録がある水皿の区分。凡例に使う */
  legend: BowlSegment[];
};

/** 日ごとの集計から、積み上げ棒グラフのデータと凡例を組み立てる */
export function buildChartData(
  series: DailyAmount[],
  intakes: Map<string, DailyIntake>,
  bowlNames: Map<string, string>,
  activeBowlIds: string[],
): ChartData {
  const periodAmounts = new Map<string, number>();

  const days = series.map(({ date, amountMl }): ChartDay => {
    const intake = intakes.get(date);
    const { bowls, segments } = buildBreakdown(
      intake?.bowlAmounts ?? new Map(),
      bowlNames,
      activeBowlIds,
    );
    for (const bowl of bowls) {
      periodAmounts.set(bowl.bowlId, (periodAmounts.get(bowl.bowlId) ?? 0) + bowl.amountMl);
    }
    const slotAmounts: ChartDay["slotAmounts"] = [0, 0, 0, 0];
    for (const segment of segments) {
      slotAmounts[segment.slot] = segment.amountMl;
    }
    return {
      date,
      totalMl: amountMl,
      individualMl: intake?.individualMl ?? 0,
      slotAmounts,
      bowls,
    };
  });

  return { days, legend: buildBreakdown(periodAmounts, bowlNames, activeBowlIds).segments };
}

/**
 * 積み上げ棒の区分を描く縦の位置と高さ。下に区分があるときは、下側を1px空けて境目にする。
 * 少量の区分が見えなくならないように、高さが小さいときは隙間を作らず、1px以上にする。
 */
export function segmentRect(
  y: number,
  height: number,
  hasBelow: boolean,
): { y: number; height: number } | null {
  if (height <= 0) return null;
  if (height < 1) return { y: y + height - 1, height: 1 };
  return { y, height: hasBelow && height >= 2 ? height - 1 : height };
}
