import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aggregateDailyAmounts,
  buildDailySeries,
  calcMonthStats,
  calcSeriesExtremes,
  findLatestRecordedAt,
  getChartRange,
  getMonthRange,
  getSummaryFetchRange,
  isCurrentYearMonth,
  isFutureYearMonth,
  shiftYearMonth,
  splitCycleByDay,
  toLocalDateKey,
} from "@/features/visualization/domain/dailySummary";

describe("toLocalDateKey", () => {
  it("formats a Date as yyyy-MM-dd in local time", () => {
    expect(toLocalDateKey(new Date(2026, 8, 22, 15, 30))).toBe("2026-09-22");
  });

  it("formats an ISO string as yyyy-MM-dd in local time", () => {
    expect(toLocalDateKey(new Date(2026, 8, 22, 15, 30).toISOString())).toBe("2026-09-22");
  });
});

describe("getMonthRange", () => {
  it("returns the first and last day of the month", () => {
    const { start, end } = getMonthRange(2026, 9);
    expect(toLocalDateKey(start)).toBe("2026-09-01");
    expect(toLocalDateKey(end)).toBe("2026-09-30");
  });
});

/** 開始容量 200ml から `amountMl` を飲んだサイクル */
function cycle(start: Date, end: Date, amountMl: number, bowlId = "living") {
  return {
    bowl_id: bowlId,
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    start_amount_ml: 200,
    end_amount_ml: 200 - amountMl,
  };
}

describe("splitCycleByDay", () => {
  // タイムゾーンを差し替えるテストが失敗しても、後続のテストに残さない
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("splits by the hours in each day", () => {
    const record = cycle(new Date(2026, 0, 1, 20), new Date(2026, 0, 2, 21), 50);

    expect(splitCycleByDay(record)).toEqual([
      { date: "2026-01-01", amountMl: 8 },
      { date: "2026-01-02", amountMl: 42 },
    ]);
  });

  it("gives the shortage to the days with the largest remainders over 3 days", () => {
    const record = cycle(new Date(2026, 0, 1, 22), new Date(2026, 0, 3, 2), 10);

    expect(splitCycleByDay(record)).toEqual([
      { date: "2026-01-01", amountMl: 1 },
      { date: "2026-01-02", amountMl: 8 },
      { date: "2026-01-03", amountMl: 1 },
    ]);
  });

  it("prefers the earlier day when remainders are equal", () => {
    const record = cycle(new Date(2026, 0, 1, 23), new Date(2026, 0, 2, 1), 5);

    expect(splitCycleByDay(record)).toEqual([
      { date: "2026-01-01", amountMl: 3 },
      { date: "2026-01-02", amountMl: 2 },
    ]);
  });

  it("excludes the end day when the cycle ends at midnight", () => {
    const record = cycle(new Date(2026, 0, 1, 0), new Date(2026, 0, 2, 0), 30);

    expect(splitCycleByDay(record)).toEqual([{ date: "2026-01-01", amountMl: 30 }]);
  });

  it("puts the whole amount on the end date when start and end are the same time", () => {
    const at = new Date(2026, 0, 2, 0);

    expect(splitCycleByDay(cycle(at, at, 30))).toEqual([{ date: "2026-01-02", amountMl: 30 }]);
  });

  it("keeps days that are apportioned 0ml", () => {
    const record = cycle(new Date(2026, 0, 1, 23), new Date(2026, 0, 2, 23), 1);

    expect(splitCycleByDay(record)).toEqual([
      { date: "2026-01-01", amountMl: 0 },
      { date: "2026-01-02", amountMl: 1 },
    ]);
  });

  it("treats an abnormal record (end greater than start) as 0ml", () => {
    const record = cycle(new Date(2026, 0, 1, 8), new Date(2026, 0, 1, 10), -50);

    expect(splitCycleByDay(record)).toEqual([{ date: "2026-01-01", amountMl: 0 }]);
  });

  it("returns only the days in the range without changing the amounts", () => {
    // 1/1 から 1/4 まで 24 時間ずつ 4 日分
    const record = cycle(new Date(2026, 0, 1), new Date(2026, 0, 5), 120);

    // 期間の両端の日は含める
    expect(
      splitCycleByDay(record, { start: new Date(2026, 0, 2, 12), end: new Date(2026, 0, 3) }),
    ).toEqual([
      { date: "2026-01-02", amountMl: 30 },
      { date: "2026-01-03", amountMl: 30 },
    ]);
  });

  it("uses the actual length of a day shortened by daylight saving time", () => {
    vi.stubEnv("TZ", "America/New_York");
    // 3/8 は23時間、3/9 は24時間
    const record = cycle(new Date(2026, 2, 8), new Date(2026, 2, 10), 47);

    expect(splitCycleByDay(record)).toEqual([
      { date: "2026-03-08", amountMl: 23 },
      { date: "2026-03-09", amountMl: 24 },
    ]);
  });
});

