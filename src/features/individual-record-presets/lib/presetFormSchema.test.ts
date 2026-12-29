import { describe, expect, it } from "vitest";
import { presetFormSchema } from "@/features/individual-record-presets/lib/presetFormSchema";

const messages = (name: string, amountMl: unknown) =>
  presetFormSchema.safeParse({ name, amountMl }).error?.issues.map((issue) => issue.message);

describe("presetFormSchema", () => {
  it("名前の前後の空白（全角を含む）を取り除く", () => {
    expect(presetFormSchema.parse({ name: "　 ちゅーる  ", amountMl: 13 })).toEqual({
      name: "ちゅーる",
      amountMl: 13,
    });
  });

  it.each(["", "   ", "　"])("空白だけの名前 %j を拒否する", (name) => {
    expect(messages(name, 13)).toEqual(["名前を入力してください。"]);
  });

  it("名前は20文字まで受け付け、絵文字も1文字と数える", () => {
    expect(messages("あ".repeat(20), 13)).toBeUndefined();
    expect(messages("🐟".repeat(20), 13)).toBeUndefined();
    expect(messages("あ".repeat(21), 13)).toEqual(["20文字以内で入力してください。"]);
  });

  it("水分量は1〜500を受け付ける", () => {
    expect(messages("a", 1)).toBeUndefined();
    expect(messages("a", 500)).toBeUndefined();
  });

  it.each([
    [undefined, "水分量を入力してください。"],
    [null, "水分量を入力してください。"],
    [1.5, "整数で入力してください。"],
    [0, "1ml以上で入力してください。"],
    [501, "500ml以下で入力してください。"],
  ])("水分量 %s を拒否する", (amountMl, message) => {
    expect(messages("a", amountMl)).toEqual([message]);
  });
});
