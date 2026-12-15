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

test("bowl exchange is saved, and a stale screen shows the conflict message", async () => {
  const { page, baseUrl, admin } = context;
  await addBowl(page, baseUrl, "リビング");

  await openPage(page, `${baseUrl}/bowl-records`, "水皿交換");
  await fillDateTimeMinutesAgo(page, 60);
  await page.getByRole("spinbutton", { name: "新しい容量" }).fill("250");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(main(page))).toContain("250ml 給水");

  // 交換（終了＋次の開始）は DB 関数で1回に保存する
  await fillDateTimeMinutesAgo(page, 30);
  await page.getByRole("spinbutton", { name: "残った容量" }).fill("100");
  await page.getByRole("spinbutton", { name: "新しい容量" }).fill("300");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("水皿の交換を記録しました。");
  await expect.poll(textOf(main(page))).toContain("300ml 給水");

  // 画面を開いたまま、ほかの人が先に終了を記録する
  const { data: active, error: selectError } = await admin
    .from("bowl_records")
    .select("id, start_recorded_by")
    .is("end_time", null)
    .single();
  expect(selectError).toBeNull();
  const { error: updateError } = await admin
    .from("bowl_records")
    .update({
      end_time: new Date().toISOString(),
      end_amount_ml: 200,
      end_recorded_by: active?.start_recorded_by,
    })
    .eq("id", active?.id ?? "");
  expect(updateError).toBeNull();

  // 古い画面のまま交換すると、上書きせずに競合を知らせ、最新の状態を読み直す
  await page.getByRole("button", { name: "現在時刻にする" }).click();
  await page.getByRole("spinbutton", { name: "残った容量" }).fill("50");
  await page.getByRole("spinbutton", { name: "新しい容量" }).fill("200");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(page.getByRole("alert"))).toContain("ほかの人が先に記録しました。");
  await expect.poll(textOf(page.getByRole("button", { name: /リビング/ }))).toContain("待機中");
  // 読み直しでフォームが作り直されても、フォーカスは body に落ちずフォームの領域に戻る
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);

  const { data: records } = await admin
    .from("bowl_records")
    .select("start_amount_ml, end_amount_ml")
    .order("start_time");
  expect(records).toEqual([
    { start_amount_ml: 250, end_amount_ml: 100 },
    { start_amount_ml: 300, end_amount_ml: 200 },
  ]);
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