describe("aggregateDailyAmounts", () => {
  const range = { start: new Date(2026, 8, 21), end: new Date(2026, 8, 22, 23, 59) };

  it("keeps the amounts per bowl and the individual amount with their total", () => {
    const intakes = aggregateDailyAmounts(
      [
        cycle(new Date(2026, 8, 22, 8), new Date(2026, 8, 22, 10), 140, "living"),
        cycle(new Date(2026, 8, 22, 10), new Date(2026, 8, 22, 18), 30, "living"),
        cycle(new Date(2026, 8, 22, 9), new Date(2026, 8, 22, 18), 50, "bed"),
      ],
      [
        { recorded_at: new Date(2026, 8, 22, 12).toISOString(), amount_ml: 20 },
        { recorded_at: new Date(2026, 8, 22, 13).toISOString(), amount_ml: 13 },
        { recorded_at: new Date(2026, 8, 21, 9).toISOString(), amount_ml: 30 },
      ],
      range,
    );

    expect(intakes.get("2026-09-22")).toEqual({
      bowlAmounts: new Map([
        ["living", 170],
        ["bed", 50],
      ]),
      individualMl: 33,
      totalMl: 253,
    });
    expect(intakes.get("2026-09-21")).toEqual({
      bowlAmounts: new Map(),
      individualMl: 30,
      totalMl: 30,
    });
  });

  it("drops the days outside the range", () => {
    const intakes = aggregateDailyAmounts(
      // 9/20 から 9/23 まで 24 時間ずつ 3 日分
      [cycle(new Date(2026, 8, 20), new Date(2026, 8, 23), 90)],
      [
        { recorded_at: new Date(2026, 8, 20, 12).toISOString(), amount_ml: 10 },
        { recorded_at: new Date(2026, 8, 23, 12).toISOString(), amount_ml: 10 },
      ],
      range,
    );

    expect([...intakes.keys()]).toEqual(["2026-09-21", "2026-09-22"]);
    expect(intakes.get("2026-09-21")?.totalMl).toBe(30);
    expect(intakes.get("2026-09-22")?.totalMl).toBe(30);
  });

  it("keeps a day with 0ml so that it counts as recorded", () => {
    const intakes = aggregateDailyAmounts(
      [cycle(new Date(2026, 8, 22, 8), new Date(2026, 8, 22, 10), 0)],
      [],
      range,
    );

    expect(intakes.get("2026-09-22")?.totalMl).toBe(0);
  });
});

describe("buildDailySeries", () => {
  it("fills missing days with 0", () => {
    const totals = new Map([["2026-09-21", 40]]);
    const series = buildDailySeries(totals, {
      start: new Date(2026, 8, 21),
      end: new Date(2026, 8, 23),
    });

    expect(series).toEqual([
      { date: "2026-09-21", amountMl: 40 },
      { date: "2026-09-22", amountMl: 0 },
      { date: "2026-09-23", amountMl: 0 },
    ]);
  });
});

describe("getChartRange", () => {
  it("returns 30 days ending today inclusive", () => {
    const now = new Date(2026, 8, 22, 15, 0);
    const { start, end } = getChartRange(now);

    expect(toLocalDateKey(start)).toBe("2026-08-24");
    expect(toLocalDateKey(end)).toBe("2026-09-22");
  });
});

describe("getSummaryFetchRange", () => {
  it("covers both the current month and the chart window", () => {
    const earlyMonth = new Date(2026, 8, 5, 12, 0);
    const { start, end } = getSummaryFetchRange(earlyMonth);
    expect(toLocalDateKey(start)).toBe("2026-08-07");
    expect(toLocalDateKey(end)).toBe("2026-09-30");

    const lateMonth = new Date(2026, 8, 28, 12, 0);
    const late = getSummaryFetchRange(lateMonth);
    expect(toLocalDateKey(late.start)).toBe("2026-08-30");
    expect(toLocalDateKey(late.end)).toBe("2026-09-30");
  });

  it("extends the range when a past calendar month is selected", () => {
    const now = new Date(2026, 8, 22, 12, 0);
    const { start, end } = getSummaryFetchRange(now, 2026, 6);
    expect(toLocalDateKey(start)).toBe("2026-06-01");
    expect(toLocalDateKey(end)).toBe("2026-09-22");
  });
});

describe("shiftYearMonth", () => {
  it("shifts across year boundaries", () => {
    expect(shiftYearMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftYearMonth(2025, 12, 1)).toEqual({ year: 2026, month: 1 });
  });
});

