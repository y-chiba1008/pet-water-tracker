/**
 * ユーザーを作成するスクリプト
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import "dotenv/config";

type SeedUsersConfig = {
  users: Array<{ email: string }>;
};

const configPath = join(import.meta.dirname, "seed-users.config.json");
const config = JSON.parse(readFileSync(configPath, "utf-8")) as SeedUsersConfig;

const supabaseUrl = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY;
if (!serviceRoleKey) {
  console.error("SUPABASE_SECRET_KEY が未設定です。.env を確認してください");
  process.exit(1);
}
console.log(supabaseUrl);

const emails = config.users.map((user) => user.email);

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
