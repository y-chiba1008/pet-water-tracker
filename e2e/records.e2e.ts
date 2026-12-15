/** 水皿交換と個別給水の記録が、ホームの今日の合計に反映されること。 */
import { expect, test } from "vitest";

import { setupApp } from "./harness.ts";
import {
  addBowl,
  fillDateTimeMinutesAgo,
  main,
  openPage,
  statusMessage,
  textOf,
} from "./screen.ts";

const context = setupApp();

test("bowl cycle from start to end is added to today's total", async () => {
  const { page, baseUrl } = context;
  await addBowl(page, baseUrl, "リビング");

  await openPage(page, `${baseUrl}/bowl-records`, "水皿交換");
  // 終了の日時は開始より後にする必要があるため、開始は1時間前にする
  await fillDateTimeMinutesAgo(page, 60);
  await page.getByRole("spinbutton", { name: "新しい容量" }).fill("250");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("給水を開始しました。");
  await expect.poll(textOf(main(page))).toContain("250ml 給水");

  // 新しい容量を空欄のまま保存すると、終了だけを記録する（片付け）
  await page.getByRole("button", { name: "現在時刻にする" }).click();
  await page.getByRole("spinbutton", { name: "残った容量" }).fill("80");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(page.getByRole("button", { name: /リビング/ }))).toContain("待機中");

  await openPage(page, `${baseUrl}/`, "ホーム");
  await expect.poll(textOf(main(page))).toContain("今日の合計 170 ml");
});

test("individual record is added to today's total", async () => {
  const { page, baseUrl } = context;
  await openPage(page, `${baseUrl}/individual-records`, "個別給水");
  await page.getByRole("spinbutton", { name: "飲水量" }).fill("30");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("飲水量 30ml を記録しました。");

  await openPage(page, `${baseUrl}/`, "ホーム");
  await expect.poll(textOf(main(page))).toContain("今日の合計 30 ml");
});