describe("isCurrentYearMonth / isFutureYearMonth", () => {
  const now = new Date(2026, 8, 22);

  it("detects the current month", () => {
    expect(isCurrentYearMonth(2026, 9, now)).toBe(true);
    expect(isCurrentYearMonth(2025, 9, now)).toBe(false);
    expect(isCurrentYearMonth(2026, 8, now)).toBe(false);
  });

  it("detects future months", () => {
    expect(isFutureYearMonth(2026, 10, now)).toBe(true);
    expect(isFutureYearMonth(2026, 9, now)).toBe(false);
    expect(isFutureYearMonth(2026, 8, now)).toBe(false);
    expect(isFutureYearMonth(2027, 1, now)).toBe(true);
    expect(isFutureYearMonth(2025, 12, now)).toBe(false);
  });
});

describe("calcMonthStats", () => {
  it("averages by elapsed days from the 1st through today", () => {
    const totals = new Map([
      ["2026-09-01", 100],
      ["2026-09-02", 200],
      ["2026-08-31", 999],
    ]);
    const now = new Date(2026, 8, 10, 15, 0);

    // (100 + 200) / 10 days = 30
    expect(calcMonthStats(totals, 2026, 9, now)).toEqual({
      averageMl: 30,
      recordedDays: 2,
    });
  });

  it("uses the 1st as a one-day month so far", () => {
    const totals = new Map([["2026-09-01", 120]]);
    const now = new Date(2026, 8, 1, 9, 0);

    expect(calcMonthStats(totals, 2026, 9, now)).toEqual({
      averageMl: 120,
      recordedDays: 1,
    });
  });

  it("returns 0 average when there are no records yet this month", () => {
    const now = new Date(2026, 8, 5, 12, 0);
    expect(calcMonthStats(new Map(), 2026, 9, now)).toEqual({
      averageMl: 0,
      recordedDays: 0,
    });
  });

  it("returns null average for a future calendar month", () => {
    const now = new Date(2026, 8, 5, 12, 0);
    expect(calcMonthStats(new Map(), 2026, 10, now)).toEqual({
      averageMl: null,
      recordedDays: 0,
    });
  });

  it("uses the full month length for a past calendar month", () => {
    const totals = new Map([
      ["2026-08-01", 100],
      ["2026-08-31", 200],
    ]);
    const now = new Date(2026, 8, 10, 12, 0);
    // (100 + 200) / 31 days ≈ 10
    expect(calcMonthStats(totals, 2026, 8, now)).toEqual({
      averageMl: 10,
      recordedDays: 2,
    });
  });
});

describe("calcSeriesExtremes", () => {
  it("treats days without records as 0ml", () => {
    expect(
      calcSeriesExtremes([
        { date: "2026-09-01", amountMl: 0 },
        { date: "2026-09-02", amountMl: 130 },
        { date: "2026-09-03", amountMl: 175 },
      ]),
    ).toEqual({ maxMl: 175, minMl: 0 });
  });

  it("returns the lowest recorded amount when every day has records", () => {
    expect(
      calcSeriesExtremes([
        { date: "2026-09-01", amountMl: 150 },
        { date: "2026-09-02", amountMl: 30 },
        { date: "2026-09-03", amountMl: 175 },
      ]),
    ).toEqual({ maxMl: 175, minMl: 30 });
  });

  it("finds the max and min when they are not at the ends of the series", () => {
    expect(
      calcSeriesExtremes([
        { date: "2026-09-01", amountMl: 100 },
        { date: "2026-09-02", amountMl: 300 },
        { date: "2026-09-03", amountMl: 50 },
        { date: "2026-09-04", amountMl: 200 },
      ]),
    ).toEqual({ maxMl: 300, minMl: 50 });
  });

  it("returns null when all days are zero", () => {
    expect(calcSeriesExtremes([{ date: "2026-09-01", amountMl: 0 }])).toBeNull();
  });

  it("returns null when the series is empty", () => {
    expect(calcSeriesExtremes([])).toBeNull();
  });
});

describe("findLatestRecordedAt", () => {
  it("returns the newest timestamp", () => {
    expect(
      findLatestRecordedAt([
        { at: "2026-09-21T10:00:00.000Z" },
        { at: "2026-09-22T09:00:00.000Z" },
        { at: "2026-09-20T20:00:00.000Z" },
      ]),
    ).toBe("2026-09-22T09:00:00.000Z");
  });

  it("returns the first one when timestamps are at the same instant", () => {
    expect(
      findLatestRecordedAt([
        { at: "2026-09-21T10:00:00.000Z" },
        { at: "2026-09-21T19:00:00+09:00" },
      ]),
    ).toBe("2026-09-21T10:00:00.000Z");
  });

  it("returns null for an empty list", () => {
    expect(findLatestRecordedAt([])).toBeNull();
  });

  it("skips invalid timestamps", () => {
    expect(findLatestRecordedAt([{ at: "not-a-date" }, { at: "2026-09-21T10:00:00.000Z" }])).toBe(
      "2026-09-21T10:00:00.000Z",
    );
  });
});
