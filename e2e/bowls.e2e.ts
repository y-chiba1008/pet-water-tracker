/** 水皿の追加と、再読み込み後も一覧に残ること。 */
import { expect, test } from "vitest";

import { setupApp } from "./harness.ts";
import { addBowl, main, openPage, textOf } from "./screen.ts";

const context = setupApp();

test("adds a bowl and keeps it after reload", async () => {
  const { page, baseUrl } = context;
  await openPage(page, `${baseUrl}/bowls`, "水皿管理");
  await expect.poll(textOf(main(page))).toContain("水皿がまだありません");

  await page.getByRole("button", { name: "水皿を追加" }).click();
  const nameField = page
    .getByRole("dialog", { name: "新しい水皿を追加" })
    .getByRole("textbox", { name: "水皿の名前" });
  // 開いたときは、先頭の「閉じる」ボタンではなく名前の入力欄にフォーカスがある
  await expect
    .poll(() => nameField.evaluate((element) => element === document.activeElement))
    .toBe(true);
  await page.keyboard.press("Escape");

  await addBowl(page, baseUrl, "リビング");
  // 「設置中」は給水中の水皿の数。追加しただけでは記録が無く、待機中になる
  await expect.poll(textOf(main(page))).toContain("0 / 1 箇所設置中");
  await expect.poll(textOf(main(page))).toContain("リビング 記録なし 待機中");

  await page.reload();
  await expect.poll(textOf(main(page))).toContain("リビング");
});
