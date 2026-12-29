/** 水皿交換と個別給水の記録が、ホームの今日の合計に反映されること。 */
import { expect, test } from "vitest";

import { setupApp } from "./harness.ts";
import {
  addBowl,
  dayRecordList,
  fillDateTimeMinutesAgo,
  main,
  minutesSinceMidnight,
  openPage,
  presetDialog,
  statusMessage,
  textOf,
} from "./screen.ts";

const context = setupApp();

test("bowl cycle from start to end is added to today's total", async () => {
  const { page, baseUrl } = context;
  await addBowl(page, baseUrl, "リビング");

  await openPage(page, `${baseUrl}/bowl-records`, "水皿交換");
  // 終了の日時は開始より後にする必要があるため、開始は1時間前にする。
  // 日をまたぐと前日にも按分されるため、0時台は今日の 0:00 にする
  await fillDateTimeMinutesAgo(page, Math.min(60, await minutesSinceMidnight(page)));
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

test("DB rejects a cycle that starts before the previous end, but allows the same time", async () => {
  const { page, baseUrl, admin } = context;
  await addBowl(page, baseUrl, "リビング");

  const { data: bowl, error: bowlError } = await admin.from("bowls").select("id").single();
  expect(bowlError).toBeNull();
  const { data: users, error: usersError } = await admin.auth.admin.listUsers();
  expect(usersError).toBeNull();
  const userId = users?.users[0]?.id ?? "";

  const bowlId = bowl?.id ?? "";
  const start = (startTime: string) =>
    admin.from("bowl_records").insert({
      bowl_id: bowlId,
      start_time: startTime,
      start_amount_ml: 100,
      start_recorded_by: userId,
    });

  const { error: completedError } = await admin.from("bowl_records").insert({
    bowl_id: bowlId,
    start_time: "2026-01-01T08:00:00Z",
    start_amount_ml: 100,
    start_recorded_by: userId,
    end_time: "2026-01-01T10:00:00Z",
    end_amount_ml: 50,
    end_recorded_by: userId,
  });
  expect(completedError).toBeNull();

  // 前回の終了より前の開始は、画面の状態にかかわらず DB が競合として拒否する
  const { error: earlierError } = await start("2026-01-01T09:00:00Z");
  expect(earlierError?.code).toBe("PT409");

  // 水皿の交換は終了と開始に同じ時刻を使うため、等しい時刻は許可する
  const { error: sameTimeError } = await start("2026-01-01T10:00:00Z");
  expect(sameTimeError).toBeNull();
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

test("today's records are listed below the calendar with the bowl and user names", async () => {
  const { page, baseUrl } = context;
  await addBowl(page, baseUrl, "リビング");

  await openPage(page, `${baseUrl}/bowl-records`, "水皿交換");
  // 日をまたぐと按分されるため、0時台は今日の 0:00 にする
  await fillDateTimeMinutesAgo(page, Math.min(60, await minutesSinceMidnight(page)));
  await page.getByRole("spinbutton", { name: "新しい容量" }).fill("250");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(main(page))).toContain("250ml 給水");
  await page.getByRole("button", { name: "現在時刻にする" }).click();
  await page.getByRole("spinbutton", { name: "残った容量" }).fill("80");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(page.getByRole("button", { name: /リビング/ }))).toContain("待機中");

  await openPage(page, `${baseUrl}/individual-records`, "個別給水");
  await page.getByRole("spinbutton", { name: "飲水量" }).fill("30");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("飲水量 30ml を記録しました。");

  await openPage(page, `${baseUrl}/`, "ホーム");
  const list = textOf(dayRecordList(page));
  await expect.poll(list).toContain("合計 200ml");
  await expect.poll(list).toContain("リビング");
  await expect.poll(list).toContain("250ml → 80ml");
  await expect.poll(list).toContain("E2E ユーザー");
  // 見出しの内訳
  await expect.poll(list).toContain("リビング 170ml");
  await expect.poll(list).toContain("個別給水 30ml");

  // グラフの凡例
  await page.getByRole("button", { name: "グラフ" }).click();
  const legend = textOf(page.getByRole("list", { name: "凡例" }));
  await expect.poll(legend).toContain("リビング");
  await expect.poll(legend).toContain("個別給水");
});

test("preset is registered with the water calculator and used for an individual record", async () => {
  const { page, baseUrl } = context;
  await openPage(page, `${baseUrl}/individual-records`, "個別給水");
  await page.getByRole("link", { name: "プリセットを登録" }).click();

  await page.getByRole("button", { name: "プリセットを追加" }).click();
  const dialog = presetDialog(page);
  await dialog.getByRole("textbox", { name: /名前/ }).fill("  ちゅーる  ");
  await dialog.getByRole("spinbutton", { name: "1袋の内容量" }).fill("14");
  await dialog.getByRole("spinbutton", { name: "水分の割合" }).fill("91");
  await expect
    .poll(() => dialog.getByRole("spinbutton", { name: /水分量/ }).inputValue())
    .toBe("13");

  // ヘルプを見て戻っても、入力中の値が残る
  await dialog.getByRole("button", { name: "内容量と水分の割合の調べ方" }).click();
  await page.getByRole("button", { name: "入力に戻る" }).click();
  await expect
    .poll(() => dialog.getByRole("textbox", { name: /名前/ }).inputValue())
    .toContain("ちゅーる");
  await expect
    .poll(() => dialog.getByRole("spinbutton", { name: "1袋の内容量" }).inputValue())
    .toBe("14");
  await expect
    .poll(() => dialog.getByRole("spinbutton", { name: /水分量/ }).inputValue())
    .toBe("13");
  await dialog.getByRole("button", { name: "追加する" }).click();
  await dialog.waitFor({ state: "hidden" });

  await page.getByRole("link", { name: "個別給水に戻る" }).click();
  // 2回押すと、2袋分になる
  const chip = page.getByRole("button", { name: "ちゅーる +13ml" });
  await chip.click();
  await chip.click();
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("飲水量 26ml を記録しました。");
});

test("individual record input is kept only across the preset link round trip", async () => {
  const { page, baseUrl } = context;
  await openPage(page, `${baseUrl}/individual-records`, "個別給水");
  const time = page.getByRole("textbox", { name: "日時" });
  const amount = page.getByRole("spinbutton", { name: "飲水量" });
  const link = page.getByRole("link", { name: "プリセットを登録" });
  await time.fill("2026-01-05T08:30");
  await amount.fill("15");

  // 「個別給水に戻る」とブラウザの戻るの、どちらでも残る
  await link.click();
  await page.getByRole("link", { name: "個別給水に戻る" }).click();
  await expect.poll(() => time.inputValue()).toBe("2026-01-05T08:30");
  await expect.poll(() => amount.inputValue()).toBe("15");
  await link.click();
  await page.getByRole("heading", { level: 1, name: "プリセット管理" }).waitFor();
  await page.goBack();
  await expect.poll(() => time.inputValue()).toBe("2026-01-05T08:30");
  await expect.poll(() => amount.inputValue()).toBe("15");
  await expect
    .poll(() => page.getByRole("button", { name: "記録を保存する" }).isEnabled())
    .toBe(true);

  // 下部ナビで移動した場合は初期化する
  await link.click();
  await page.getByRole("navigation").getByRole("link", { name: "個別給水" }).click();
  await expect.poll(() => amount.inputValue()).toBe("");
  await expect.poll(() => time.inputValue()).not.toBe("2026-01-05T08:30");
});
