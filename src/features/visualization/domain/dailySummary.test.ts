import { describe, expect, it } from "vitest";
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

describe("aggregateDailyAmounts", () => {
  it("sums bowl water by end_time date and individual by recorded_at date", () => {
    const totals = aggregateDailyAmounts(
      [
        {
          end_time: new Date(2026, 8, 22, 10, 0).toISOString(),
          start_amount_ml: 240,
          end_amount_ml: 100,
        },
        {
          end_time: new Date(2026, 8, 22, 18, 0).toISOString(),
          start_amount_ml: 200,
          end_amount_ml: 150,
        },
      ],
      [
        {
          recorded_at: new Date(2026, 8, 22, 12, 0).toISOString(),
          amount_ml: 20,
        },
        {
          recorded_at: new Date(2026, 8, 21, 9, 0).toISOString(),
          amount_ml: 30,
        },
      ],
    );

    expect(totals.get("2026-09-22")).toBe(140 + 50 + 20);
    expect(totals.get("2026-09-21")).toBe(30);
  });

  it("keeps a zero amount day key when start equals end", () => {
    const totals = aggregateDailyAmounts(
      [
        {
          end_time: new Date(2026, 8, 22, 10, 0).toISOString(),
          start_amount_ml: 100,
          end_amount_ml: 100,
        },
      ],
      [],
    );

    expect(totals.get("2026-09-22")).toBe(0);
    expect(totals.has("2026-09-22")).toBe(true);
  });

  it("treats an abnormal bowl record (end greater than start) as 0 instead of subtracting", () => {
    const totals = aggregateDailyAmounts(
      [
        {
          end_time: new Date(2026, 8, 22, 10, 0).toISOString(),
          start_amount_ml: 200,
          end_amount_ml: 250,
        },
        {
          end_time: new Date(2026, 8, 22, 18, 0).toISOString(),
          start_amount_ml: 200,
          end_amount_ml: 150,
        },
      ],
      [
        {
          recorded_at: new Date(2026, 8, 22, 12, 0).toISOString(),
          amount_ml: 20,
        },
      ],
    );

    expect(totals.get("2026-09-22")).toBe(0 + 50 + 20);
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
