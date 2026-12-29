import type { IndividualRecordFormValues } from "@/features/individual-records/lib/individualRecordFormSchema";
import { dateTimeLocalToIso, toDateTimeLocalValue } from "@/shared/lib/dateTime";

/** 修正・削除しようとした記録が、すでに削除されていたときのエラー */
export class IndividualRecordConflictError extends Error {
  constructor() {
    super("individual record was already deleted");
    this.name = "IndividualRecordConflictError";
  }
}

/** 保存する内容を返す。日時を触っていなければ送らず、秒以下を保つ */
export function getIndividualRecordChanges(
  values: IndividualRecordFormValues,
  originalRecordedAt: string,
): { recordedAt?: string; amountMl: number } {
  const unchanged = values.recordedAt === toDateTimeLocalValue(new Date(originalRecordedAt));
  return {
    recordedAt: unchanged ? undefined : dateTimeLocalToIso(values.recordedAt),
    amountMl: values.amountMl,
  };
}
