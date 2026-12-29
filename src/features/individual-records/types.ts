import type { Tables } from "@/shared/types/database";

export type IndividualRecord = Tables<"individual_records">;

export type InsertIndividualRecordInput = {
  recordedAt: string;
  amountMl: number;
};

/** recordedAt を省略すると、日時は変更しない */
export type UpdateIndividualRecordInput = {
  id: string;
  recordedAt?: string;
  amountMl: number;
};
