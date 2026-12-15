import { describe, expect, it } from "vitest";
import {
  createActiveCycleFormSchema,
  createNoActiveCycleFormSchema,
} from "@/features/bowl-records/lib/bowlRecordFormSchema";

const now = new Date("2026-09-21T12:00:00");

describe("createNoActiveCycleFormSchema", () => {
  it("accepts start amount and datetime within range", () => {
    const schema = createNoActiveCycleFormSchema({
      previousAt: "2026-09-21T08:00:00",
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      startAmountMl: 250,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing start amount", () => {
    const schema = createNoActiveCycleFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      startAmountMl: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("rejects datetime before previous recorded time", () => {
    const schema = createNoActiveCycleFormSchema({
      previousAt: "2026-09-21T11:00:00",
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      startAmountMl: 250,
    });
    expect(result.success).toBe(false);
  });

  it("rejects future datetime", () => {
    const schema = createNoActiveCycleFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T13:00",
      startAmountMl: 250,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("現在時刻以前の日時を入力してください。");
  });

  it("rejects empty datetime and out-of-range amounts", () => {
    const schema = createNoActiveCycleFormSchema({ now });

    const emptyAt = schema.safeParse({
      recordedAt: "",
      startAmountMl: 250,
    });
    expect(emptyAt.success).toBe(false);

    const invalidAt = schema.safeParse({
      recordedAt: "not-a-date",
      startAmountMl: 250,
    });
    expect(invalidAt.success).toBe(false);

    const tooLarge = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      startAmountMl: 5001,
    });
    expect(tooLarge.success).toBe(false);

    const negative = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      startAmountMl: -1,
    });
    expect(negative.success).toBe(false);
  });
});

describe("createNoActiveCycleFormSchema (messages and paths)", () => {
  const schema = createNoActiveCycleFormSchema({ now });

  it.each([
    ["undefined", undefined, "新しい容量を入力してください。"],
    ["a decimal", 1.5, "整数で入力してください。"],
    ["negative", -1, "0ml以上で入力してください。"],
    ["over the limit", 5001, "5000ml以下で入力してください。"],
  ])("reports the start amount message for %s", (_label, startAmountMl, message) => {
    const result = schema.safeParse({ recordedAt: "2026-09-21T10:00", startAmountMl });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });

  it("accepts the amount limits of 0 and 5000", () => {
    expect(schema.safeParse({ recordedAt: "2026-09-21T10:00", startAmountMl: 0 }).success).toBe(
      true,
    );
    expect(schema.safeParse({ recordedAt: "2026-09-21T10:00", startAmountMl: 5000 }).success).toBe(
      true,
    );
  });

  it("reports the message for an empty datetime", () => {
    const result = schema.safeParse({ recordedAt: "", startAmountMl: 250 });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "日時を入力してください。",
    );
  });

  it("reports the message for an invalid datetime", () => {
    const result = schema.safeParse({ recordedAt: "not-a-date", startAmountMl: 250 });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "正しい日時を入力してください。",
    );
  });

  it("attaches the datetime issue to recordedAt as a custom issue", () => {
    const result = schema.safeParse({ recordedAt: "2026-09-21T13:00", startAmountMl: 250 });
    expect(result.error?.issues).toMatchObject([
      { code: "custom", path: ["recordedAt"], message: "現在時刻以前の日時を入力してください。" },
    ]);
  });
});

describe("createActiveCycleFormSchema (messages and paths)", () => {
  const schema = createActiveCycleFormSchema({
    previousAt: "2026-09-21T08:00:00",
    startAmountMl: 240,
    now,
  });

  it.each([
    ["undefined", undefined, "残った容量を入力してください。"],
    ["a decimal", 1.5, "整数で入力してください。"],
    ["negative", -1, "0ml以上で入力してください。"],
    ["over the limit", 5001, "5000ml以下で入力してください。"],
  ])("reports the end amount message for %s", (_label, endAmountMl, message) => {
    // 開始容量を上限にして、異常値判定を最小限にする（5001 のときだけ重なるため toContain で確かめる）
    const maxStartSchema = createActiveCycleFormSchema({ startAmountMl: 5000, now });
    const result = maxStartSchema.safeParse({ recordedAt: "2026-09-21T10:00", endAmountMl });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(message);
  });

  it("reports the start amount message when the optional new amount is invalid", () => {
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: 80,
      startAmountMl: 5001,
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "5000ml以下で入力してください。",
    ]);
  });

  it("attaches the datetime issue to recordedAt as a custom issue", () => {
    const result = schema.safeParse({ recordedAt: "2026-09-21T07:00", endAmountMl: 80 });
    expect(result.error?.issues).toMatchObject([
      {
        code: "custom",
        path: ["recordedAt"],
        message: "前回の記録時刻以降の日時を入力してください。",
      },
    ]);
  });

  it("attaches the abnormal amount issue to endAmountMl as a custom issue", () => {
    const result = schema.safeParse({ recordedAt: "2026-09-21T10:00", endAmountMl: 241 });
    expect(result.error?.issues).toMatchObject([
      { code: "custom", path: ["endAmountMl"], message: "終了容量は開始容量以下にしてください。" },
    ]);
  });

  it("accepts an end amount equal to the start amount", () => {
    expect(schema.safeParse({ recordedAt: "2026-09-21T10:00", endAmountMl: 240 }).success).toBe(
      true,
    );
  });
});

describe("createActiveCycleFormSchema", () => {
  const previousAt = "2026-09-21T08:00:00";

  it("accepts end-only submission", () => {
    const schema = createActiveCycleFormSchema({
      previousAt,
      startAmountMl: 240,
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: 80,
    });
    expect(result.success).toBe(true);
    expect(result.data?.startAmountMl).toBeUndefined();
  });

  it("accepts end and start submission", () => {
    const schema = createActiveCycleFormSchema({
      previousAt,
      startAmountMl: 240,
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: 80,
      startAmountMl: 250,
    });
    expect(result.success).toBe(true);
    expect(result.data?.startAmountMl).toBe(250);
  });

  it("rejects missing end amount", () => {
    const schema = createActiveCycleFormSchema({
      previousAt,
      startAmountMl: 240,
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: undefined,
      startAmountMl: 250,
    });
    expect(result.success).toBe(false);
  });

  it("rejects abnormal end amount greater than start", () => {
    const schema = createActiveCycleFormSchema({
      previousAt,
      startAmountMl: 200,
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: 250,
    });
    expect(result.success).toBe(false);
    expect(
      result.error?.issues.some(
        (issue) => issue.message === "終了容量は開始容量以下にしてください。",
      ),
    ).toBe(true);
  });

  it("rejects datetime before previous start time", () => {
    const schema = createActiveCycleFormSchema({
      previousAt: "2026-09-21T11:00:00",
      startAmountMl: 240,
      now,
    });
    const result = schema.safeParse({
      recordedAt: "2026-09-21T10:00",
      endAmountMl: 80,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("前回の記録時刻以降の日時を入力してください。");
  });
});
