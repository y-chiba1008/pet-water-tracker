import { describe, expect, it } from "vitest";
import { findRecordLinks, getPreviousRecordActions } from "./recordActions";

const T1 = "2026-01-05T08:00:00+00:00";
const T2 = "2026-01-05T09:00:00+00:00";
const T3 = "2026-01-05T10:00:00+00:00";
const T4 = "2026-01-05T11:00:00+00:00";

describe("getPreviousRecordActions", () => {
  const active = { start_time: T2, end_time: null };

  it("offers undoing the exchange when the previous record ends at the start", () => {
    expect(getPreviousRecordActions(active, { start_time: T1, end_time: T2 })).toEqual([
      "edit",
      "undo-exchange",
    ]);
  });

  it("offers deleting when the previous record is not linked or does not exist", () => {
    expect(getPreviousRecordActions(active, { start_time: T1, end_time: T1 })).toEqual([
      "edit",
      "delete",
    ]);
    expect(getPreviousRecordActions(active, null)).toEqual(["edit", "delete"]);
  });

  it("offers only editing while the previous record is unknown", () => {
    expect(getPreviousRecordActions(active, undefined)).toEqual(["edit"]);
  });

  it("offers reopening only when a waiting bowl has a completed record", () => {
    expect(getPreviousRecordActions(null, { start_time: T1, end_time: T2 })).toEqual(["reopen"]);
    expect(getPreviousRecordActions(null, null)).toEqual([]);
    expect(getPreviousRecordActions(null, undefined)).toEqual([]);
  });
});

describe("findRecordLinks", () => {
  const target = { start_time: T2, end_time: T3 };

  it("finds the records that end at the start and start at the end, including the active one", () => {
    expect(
      findRecordLinks(target, [
        { start_time: T1, end_time: T2 },
        { start_time: T3, end_time: null },
      ]),
    ).toEqual({ hasPrevious: true, hasNext: true });
  });

  it("does not link records with a gap", () => {
    expect(
      findRecordLinks(target, [
        { start_time: T1, end_time: T1 },
        { start_time: T4, end_time: null },
      ]),
    ).toEqual({ hasPrevious: false, hasNext: false });
  });

  it("does not link an active target to another record by its null end", () => {
    expect(
      findRecordLinks({ start_time: T2, end_time: null }, [{ start_time: T1, end_time: T2 }]),
    ).toEqual({ hasPrevious: true, hasNext: false });
  });

  it("ignores other zero-length records when the target is zero-length", () => {
    const zero = { start_time: T2, end_time: T2 };

    expect(findRecordLinks(zero, [{ start_time: T2, end_time: T2 }])).toEqual({
      hasPrevious: false,
      hasNext: false,
    });
    expect(
      findRecordLinks(zero, [
        { start_time: T1, end_time: T2 },
        { start_time: T2, end_time: T3 },
      ]),
    ).toEqual({ hasPrevious: true, hasNext: true });
  });

  it("links a zero-length neighbor to a longer target", () => {
    expect(findRecordLinks(target, [{ start_time: T2, end_time: T2 }])).toEqual({
      hasPrevious: true,
      hasNext: false,
    });
  });
});
