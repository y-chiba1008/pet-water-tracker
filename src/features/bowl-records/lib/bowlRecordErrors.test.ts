import { describe, expect, it } from "vitest";
import {
  BOWL_RECORD_CONFLICT_MESSAGE,
  BOWL_RECORD_SAVE_FAILED_MESSAGE,
  BowlRecordConflictError,
  getBowlRecordSaveErrorMessage,
  isBowlRecordConflictResponse,
  getBowlRecordEditErrorMessage,
  toBowlRecordEditError,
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

describe("toBowlRecordEditError / getBowlRecordEditErrorMessage", () => {
  const message = (error: unknown) =>
    getBowlRecordEditErrorMessage(toBowlRecordEditError(error), "失敗の文言");

  it("maps PT409 to the edit conflict message", () => {
    expect(message({ code: "PT409" })).toBe(
      "ほかの人が先に記録を変更しました。最新の状態を確認してから、もう一度お試しください。",
    );
  });

  it("maps PT422 to the overlap message", () => {
    expect(message({ code: "PT422" })).toBe("前後の記録と重ならない日時を入力してください。");
  });

  it("uses the fallback for other failures", () => {
    expect(message({ code: "PT400" })).toBe("失敗の文言");
    expect(message(new Error("network"))).toBe("失敗の文言");
    expect(message(null)).toBe("失敗の文言");
  });
});
