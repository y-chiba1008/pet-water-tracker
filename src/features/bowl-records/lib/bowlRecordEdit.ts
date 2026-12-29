import { z } from "zod";
import type { BowlRecord } from "@/features/bowl-records/types";
import { dateTimeLocalToIso, toDateTimeLocalValue, truncateToMinute } from "@/shared/lib/dateTime";

export type BowlRecordEditValues = {
  startTime: string;
  startAmountMl: number;
  /** 設置中の記録には、終了の項目が無い */
  endTime?: string;
  endAmountMl?: number;
};

export const TIME_ORDER_MESSAGE = "開始日時が終了日時より後にならないように入力してください。";

function capacityField(label: string) {
  return z
    .number({ error: `${label}を入力してください。` })
    .int("整数で入力してください。")
    .min(0, "0ml以上で入力してください。")
    .max(5000, "5000ml以下で入力してください。");
}

/** 編集前の値を、フォームの初期値にする */
export function toBowlRecordEditValues(record: BowlRecord): BowlRecordEditValues {
  return {
    startTime: toDateTimeLocalValue(new Date(record.start_time)),
    startAmountMl: record.start_amount_ml,
    ...(record.end_time === null || record.end_amount_ml === null
      ? {}
      : {
          endTime: toDateTimeLocalValue(new Date(record.end_time)),
          endAmountMl: record.end_amount_ml,
        }),
  };
}

/** original は編集前の値。未来の日時の検査は、DB 関数と同じく、変更した日時だけに行う */
export function createBowlRecordEditSchema(options: {
  hasEnd: boolean;
  original: Pick<BowlRecordEditValues, "startTime" | "endTime">;
  now?: Date;
}) {
  const timeField = z
    .string()
    .min(1, "日時を入力してください。")
    .refine((value) => !Number.isNaN(Date.parse(value)), "正しい日時を入力してください。");
  const notFuture = (original: string | undefined) => (value: string) => {
    if (value === original) return true;
    const time = truncateToMinute(new Date(value)).getTime();
    return Number.isNaN(time) || time <= truncateToMinute(options.now ?? new Date()).getTime();
  };
  const futureMessage = "現在時刻以前の日時を入力してください。";

  if (!options.hasEnd) {
    return z.object({
      startTime: timeField.refine(notFuture(options.original.startTime), futureMessage),
      startAmountMl: capacityField("開始容量"),
    });
  }

  // 開始が現在より後の場合は、終了との前後関係か、終了の未来の日時として表示する
  return z
    .object({
      startTime: timeField,
      startAmountMl: capacityField("開始容量"),
      endTime: timeField.refine(notFuture(options.original.endTime), futureMessage),
      endAmountMl: capacityField("残った容量"),
    })
    .superRefine((values, ctx) => {
      if (values.endAmountMl > values.startAmountMl) {
        ctx.addIssue({
          code: "custom",
          path: ["endAmountMl"],
          message: "終了容量は開始容量以下にしてください。",
        });
      }
    });
}

/**
 * 変更した項目だけを返す。入力欄は分単位のため、触っていない日時を送り直すと秒以下が失われ、
 * 隣の記録とのつながりが切れる
 */
export function getBowlRecordChanges(values: BowlRecordEditValues, record: BowlRecord) {
  const original = toBowlRecordEditValues(record);
  return {
    startTime:
      values.startTime === original.startTime ? undefined : dateTimeLocalToIso(values.startTime),
    startAmountMl:
      values.startAmountMl === original.startAmountMl ? undefined : values.startAmountMl,
    endTime:
      values.endTime === undefined || values.endTime === original.endTime
        ? undefined
        : dateTimeLocalToIso(values.endTime),
    endAmountMl: values.endAmountMl === original.endAmountMl ? undefined : values.endAmountMl,
  };
}

/** 保存後の開始が終了より後になる場合の文言。触っていない日時は、元の値（秒以下を含む）で比べる */
export function getTimeOrderError(
  values: Pick<BowlRecordEditValues, "startTime" | "endTime">,
  record: BowlRecord,
): string | null {
  if (record.end_time === null || !values.startTime || !values.endTime) return null;

  const original = toBowlRecordEditValues(record);
  const start = values.startTime === original.startTime ? record.start_time : values.startTime;
  const end = values.endTime === original.endTime ? record.end_time : values.endTime;
  return Date.parse(start) > Date.parse(end) ? TIME_ORDER_MESSAGE : null;
}
