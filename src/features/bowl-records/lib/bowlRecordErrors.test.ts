import { describe, expect, it } from "vitest";
import {
  BOWL_RECORD_CONFLICT_MESSAGE,
  BOWL_RECORD_SAVE_FAILED_MESSAGE,
  BowlRecordConflictError,
  getBowlRecordSaveErrorMessage,
  isBowlRecordConflictResponse,
} from "@/features/bowl-records/lib/bowlRecordErrors";

describe("isBowlRecordConflictResponse", () => {
  it("treats the completed-cycle error from the exchange RPC as a conflict", () => {
    expect(
      isBowlRecordConflictResponse({ code: "PT409", message: "bowl record is already completed" }),
    ).toBe(true);
  });

  it("treats a violation of the active cycle index as a conflict", () => {
    expect(
      isBowlRecordConflictResponse({
        code: "23505",
        message: 'duplicate key value violates unique constraint "bowl_records_active_cycle_idx"',
      }),
    ).toBe(true);
  });

  it("does not treat a violation of another unique constraint as a conflict", () => {
    expect(
      isBowlRecordConflictResponse({
        code: "23505",
        message: 'duplicate key value violates unique constraint "bowl_records_pkey"',
      }),
    ).toBe(false);
  });

  it("does not treat a unique violation without a message as a conflict", () => {
    expect(isBowlRecordConflictResponse({ code: "23505" })).toBe(false);
  });

  it("does not treat other errors as a conflict", () => {
    expect(isBowlRecordConflictResponse({ code: "42501", message: "permission denied" })).toBe(
      false,
    );
    expect(isBowlRecordConflictResponse({ code: 409 })).toBe(false);
    expect(isBowlRecordConflictResponse(new Error("network"))).toBe(false);
    expect(isBowlRecordConflictResponse(null)).toBe(false);
    expect(isBowlRecordConflictResponse("PT409")).toBe(false);
  });
});

describe("getBowlRecordSaveErrorMessage", () => {
  it("returns the conflict message for a conflict error", () => {
    expect(getBowlRecordSaveErrorMessage(new BowlRecordConflictError())).toBe(
      BOWL_RECORD_CONFLICT_MESSAGE,
    );
  });

  it("returns the generic message for other errors", () => {
    expect(getBowlRecordSaveErrorMessage(new Error("network"))).toBe(
      BOWL_RECORD_SAVE_FAILED_MESSAGE,
    );
    expect(getBowlRecordSaveErrorMessage({ code: "PT409" })).toBe(BOWL_RECORD_SAVE_FAILED_MESSAGE);
  });
});
