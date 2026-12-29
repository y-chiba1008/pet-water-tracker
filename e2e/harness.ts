/**
 * E2E テストの土台。テスト用ユーザーでログインしたブラウザのページを用意し、テストごとに記録とプリセットを全件削除する。
 * 画面は Google SSO のみだが、ローカルの Supabase ではメールとパスワードのログインが有効なため、
 * Admin API で作ったテスト用ユーザーでログインし、そのセッションをブラウザに入れる。
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import type { Browser, BrowserContext, Page } from "playwright";
import { afterAll, afterEach, beforeAll, beforeEach, expect, inject } from "vitest";

const RESULTS_DIR = fileURLToPath(new URL("./results", import.meta.url));

export const TEST_USER: TestUser = {
  email: "e2e@example.com",
  // ローカルの Supabase にだけ作る、E2E テスト専用のユーザー
  password: "e2e-password-local-only",
  displayName: "E2E ユーザー",
};

/** 子のテーブルから順に消す。外部キーがあるため、bowls は最後にする。 */
const TABLES = [
  "individual_record_presets",
  "individual_records",
  "bowl_records",
  "bowls",
] as const;

async function deleteAllRecords(admin: SupabaseClient): Promise<void> {
  for (const table of TABLES) {
    const { error } = await admin.from(table).delete().not("id", "is", null);
    if (error) throw new Error(`${table} の削除に失敗した: ${error.message}`);
  }
}

type TestUser = { email: string; password: string; displayName: string };

/** 2人目のテスト用ユーザー。記録者がログイン中のユーザーになることの確認に使う。 */
export const OTHER_USER: TestUser = {
  email: "e2e-other@example.com",
  password: "e2e-other-password-local-only",
  displayName: "E2E 別ユーザー",
};

/** ユーザーを作り、パスワードでログインしたセッションを返す。すでにあれば作らない。 */
async function signInUser(
  admin: SupabaseClient,
  publishable: SupabaseClient,
  user: TestUser,
): Promise<Session> {
  const { error: createError } = await admin.auth.admin.createUser({
    email: user.email,
    password: user.password,
    email_confirm: true,
    user_metadata: { full_name: user.displayName },
  });
  if (createError && createError.code !== "email_exists") {
    throw new Error(`テスト用ユーザーの作成に失敗した: ${createError.message}`);
  }
  const { data, error } = await publishable.auth.signInWithPassword({
    email: user.email,
    password: user.password,
  });
  if (error || !data.session) {
    throw new Error(
      `テスト用ユーザーのログインに失敗した: ${error?.message ?? "セッションがない"}`,
    );
  }
  return data.session;
}

/**
 * ユーザーとしてログイン済みの Supabase クライアントとユーザー id を返す。
 * 画面を通さず、そのユーザーの権限（RLS・トリガーの auth.uid()）で PostgREST を直接呼ぶときに使う。
 */
export async function createUserClient(
  user: TestUser,
): Promise<{ client: SupabaseClient; userId: string }> {
  const supabase = inject("supabase");
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(supabase.url, supabase.secretKey, options);
  const client = createClient(supabase.url, supabase.publishableKey, options);
  const session = await signInUser(admin, client, user);
  return { client, userId: session.user.id };
}

/**
 * ブラウザを使わないテスト用に、テストごとに記録とプリセットを全件削除し、Admin クライアントを返す。
 * 返す値はテストの中で読む。
 */
export function setupDatabase(): { admin: SupabaseClient } {
  const context = {} as { admin: SupabaseClient };
  const supabase = inject("supabase");
  const admin = createClient(supabase.url, supabase.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  beforeEach(async () => {
    await deleteAllRecords(admin);
    context.admin = admin;
  });
  return context;
}

/** supabase-js がセッションを保存する localStorage のキー。 */
function authStorageKey(url: string): string {
  return `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
}

/** Supabase を直接操作する。画面を通さずにデータを用意するときに使う。 */
export type TestContext = { page: Page; admin: SupabaseClient; baseUrl: string };

/**
 * テストごとに、記録とプリセットを全件削除した状態と、ログイン済みの新しいページを用意する。返す値はテストの中で読む。
 * 失敗したときは、画面を e2e/results に残す。
 */
export function setupApp(): TestContext {
  // 値は beforeAll / beforeEach で入る。テストの中でしか読まないため、型を指定する
  const context = {} as TestContext;
  const supabase = inject("supabase");
  const admin = createClient(supabase.url, supabase.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const publishable = createClient(supabase.url, supabase.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let browser: Browser;
  let session: Session;
  const pageErrors: Error[] = [];

  beforeAll(async () => {
    session = await signInUser(admin, publishable, TEST_USER);
    // WSL2 の画面の指定が残っていると、ヘッドレスでも描画が進まないことがあるため、外して起動する
    browser = await chromium.launch({
      env: { ...process.env, DISPLAY: "", WAYLAND_DISPLAY: "" },
    });
  });
  afterAll(async () => {
    await browser?.close();
  });

  let browserContext: BrowserContext | undefined;

  beforeEach(async () => {
    pageErrors.length = 0;
    browserContext = undefined;
    await deleteAllRecords(admin);
    browserContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "ja-JP",
      timezoneId: "Asia/Tokyo",
    });
    // 画面を開く前に、ログイン済みのセッションを入れておく。遷移や再読み込みのたびに実行されるため、
    // 画面が更新したセッションを古いもので上書きしないよう、まだ無いときだけ入れる
    await browserContext.addInitScript(
      ([key, value]) => {
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
      },
      [authStorageKey(supabase.url), JSON.stringify(session)] as const,
    );
    const page = await browserContext.newPage();
    page.setDefaultTimeout(15_000);
    page.on("pageerror", (error) => pageErrors.push(error));
    context.page = page;
    context.admin = admin;
    context.baseUrl = inject("baseUrl");
  });
  afterEach(async ({ task }) => {
    try {
      if (task.result?.state === "fail" || pageErrors.length > 0) {
        await mkdir(RESULTS_DIR, { recursive: true });
        // 画像が撮れなくても、テストの失敗の原因を置き換えない
        await context.page
          ?.screenshot({ path: join(RESULTS_DIR, `${task.id}.png`), fullPage: true })
          .catch(console.warn);
      }
      expect(pageErrors).toEqual([]);
    } finally {
      await browserContext?.close();
    }
  });

  return context;
}
