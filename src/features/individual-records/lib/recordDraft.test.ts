import { describe, expect, it } from "vitest";
import { readRecordDraft } from "@/features/individual-records/lib/recordDraft";

describe("readRecordDraft", () => {
  it("日時と量を読む", () => {
    expect(
      readRecordDraft({ draft: { recordedAt: "2026-09-22T10:00", amountMl: 15 } }),
    ).toStrictEqual({ recordedAt: "2026-09-22T10:00", amountMl: 15 });
  });

  it("量が未入力なら、日時だけを読む", () => {
    expect(readRecordDraft({ draft: { recordedAt: "2026-09-22T10:00" } })).toStrictEqual({
      recordedAt: "2026-09-22T10:00",
      amountMl: undefined,
    });
  });

  it.each([
    null,
    undefined,
    "draft",
    {},
    { draft: null },
    { draft: "x" },
    { draft: { amountMl: 15 } },
  ])("%j は読まない", (state) => {
    expect(readRecordDraft(state)).toBeUndefined();
  });
});
