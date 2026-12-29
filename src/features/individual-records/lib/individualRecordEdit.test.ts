import { describe, expect, it } from "vitest";
import { getIndividualRecordChanges } from "./individualRecordEdit";

describe("getIndividualRecordChanges", () => {
  const original = new Date("2026-01-05T08:00:30").toISOString();

  it("omits an untouched time, so seconds are kept", () => {
    expect(
      getIndividualRecordChanges({ recordedAt: "2026-01-05T08:00", amountMl: 20 }, original),
    ).toStrictEqual({ recordedAt: undefined, amountMl: 20 });
  });

  it("sends a changed time", () => {
    expect(
      getIndividualRecordChanges({ recordedAt: "2026-01-05T09:00", amountMl: 20 }, original),
    ).toEqual({ recordedAt: new Date("2026-01-05T09:00:00").toISOString(), amountMl: 20 });
  });
});
