import { describe, expect, it } from "vitest";
import {
  buildBreakdown,
  buildChartData,
  segmentRect,
} from "@/features/visualization/domain/breakdown";

const names = new Map([
  ["a", "リビング"],
  ["b", "寝室"],
  ["c", "廊下"],
  ["d", "玄関"],
  ["x", "旧い皿"],
]);
const active = ["a", "b", "c", "d"];

describe("buildBreakdown", () => {
  it("returns nothing when there is no bowl amount", () => {
    expect(buildBreakdown(new Map(), names, active)).toEqual({ bowls: [], segments: [] });
  });

  it("gives a segment to the first three bowls and combines the rest with deleted bowls", () => {
    const amounts = new Map([
      ["x", 1],
      ["d", 2],
      ["c", 3],
      ["b", 4],
      ["a", 5],
    ]);

    const result = buildBreakdown(amounts, names, active);

    expect(result.segments).toEqual([
      { slot: 0, name: "リビング", amountMl: 5 },
      { slot: 1, name: "寝室", amountMl: 4 },
      { slot: 2, name: "廊下", amountMl: 3 },
      { slot: 3, name: "その他の水皿", amountMl: 3 },
    ]);
    expect(result.bowls.map((bowl) => [bowl.name, bowl.slot])).toEqual([
      ["リビング", 0],
      ["寝室", 1],
      ["廊下", 2],
      ["玄関", 3],
      ["旧い皿", 3],
    ]);
  });

  it("keeps the slot of a bowl even when an earlier bowl has no record", () => {
    const result = buildBreakdown(new Map([["b", 0]]), names, active);

    expect(result.segments).toEqual([{ slot: 1, name: "寝室", amountMl: 0 }]);
  });

  it("moves later bowls forward when an earlier bowl is deleted", () => {
    const result = buildBreakdown(new Map([["d", 10]]), names, ["b", "c", "d"]);

    expect(result.segments).toEqual([{ slot: 2, name: "玄関", amountMl: 10 }]);
  });
});

describe("buildChartData", () => {
  it("builds the amounts of each day and the legend of the period", () => {
    const series = [
      { date: "2026-01-01", amountMl: 0 },
      { date: "2026-01-02", amountMl: 45 },
    ];
    const intakes = new Map([
      [
        "2026-01-02",
        {
          bowlAmounts: new Map([
            ["b", 10],
            ["x", 5],
          ]),
          individualMl: 30,
          totalMl: 45,
        },
      ],
      // 表示する期間の外の日は、凡例に含めない
      ["2025-12-31", { bowlAmounts: new Map([["a", 9]]), individualMl: 0, totalMl: 9 }],
    ]);

    const result = buildChartData(series, intakes, names, active);

    expect(result.days[0]).toEqual({
      date: "2026-01-01",
      totalMl: 0,
      individualMl: 0,
      slotAmounts: [0, 0, 0, 0],
      bowls: [],
    });
    expect(result.days[1]).toMatchObject({
      totalMl: 45,
      individualMl: 30,
      slotAmounts: [0, 10, 0, 5],
    });
    expect(result.legend.map((segment) => segment.name)).toEqual(["寝室", "その他の水皿"]);
  });
});

describe("segmentRect", () => {
  it("leaves a 1px gap only above another segment", () => {
    expect(segmentRect(10, 20, false)).toEqual({ y: 10, height: 20 });
    expect(segmentRect(10, 20, true)).toEqual({ y: 10, height: 19 });
    expect(segmentRect(10, 2, true)).toEqual({ y: 10, height: 1 });
  });

  it("keeps a small segment visible and draws nothing for an empty one", () => {
    expect(segmentRect(10, 1.5, true)).toEqual({ y: 10, height: 1.5 });
    expect(segmentRect(10, 0.5, true)).toEqual({ y: 9.5, height: 1 });
    expect(segmentRect(10, 0, true)).toBeNull();
  });
});
