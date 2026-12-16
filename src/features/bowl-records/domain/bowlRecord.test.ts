import { describe, expect, it } from "vitest";
import {
  calcWaterAmount,
  checkRecordedAtConsistency,
  isAbnormal,
  recordedAtIssueMessage,
} from "@/features/bowl-records/domain/bowlRecord";

describe("calcWaterAmount", () => {
  it("returns start minus end", () => {
    expect(calcWaterAmount(240, 100)).toBe(140);
  });

  it("returns a negative value when end exceeds start", () => {
    expect(calcWaterAmount(200, 250)).toBe(-50);
  });

  it("returns the full start amount when end is 0", () => {
    expect(calcWaterAmount(200, 0)).toBe(200);
  });
});

describe("isAbnormal", () => {
  it("is false when end is less than or equal to start", () => {
    expect(isAbnormal(240, 100)).toBe(false);
    expect(isAbnormal(240, 240)).toBe(false);
  });

  it("is true when end exceeds start", () => {
    expect(isAbnormal(200, 250)).toBe(true);
  });
});

describe("checkRecordedAtConsistency", () => {
  const now = new Date("2026-09-21T12:00:00");

  it("accepts a time between previous and now", () => {
    expect(
      checkRecordedAtConsistency("2026-09-21T10:00", {
        previousAt: "2026-09-21T08:00:00",
        now,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects a time before previous", () => {
    expect(
      checkRecordedAtConsistency("2026-09-21T07:00", {
        previousAt: "2026-09-21T08:00:00",
        now,
      }),
    ).toEqual({ ok: false, reason: "before_previous" });
  });

  it("rejects a future time", () => {
    expect(
      checkRecordedAtConsistency("2026-09-21T13:00", {
        previousAt: "2026-09-21T08:00:00",
        now,
      }),
    ).toEqual({ ok: false, reason: "future" });
  });

  it("accepts equal previous and now boundaries", () => {
    expect(
      checkRecordedAtConsistency("2026-09-21T08:00", {
        previousAt: "2026-09-21T08:00:30",
        now: new Date("2026-09-21T08:00:45"),
      }),
    ).toEqual({ ok: true });
  });

  it("rejects an invalid datetime as invalid", () => {
    expect(checkRecordedAtConsistency("not-a-date", { now })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("rejects an empty datetime as invalid", () => {
    expect(checkRecordedAtConsistency("", { now })).toEqual({ ok: false, reason: "invalid" });
  });

  it("ignores empty or invalid previousAt", () => {
    expect(
      checkRecordedAtConsistency("2026-09-21T10:00", {
        previousAt: "",
        now,
      }),
    ).toEqual({ ok: true });

    expect(
      checkRecordedAtConsistency("2026-09-21T10:00", {
        previousAt: "not-a-date",
        now,
      }),
    ).toEqual({ ok: true });
  });

  it("accepts Date instances for recordedAt and previousAt", () => {
    expect(
      checkRecordedAtConsistency(new Date("2026-09-21T10:00:00"), {
        previousAt: new Date("2026-09-21T08:00:00"),
        now,
      }),
    ).toEqual({ ok: true });
  });
});

describe("recordedAtIssueMessage", () => {
  it("returns messages for each issue reason", () => {
    expect(recordedAtIssueMessage("before_previous")).toBe(
      "前回の記録時刻以降の日時を入力してください。",
    );
    expect(recordedAtIssueMessage("future")).toBe("現在時刻以前の日時を入力してください。");
    expect(recordedAtIssueMessage("invalid")).toBe("正しい日時を入力してください。");
  });
});
