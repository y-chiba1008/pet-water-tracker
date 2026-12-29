/** 記録の修正・削除と、交換・終了の取り消し。 */
import { expect, test } from "vitest";

import { setupApp, TEST_USER } from "./harness.ts";
import { dayRecordList, main, openPage, statusMessage, textOf } from "./screen.ts";

const context = setupApp();

/** ブラウザの時刻（Asia/Tokyo）の、入力欄の値。 */
function inputValue(date: Date): string {
  return new Date(date.getTime() + 9 * 3600_000).toISOString().slice(0, 16);
}

/** 今日の 0:00（Asia/Tokyo）から `minutes` 分後。日をまたいで按分されないようにする。 */
function todayAt(minutes: number): Date {
  const now = new Date(Date.now() + 9 * 3600_000);
  now.setUTCHours(0, 0, 0, 0);
  return new Date(now.getTime() - 9 * 3600_000 + minutes * 60_000);
}

/** 現在より前の、今日の時刻を3つ返す。0時台の直後でも順序が保たれるように、現在までを分ける。 */
function threeTimes(): [Date, Date, Date] {
  const elapsed = Math.floor((Date.now() - todayAt(0).getTime()) / 60_000);
  return [todayAt(0), todayAt(Math.floor(elapsed / 3)), todayAt(Math.floor((elapsed * 2) / 3))];
}

/** 水皿と、交換でつながった2件（終了済みと設置中）を用意する。 */
async function seedExchange() {
  const { admin } = context;
  const { data: users } = await admin.auth.admin.listUsers();
  const userId = users.users.find((user) => user.email === TEST_USER.email)?.id;
  const { data: bowl, error: bowlError } = await admin
    .from("bowls")
    .insert({ name: "リビング" })
    .select("id")
    .single();
  expect(bowlError).toBeNull();
  const [start, exchange] = threeTimes();
  const base = { bowl_id: bowl?.id, start_recorded_by: userId };
  const { error: completedError } = await admin.from("bowl_records").insert({
    ...base,
    start_time: start.toISOString(),
    start_amount_ml: 200,
    end_time: exchange.toISOString(),
    end_amount_ml: 150,
    end_recorded_by: userId,
  });
  expect(completedError).toBeNull();
  const { error: activeError } = await admin
    .from("bowl_records")
    .insert({ ...base, start_time: exchange.toISOString(), start_amount_ml: 300 });
  expect(activeError).toBeNull();
}

async function readRecords() {
  const { data, error } = await context.admin
    .from("bowl_records")
    .select("start_time, start_amount_ml, end_time, end_amount_ml")
    .order("start_amount_ml");
  expect(error).toBeNull();
  return (data ?? []).map((record) => ({
    start: record.start_amount_ml,
    end: record.end_amount_ml,
    startTime: Date.parse(record.start_time),
    endTime: record.end_time === null ? null : Date.parse(record.end_time),
  }));
}

