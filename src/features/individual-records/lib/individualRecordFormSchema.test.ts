import { describe, expect, it } from "vitest";
import { createIndividualRecordFormSchema } from "@/features/individual-records/lib/individualRecordFormSchema";

const now = new Date("2026-09-22T12:00:00");

describe("createIndividualRecordFormSchema", () => {
  it("accepts amount and datetime within range", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T10:00",
      amountMl: 15,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing amount", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T10:00",
      amountMl: undefined,
    });
    expect(result.success).toBe(false);
  });

  it("rejects zero amount", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T10:00",
      amountMl: 0,
    });
    expect(result.success).toBe(false);
  });

  it("rejects amount over 500", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T10:00",
      amountMl: 501,
    });
    expect(result.success).toBe(false);
  });

  it("rejects future datetime", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T13:00",
      amountMl: 15,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("現在時刻以前の日時を入力してください。");
  });

  it("reports future datetime even when amount is not entered yet", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({
      recordedAt: "2026-09-22T13:00",
      amountMl: undefined,
    });
    expect(result.success).toBe(false);
    const recordedAtIssues = result.error?.issues.filter((issue) => issue.path[0] === "recordedAt");
    expect(recordedAtIssues?.map((issue) => issue.message)).toEqual([
      "現在時刻以前の日時を入力してください。",
    ]);
  });

  it("accepts datetime in the same minute as now", () => {
    const schema = createIndividualRecordFormSchema({
      now: new Date("2026-09-22T12:00:45"),
    });
    expect(schema.safeParse({ recordedAt: "2026-09-22T12:00", amountMl: 15 }).success).toBe(true);
  });

  it("reports only the format error for invalid datetime", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({ recordedAt: "not-a-date", amountMl: 15 });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "正しい日時を入力してください。",
    ]);
  });

  it.each([
    ["undefined", undefined, "飲水量を入力してください。"],
    ["a decimal", 1.5, "整数で入力してください。"],
    ["zero", 0, "1ml以上で入力してください。"],
    ["over the limit", 501, "500ml以下で入力してください。"],
  ])("reports the amount message for %s", (_label, amountMl, message) => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({ recordedAt: "2026-09-22T10:00", amountMl });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([message]);
  });

  it("accepts the amount limits of 1 and 500", () => {
    const schema = createIndividualRecordFormSchema({ now });
    expect(schema.safeParse({ recordedAt: "2026-09-22T10:00", amountMl: 1 }).success).toBe(true);
    expect(schema.safeParse({ recordedAt: "2026-09-22T10:00", amountMl: 500 }).success).toBe(true);
  });

  it("reports the message for an empty datetime", () => {
    const schema = createIndividualRecordFormSchema({ now });
    const result = schema.safeParse({ recordedAt: "", amountMl: 15 });
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "日時を入力してください。",
    );
  });

  it("rejects empty or invalid datetime", () => {
    const schema = createIndividualRecordFormSchema({ now });

    expect(
      schema.safeParse({
        recordedAt: "",
        amountMl: 15,
      }).success,
    ).toBe(false);

    expect(
      schema.safeParse({
        recordedAt: "not-a-date",
        amountMl: 15,
      }).success,
    ).toBe(false);
  });
});

describe("createIndividualRecordFormSchema の修正", () => {
  const schema = createIndividualRecordFormSchema({
    now: new Date("2026-01-05T12:00:00"),
    originalRecordedAt: "2026-01-05T12:05",
  });

  it("accepts an untouched future time", () => {
    expect(schema.safeParse({ recordedAt: "2026-01-05T12:05", amountMl: 10 }).success).toBe(true);
  });

  it("rejects a changed future time", () => {
    expect(schema.safeParse({ recordedAt: "2026-01-05T12:06", amountMl: 10 }).success).toBe(false);
  });
});
