import { describe, expect, it } from "vitest";
import {
  createBowlRecordEditSchema,
  getBowlRecordChanges,
  getTimeOrderError,
  toBowlRecordEditValues,
} from "./bowlRecordEdit";
import type { BowlRecord } from "../types";

// 入力欄の値はローカル時刻のため、記録の時刻もローカル時刻から作る
const local = (value: string) => new Date(value).toISOString();

function record(overrides: Partial<BowlRecord> = {}): BowlRecord {
  return {
    id: "r1",
    bowl_id: "b1",
    start_time: local("2026-01-05T08:00:30"),
    start_amount_ml: 200,
    start_recorded_by: "u1",
    end_time: local("2026-01-05T10:00:00"),
    end_amount_ml: 150,
    end_recorded_by: "u1",
    created_at: local("2026-01-05T08:00:30"),
    updated_at: local("2026-01-05T10:00:00"),
    ...overrides,
  };
}

const active = record({ end_time: null, end_amount_ml: null, end_recorded_by: null });

const completedValues = {
  startTime: "2026-01-05T08:00",
  startAmountMl: 200,
  endTime: "2026-01-05T10:00",
  endAmountMl: 150,
};

describe("toBowlRecordEditValues", () => {
  it("converts a completed record", () => {
    expect(toBowlRecordEditValues(record())).toEqual(completedValues);
  });

  it("omits the end fields for an active record", () => {
    expect(toBowlRecordEditValues(active)).toStrictEqual({
      startTime: "2026-01-05T08:00",
      startAmountMl: 200,
    });
  });
});

describe("createBowlRecordEditSchema", () => {
  const now = new Date("2026-01-05T12:00:00");

  function messages(values: object, hasEnd = true) {
    const original = { startTime: "2026-01-05T08:00", endTime: "2026-01-05T10:00" };
    const result = createBowlRecordEditSchema({ hasEnd, original, now }).safeParse(values);
    return result.success
      ? []
      : result.error.issues.map((issue) => [issue.path.join("."), issue.message]);
  }

  it("accepts the range boundaries and the current time", () => {
    expect(
      messages({
        ...completedValues,
        startAmountMl: 5000,
        endAmountMl: 5000,
        endTime: "2026-01-05T12:00",
      }),
    ).toEqual([]);
    expect(messages({ ...completedValues, startAmountMl: 0, endAmountMl: 0 })).toEqual([]);
  });

  it("rejects an end amount larger than the start amount", () => {
    expect(messages({ ...completedValues, endAmountMl: 201 })).toEqual([
      ["endAmountMl", "終了容量は開始容量以下にしてください。"],
    ]);
  });

  it("rejects a future end time", () => {
    expect(messages({ ...completedValues, endTime: "2026-01-05T12:01" })).toEqual([
      ["endTime", "現在時刻以前の日時を入力してください。"],
    ]);
  });

  it("rejects a future start time of an active record", () => {
    expect(messages({ startTime: "2026-01-05T12:01", startAmountMl: 200 }, false)).toEqual([
      ["startTime", "現在時刻以前の日時を入力してください。"],
    ]);
  });

  it("does not check untouched times against the current time", () => {
    const original = { startTime: "2026-01-05T12:05", endTime: "2026-01-05T12:06" };
    const values = { ...completedValues, ...original };

    expect(
      createBowlRecordEditSchema({ hasEnd: true, original, now }).safeParse(values).success,
    ).toBe(true);
    expect(
      createBowlRecordEditSchema({ hasEnd: false, original, now }).safeParse(values).success,
    ).toBe(true);
  });

  it("rejects empty fields", () => {
    expect(
      messages({ startTime: "", startAmountMl: null, endTime: "", endAmountMl: null }),
    ).toEqual([
      ["startTime", "日時を入力してください。"],
      ["startTime", "正しい日時を入力してください。"],
      ["startAmountMl", "開始容量を入力してください。"],
      ["endTime", "日時を入力してください。"],
      ["endTime", "正しい日時を入力してください。"],
      ["endAmountMl", "残った容量を入力してください。"],
    ]);
  });

  it("rejects amounts out of range or not integers", () => {
    expect(messages({ startTime: "2026-01-05T08:00", startAmountMl: 5001 }, false)).toEqual([
      ["startAmountMl", "5000ml以下で入力してください。"],
    ]);
    expect(messages({ startTime: "2026-01-05T08:00", startAmountMl: -1 }, false)).toEqual([
      ["startAmountMl", "0ml以上で入力してください。"],
    ]);
    expect(messages({ startTime: "2026-01-05T08:00", startAmountMl: 1.5 }, false)).toEqual([
      ["startAmountMl", "整数で入力してください。"],
    ]);
  });
});

describe("getBowlRecordChanges", () => {
  it("sends nothing for untouched values, so seconds are kept", () => {
    expect(getBowlRecordChanges(completedValues, record())).toEqual({});
  });

  it("sends only the changed values", () => {
    expect(
      getBowlRecordChanges(
        { ...completedValues, endTime: "2026-01-05T11:00", endAmountMl: 100 },
        record(),
      ),
    ).toEqual({ endTime: local("2026-01-05T11:00:00"), endAmountMl: 100 });
    expect(
      getBowlRecordChanges({ startTime: "2026-01-05T07:00", startAmountMl: 300 }, active),
    ).toEqual({ startTime: local("2026-01-05T07:00:00"), startAmountMl: 300 });
  });
});

describe("getTimeOrderError", () => {
  const message = "開始日時が終了日時より後にならないように入力してください。";

  it("rejects a start after the end and allows the same time", () => {
    expect(
      getTimeOrderError({ startTime: "2026-01-05T10:01", endTime: "2026-01-05T10:00" }, record()),
    ).toBe(message);
    expect(
      getTimeOrderError({ startTime: "2026-01-05T10:00", endTime: "2026-01-05T10:00" }, record()),
    ).toBeNull();
  });

  it("compares an untouched start with its seconds", () => {
    expect(
      getTimeOrderError({ startTime: "2026-01-05T08:00", endTime: "2026-01-05T08:00" }, record()),
    ).toBe(message);
  });

  it("ignores active records and empty inputs", () => {
    expect(getTimeOrderError({ startTime: "2026-01-05T08:00" }, active)).toBeNull();
    expect(getTimeOrderError({ startTime: "", endTime: "2026-01-05T10:00" }, record())).toBeNull();
    expect(getTimeOrderError({ startTime: "2026-01-05T08:00", endTime: "" }, record())).toBeNull();
  });
});
