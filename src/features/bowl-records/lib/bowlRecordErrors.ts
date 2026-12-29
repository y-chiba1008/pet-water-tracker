import { RECORD_EDIT_CONFLICT_MESSAGE } from "@/shared/lib/recordMessages";

/** 他の人が先に記録していて、画面の状態が古いまま保存しようとしたときのエラー */
export class BowlRecordConflictError extends Error {
  constructor() {
    super("bowl record was already updated by another request");
    this.name = "BowlRecordConflictError";
  }
}

/** 修正で、同じ水皿のほかの記録と期間が重なるときのエラー */
export class BowlRecordOverlapError extends Error {
  constructor() {
    super("bowl record periods overlap");
    this.name = "BowlRecordOverlapError";
  }
}

const OVERLAP_ERROR_CODE = "PT422";

/** 交換の RPC が、終了済みの記録を終了しようとしたときに返す SQLSTATE */
const COMPLETED_CYCLE_ERROR_CODE = "PT409";
const UNIQUE_VIOLATION_ERROR_CODE = "23505";
/** 同じ水皿の進行中サイクルを1件に限る部分ユニークインデックス */
const ACTIVE_CYCLE_INDEX_NAME = "bowl_records_active_cycle_idx";

export const BOWL_RECORD_OVERLAP_MESSAGE = "前後の記録と重ならない日時を入力してください。";
export const BOWL_RECORD_CONFLICT_MESSAGE =
  "ほかの人が先に記録しました。最新の状態を確認してから、もう一度記録してください。";
export const BOWL_RECORD_SAVE_FAILED_MESSAGE = "保存に失敗しました。もう一度お試しください。";

function readStringProperty(value: object, key: string): string | undefined {
  const property: unknown = Reflect.get(value, key);
  return typeof property === "string" ? property : undefined;
}

/**
 * Supabase（PostgREST）のエラーが、他の人の記録との競合によるものかを判定する。
 * - 交換の RPC で、終了しようとした記録がすでに終了済みだった
 * - 開始しようとした水皿に、すでに進行中の記録があった（部分ユニークインデックス違反）
 */
export function isBowlRecordConflictResponse(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  const code = readStringProperty(error, "code");
  if (code === COMPLETED_CYCLE_ERROR_CODE) {
    return true;
  }

  const message = readStringProperty(error, "message") ?? "";
  return code === UNIQUE_VIOLATION_ERROR_CODE && message.includes(ACTIVE_CYCLE_INDEX_NAME);
}

/** 保存に失敗したときに、ユーザーへ表示する文言を返す */
export function getBowlRecordSaveErrorMessage(error: unknown): string {
  return error instanceof BowlRecordConflictError
    ? BOWL_RECORD_CONFLICT_MESSAGE
    : BOWL_RECORD_SAVE_FAILED_MESSAGE;
}

/** 修正・削除・取り消しの DB 関数のエラーを、画面で区別するエラーに変える */
export function toBowlRecordEditError<T>(error: T): T | Error {
  if (typeof error === "object" && error !== null) {
    const code = readStringProperty(error, "code");
    if (code === COMPLETED_CYCLE_ERROR_CODE) {
      return new BowlRecordConflictError();
    }
    if (code === OVERLAP_ERROR_CODE) {
      return new BowlRecordOverlapError();
    }
  }
  return error;
}

/** 修正・削除・取り消しに失敗したときに表示する文言を返す。fallback は、そのほかの失敗の文言 */
export function getBowlRecordEditErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof BowlRecordConflictError) {
    return RECORD_EDIT_CONFLICT_MESSAGE;
  }
  return error instanceof BowlRecordOverlapError ? BOWL_RECORD_OVERLAP_MESSAGE : fallback;
}
