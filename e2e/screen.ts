/** 画面の操作と、確認する対象の指定。文言や構造が変わったときは、ここを直す。 */
import type { Locator, Page } from "playwright";

/** `expect.poll` に渡して、表示される文言を確かめる。空白と改行は1つの空白にまとめる。 */
export const textOf = (locator: Locator) => async () =>
  (await locator.allInnerTexts()).join(" ").replace(/\s+/g, " ").trim();

/** 画面を開き、見出しが出るまで待つ。 */
export async function openPage(page: Page, url: string, heading: string): Promise<void> {
  await page.goto(url);
  await page.getByRole("heading", { level: 1, name: heading }).waitFor();
}

export const main = (page: Page) => page.getByRole("main");

/** 保存の成功を知らせるメッセージ。 */
export const statusMessage = (page: Page) => page.getByRole("status");

/** 日時の入力欄に、ブラウザの時刻で `minutesAgo` 分前を入れる。 */
export async function fillDateTimeMinutesAgo(page: Page, minutesAgo: number): Promise<void> {
  const value = await page.evaluate((minutes) => {
    const date = new Date(Date.now() - minutes * 60_000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }, minutesAgo);
  await page.getByRole("textbox", { name: "日時" }).fill(value);
}

/** ブラウザの時刻で、今日の 0:00 から現在までの分数。 */
export async function minutesSinceMidnight(page: Page): Promise<number> {
  return page.evaluate(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });
}

export async function addBowl(page: Page, baseUrl: string, name: string): Promise<void> {
  await openPage(page, `${baseUrl}/bowls`, "水皿管理");
  await page.getByRole("button", { name: "水皿を追加" }).click();
  const dialog = page.getByRole("dialog", { name: "新しい水皿を追加" });
  await dialog.getByRole("textbox", { name: "水皿の名前" }).fill(name);
  await dialog.getByRole("button", { name: "水皿を追加する" }).click();
  await dialog.waitFor({ state: "hidden" });
}

/** ホームのカレンダーの下の、選択した日の記録一覧。 */
export const dayRecordList = (page: Page) => page.getByRole("region", { name: /の記録$/ });

/** プリセットの追加・編集ダイアログ。 */
export const presetDialog = (page: Page) =>
  page.getByRole("dialog", { name: /プリセット(を追加|の編集)/ });
