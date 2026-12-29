import { z } from "zod";

export const presetFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "名前を入力してください。")
    // DB の char_length と同じく、サロゲートペア（絵文字など）も1文字と数える
    .refine((value) => Array.from(value).length <= 20, "20文字以内で入力してください。"),
  amountMl: z
    .number({ error: "水分量を入力してください。" })
    .int("整数で入力してください。")
    .min(1, "1ml以上で入力してください。")
    .max(500, "500ml以下で入力してください。"),
});

export type PresetFormValues = z.infer<typeof presetFormSchema>;