test("editing the exchange time also moves the next record, and the record can be deleted", async () => {
  const { page, baseUrl } = context;
  await seedExchange();
  const [, , later] = threeTimes();
  await openPage(page, `${baseUrl}/`, "ホーム");

  const row = dayRecordList(page).getByRole("button", { name: /リビング/ });
  await row.click();
  const dialog = page.getByRole("dialog", { name: "水皿記録の修正" });
  await expect.poll(textOf(dialog)).toContain("次の記録の開始時刻も変わります。");

  // 開始容量を残った容量より小さくすると理由を表示し、戻すと消す
  const startAmount = dialog.getByRole("spinbutton", { name: "開始容量" });
  await startAmount.fill("100");
  await expect.poll(textOf(dialog)).toContain("終了容量は開始容量以下にしてください。");
  await startAmount.fill("200");
  await expect.poll(textOf(dialog)).not.toContain("終了容量は開始容量以下にしてください。");

  // 閉じると、開いた行へフォーカスが戻る
  await page.keyboard.press("Escape");
  await expect.poll(() => row.evaluate((node) => node === document.activeElement)).toBe(true);
  await row.click();
  await dialog.getByRole("textbox", { name: "終了日時" }).fill(inputValue(later));
  await dialog.getByRole("button", { name: "保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("記録を修正しました。");
  const [completed, active] = await readRecords();
  expect(completed?.endTime).toBe(later.getTime());
  expect(active?.startTime).toBe(later.getTime());

  // 削除の確認をキャンセルすると、入力値を保ったまま修正ダイアログに戻る
  await dayRecordList(page)
    .getByRole("button", { name: /リビング/ })
    .click();
  await dialog.getByRole("spinbutton", { name: "残った容量" }).fill("120");
  await dialog.getByRole("button", { name: "この記録を削除" }).click();
  const confirm = page.getByRole("alertdialog", { name: "記録を削除しますか？" });
  await confirm.getByRole("button", { name: "キャンセル" }).click();
  await expect
    .poll(() => dialog.getByRole("spinbutton", { name: "残った容量" }).inputValue())
    .toBe("120");
  await dialog.getByRole("button", { name: "この記録を削除" }).click();
  await confirm.getByRole("button", { name: "削除する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("記録を削除しました。");
  await expect.poll(textOf(dayRecordList(page))).toContain("記録がありません");
  expect((await readRecords()).map((record) => record.start)).toEqual([300]);
});

test("a record changed by someone else is not overwritten", async () => {
  const { page, baseUrl, admin } = context;
  await seedExchange();
  await openPage(page, `${baseUrl}/`, "ホーム");

  await dayRecordList(page)
    .getByRole("button", { name: /リビング/ })
    .click();
  const dialog = page.getByRole("dialog", { name: "水皿記録の修正" });
  const amount = dialog.getByRole("spinbutton", { name: "残った容量" });
  await amount.fill("100");
  const { error } = await admin
    .from("bowl_records")
    .update({ end_amount_ml: 130 })
    .not("end_time", "is", null);
  expect(error).toBeNull();

  await dialog.getByRole("button", { name: "保存する" }).click();
  await expect.poll(textOf(dialog)).toContain("ほかの人が先に記録を変更しました。");
  await expect.poll(() => amount.inputValue()).toBe("130");
  expect((await readRecords())[0]?.end).toBe(130);
});

test("undoing an exchange reopens the previous record, and reopening cancels its end", async () => {
  const { page, baseUrl } = context;
  await seedExchange();
  await openPage(page, `${baseUrl}/bowl-records`, "水皿交換");
  const menu = page.getByRole("button", { name: "前回の記録の操作" });

  await menu.click();
  await page.getByRole("menuitem", { name: "交換を取り消す" }).click();
  await page
    .getByRole("alertdialog", { name: "交換を取り消しますか？" })
    .getByRole("button", { name: "交換を取り消す" })
    .click();
  await expect.poll(textOf(statusMessage(page))).toContain("水皿の交換を取り消しました。");
  await expect.poll(textOf(main(page))).toContain("200ml 給水");
  expect((await readRecords()).map(({ start, end }) => [start, end])).toEqual([[200, null]]);

  // 片付けてから、終了を取り消す
  await page.getByRole("spinbutton", { name: "残った容量" }).fill("80");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(main(page))).toContain("に終了（残り 80ml）");
  await menu.click();
  await page.getByRole("menuitem", { name: "終了を取り消す" }).click();
  await page
    .getByRole("alertdialog", { name: "終了を取り消しますか？" })
    .getByRole("button", { name: "終了を取り消す" })
    .click();
  await expect.poll(textOf(statusMessage(page))).toContain("給水の終了を取り消しました。");
  await expect.poll(textOf(main(page))).toContain("200ml 給水");

  // 設置中の記録は、メニューから修正と削除ができる
  await menu.click();
  await page.getByRole("menuitem", { name: "修正" }).click();
  // 閉じると、開いたメニューのボタンへフォーカスが戻る
  await page.keyboard.press("Escape");
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
    .toBe("前回の記録の操作");
  // 閉じる途中のメニューがある間に開き直すと、すぐ閉じることがある
  await page.getByRole("menu").waitFor({ state: "hidden" });
  await menu.click();
  await page.getByRole("menuitem", { name: "修正" }).click();
  const dialog = page.getByRole("dialog", { name: "水皿記録の修正" });
  await dialog.getByRole("spinbutton", { name: "開始容量" }).fill("220");
  await dialog.getByRole("button", { name: "保存する" }).click();
  await expect.poll(textOf(main(page))).toContain("220ml 給水");
  await menu.click();
  await page.getByRole("menuitem", { name: "削除" }).click();
  await page
    .getByRole("alertdialog", { name: "記録を削除しますか？" })
    .getByRole("button", { name: "削除する" })
    .click();
  await expect.poll(textOf(main(page))).toContain("新しい給水を開始します。");
  expect(await readRecords()).toEqual([]);
});

test("editing and deleting an individual record updates the list and the total", async () => {
  const { page, baseUrl, admin } = context;
  await openPage(page, `${baseUrl}/individual-records`, "個別給水");
  await page.getByRole("spinbutton", { name: "飲水量" }).fill("30");
  await page.getByRole("button", { name: "記録を保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("飲水量 30ml を記録しました。");

  await openPage(page, `${baseUrl}/`, "ホーム");
  const row = dayRecordList(page).getByRole("button", { name: /E2E ユーザー/ });
  await row.click();
  const dialog = page.getByRole("dialog", { name: "個別記録の修正" });
  await dialog.getByRole("button", { name: "+20ml" }).click();
  await dialog.getByRole("button", { name: "保存する" }).click();
  await expect.poll(textOf(statusMessage(page))).toContain("記録を修正しました。");
  await expect.poll(textOf(dayRecordList(page))).toContain("合計 50ml");
  await expect.poll(textOf(main(page))).toContain("今日の合計 50 ml");

  // ほかの人が先に削除した記録は、保存しない
  await row.click();
  const { error } = await admin.from("individual_records").delete().not("id", "is", null);
  expect(error).toBeNull();
  await dialog.getByRole("button", { name: "保存する" }).click();
  await expect.poll(textOf(dialog)).toContain("ほかの人が先に記録を変更しました。");
  await dialog.getByRole("button", { name: "キャンセル" }).click();
  await expect.poll(textOf(dayRecordList(page))).toContain("記録がありません");
});
