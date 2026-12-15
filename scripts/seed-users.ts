/**
 * ユーザーを作成するスクリプト
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

type SeedUsersConfig = {
  users: Array<{ email: string }>;
};

const supabaseUrl = process.env.SUPABASE_URL || "http://127.0.0.1:54321";
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY;
if (!serviceRoleKey) {
  console.error("SUPABASE_SECRET_KEY が未設定です。.env を確認してください");
  process.exit(1);
}

const configPath = join(import.meta.dirname, "seed-users.config.json");
if (!existsSync(configPath)) {
  console.error(
    "scripts/seed-users.config.json がありません。seed-users.config.example.json を参考に作成してください",
  );
  process.exit(1);
}
// users が無い設定ファイルも実行時に弾くため、Partial として読む
const config = JSON.parse(readFileSync(configPath, "utf-8")) as Partial<SeedUsersConfig>;
const emails = Array.isArray(config.users) ? config.users.map((user) => user.email) : [];
if (emails.length === 0) {
  console.error("scripts/seed-users.config.json の users に作成するユーザーがありません");
  process.exit(1);
}
console.log(supabaseUrl);

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  let hasError = false;

  for (const email of emails) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
    });

    if (error) {
      // 登録済みは、何度実行しても同じ結果になるよう失敗として数えない
      if (error.code === "email_exists") {
        console.log(`登録済み: ${email}`);
        continue;
      }
      console.error(`作成失敗: ${email}`, error.message);
      hasError = true;
      continue;
    }

    console.log(`作成成功: ${email} (id: ${data.user.id})`);
  }

  // 1件でも失敗したら、残りを処理したうえで終了コード 1 にする
  if (hasError) {
    process.exitCode = 1;
  }
}

await main();
