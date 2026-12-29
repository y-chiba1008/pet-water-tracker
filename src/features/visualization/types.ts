import type { Tables } from "@/shared/types/database";

export type BowlRecordRow = Tables<"bowl_records">;
export type IndividualRecordRow = Tables<"individual_records">;

/** 集計と記録一覧に使う水皿記録（水皿名を結合） */
export type SummaryBowlRecord = BowlRecordRow & { bowls: { name: string } | null };

/** 集計と記録一覧に使う個別記録（記録者の表示名を結合） */
export type SummaryIndividualRecord = IndividualRecordRow & {
  users: { display_name: string | null } | null;
};

export type HomeViewMode = "calendar" | "chart";
