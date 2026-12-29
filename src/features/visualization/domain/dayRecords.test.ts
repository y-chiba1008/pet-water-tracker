import { describe, expect, it } from "vitest";
import {
  buildDayRecords,
  type BowlRecordForDayList,
  type IndividualRecordForDayList,
} from "@/features/visualization/domain/dayRecords";

const local = (value: string) => new Date(value).toISOString();

function bowl(
  id: string,
  bowlName: string,
  start: string,
  end: string,
  startMl: number,
  endMl: number,
  bowlId = bowlName,
): BowlRecordForDayList {
  return {
    id,
    bowl_id: bowlId,
    bowl_name: bowlName,
    start_time: local(start),
    end_time: local(end),
    start_amount_ml: startMl,
    end_amount_ml: endMl,
  };
}

function individual(
  id: string,
  recordedAt: string,
  amountMl: number,
  userName: string | null = "たろう",
): IndividualRecordForDayList {
  return { id, recorded_at: local(recordedAt), amount_ml: amountMl, user_name: userName };
}

describe("buildDayRecords", () => {
  it("returns empty lists and 0ml when there is no record on the day", () => {
    const result = buildDayRecords(
      [bowl("a", "リビング", "2026-01-01T08:00", "2026-01-01T10:00", 100, 50)],
      [individual("i", "2026-01-03T00:00", 10)],
      "2026-01-02",
      [],
    );

    expect(result).toEqual({
      totalMl: 0,
      breakdown: { bowls: [], segments: [] },
      individualMl: 0,
      bowlItems: [],
      individualItems: [],
    });
  });

  it("shows the apportioned amount of a cycle across days with the whole amount", () => {
    const records = [bowl("a", "リビング", "2026-01-01T20:00", "2026-01-02T21:00", 200, 150)];

    const first = buildDayRecords(records, [], "2026-01-01", []);
    const second = buildDayRecords(records, [], "2026-01-02", []);

    expect(first.totalMl).toBe(8);
    expect(first.bowlItems[0]).toMatchObject({
      bowlName: "リビング",
      startAmountMl: 200,
      endAmountMl: 150,
      cycleAmountMl: 50,
      dayAmountMl: 8,
    });
    expect(second.totalMl).toBe(42);
    expect(second.bowlItems[0]).toMatchObject({ cycleAmountMl: 50, dayAmountMl: 42 });
  });

  it("treats a cycle whose end amount exceeds the start amount as 0ml", () => {
    const result = buildDayRecords(
      [bowl("a", "寝室", "2026-01-01T08:00", "2026-01-01T09:00", 100, 120)],
      [],
      "2026-01-01",
      [],
    );

    expect(result.bowlItems[0]).toMatchObject({ cycleAmountMl: 0, dayAmountMl: 0 });
  });

  it("keeps a 0ml cycle and excludes a cycle ending exactly at midnight", () => {
    const result = buildDayRecords(
      [
        bowl("ended", "寝室", "2026-01-01T20:00", "2026-01-02T00:00", 100, 50),
        bowl("zero", "寝室", "2026-01-02T08:00", "2026-01-02T09:00", 100, 100),
      ],
      [],
      "2026-01-02",
      [],
    );

    expect(result.bowlItems.map((item) => [item.id, item.dayAmountMl])).toEqual([["zero", 0]]);
  });

  it("orders bowl records by bowl name and start time, then individual records by time", () => {
    const result = buildDayRecords(
      [
        bowl("b2", "b", "2026-01-01T12:00", "2026-01-01T13:00", 100, 90),
        bowl("a-second", "a", "2026-01-01T09:00", "2026-01-01T10:00", 100, 80, "bowl-2"),
        bowl("a-late", "a", "2026-01-01T14:00", "2026-01-01T15:00", 100, 70, "bowl-1"),
        bowl("a-early", "a", "2026-01-01T07:00", "2026-01-01T08:00", 100, 60, "bowl-1"),
      ],
      [individual("late", "2026-01-01T23:59", 5), individual("early", "2026-01-01T00:00", 7)],
      "2026-01-01",
      [],
    );

    expect(result.bowlItems.map((item) => item.id)).toEqual([
      "a-early",
      "a-late",
      "a-second",
      "b2",
    ]);
    expect(result.individualItems.map((item) => item.id)).toEqual(["early", "late"]);
    expect(result.totalMl).toBe(112);
  });

  it("uses a fallback name when the user has no display name", () => {
    const result = buildDayRecords(
      [],
      [
        individual("null", "2026-01-01T08:00", 10, null),
        individual("empty", "2026-01-01T09:00", 10, ""),
        individual("named", "2026-01-01T10:00", 10, "はなこ"),
      ],
      "2026-01-01",
      [],
    );

    expect(result.individualItems.map((item) => item.userName)).toEqual([
      "名前未設定",
      "名前未設定",
      "はなこ",
    ]);
  });

  it("builds the breakdown of the day and gives each bowl row its slot", () => {
    const result = buildDayRecords(
      [
        bowl("r1", "リビング", "2026-01-01T08:00", "2026-01-01T09:00", 100, 80),
        bowl("r2", "寝室", "2026-01-01T08:00", "2026-01-01T09:00", 100, 90),
        bowl("r3", "リビング", "2026-01-01T10:00", "2026-01-01T11:00", 100, 95),
        // 選択していない日の記録は、内訳に含めない
        bowl("r4", "廊下", "2026-01-02T10:00", "2026-01-02T11:00", 100, 50),
      ],
      [individual("i", "2026-01-01T12:00", 30)],
      "2026-01-01",
      ["寝室", "廊下"],
    );

    expect(result.individualMl).toBe(30);
    expect(result.totalMl).toBe(65);
    expect(result.breakdown.segments).toEqual([
      { slot: 0, name: "寝室", amountMl: 10 },
      { slot: 3, name: "その他の水皿", amountMl: 25 },
    ]);
    expect(result.bowlItems.map((item) => [item.id, item.bowlSlot])).toEqual([
      ["r1", 3],
      ["r3", 3],
      ["r2", 0],
    ]);
  });
});
