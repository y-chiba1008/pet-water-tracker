/**
 * ローカルの Supabase の接続情報。`supabase status` から取得する。
 * ローカルの鍵は開発用の固定値で、本番の鍵ではない。
 */
import { execFileSync } from "node:child_process";

export type LocalSupabase = {
  url: string;
  publishableKey: string;
  secretKey: string;
};

export function readLocalSupabase(): LocalSupabase {
  let output: string;
  try {
    output = execFileSync("pnpm", ["exec", "supabase", "status", "--output", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    throw new Error(
      "ローカルの Supabase に接続できない。`pnpm exec supabase start` で起動してから実行する",
      { cause: error },
    );
  }
  const status = JSON.parse(output) as Record<string, string | undefined>;
  const url = status.API_URL;
  const publishableKey = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  const secretKey = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !secretKey) {
    throw new Error("`supabase status` から接続情報を取得できない");
  }
  // テストは毎回データを全件削除するため、ローカル以外には接続しない
  const { hostname } = new URL(url);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") {
    throw new Error(`ローカル以外の Supabase には接続しない: ${url}`);
  }
  return { url, publishableKey, secretKey };
}
