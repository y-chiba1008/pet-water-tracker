import type { Tables } from "@/shared/types/database";

export type BowlRecord = Tables<"bowl_records">;

export type BowlFormState =
  | { mode: "no-active-cycle" }
  | { mode: "active-cycle"; current: BowlRecord };

export type InsertStartRecordInput = {
  bowlId: string;
  startTime: string;
  startAmountMl: number;
};

export type UpdateEndRecordInput = {
  id: string;
  expectedUpdatedAt: string;
  endTime: string;
  endAmountMl: number;
};

export type CompleteCycleAndStartNextInput = {
  activeRecordId: string;
  expectedUpdatedAt: string;
  endTime: string;
  endAmountMl: number;
  startTime: string;
  startAmountMl: number;
};

/** 修正・削除・取り消しの対象。updated_at で、ほかの人の変更を検出する */
export type BowlRecordVersion = {
  id: string;
  expectedUpdatedAt: string;
};

/** 省略した項目は変更しない */
export type UpdateBowlRecordInput = BowlRecordVersion & {
  startTime?: string;
  startAmountMl?: number;
  endTime?: string;
  endAmountMl?: number;
};

/** 修正ダイアログを開くときに取得する内容 */
export type BowlRecordEditTarget = {
  record: BowlRecord;
  bowlName: string;
  recorderName: string | null;
  hasPrevious: boolean;
  hasNext: boolean;
};
