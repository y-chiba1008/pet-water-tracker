/**
 * E2E テスト全体の準備。ローカルの Supabase を向くように画面をビルドし、vite preview で配信する。
 * 配信先の URL と接続情報は、テストから `inject` で読む。
 */
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import type { TestProject } from "vitest/node";

import { readLocalSupabase } from "./supabase.ts";
import type { LocalSupabase } from "./supabase.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT_DIR = "e2e/.dist";
// pnpm を経由すると、止めるときに vite のプロセスが残るため、直接起動する
const VITE = fileURLToPath(new URL("../node_modules/.bin/vite", import.meta.url));

declare module "vitest" {
  export interface ProvidedContext {
    baseUrl: string;
    supabase: LocalSupabase;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address === null || typeof address === "string") reject(new Error("空きポートがない"));
        else resolve(address.port);
      });
    });
  });
}

async function waitUntilReady(url: string, child: ChildProcess, log: () => string): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) break;
    const ready = await fetch(url).then(
      (response) => response.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`vite preview の起動に失敗した:\n${log()}`);
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const supabase = readLocalSupabase();
  // 実行中の環境変数は .env より優先されるため、手元の .env の接続先に関係なくローカルを向く
  const env = {
    ...process.env,
    VITE_SUPABASE_URL: supabase.url,
    VITE_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
  };

  const build = spawnSync(VITE, ["build", "--outDir", OUT_DIR, "--emptyOutDir"], {
    cwd: ROOT,
    env,
    encoding: "utf8",
  });
  if (build.status !== 0) {
    throw new Error(`画面のビルドに失敗した:\n${build.stdout}\n${build.stderr}`);
  }

  const port = await freePort();
  const preview = spawn(
    VITE,
    ["preview", "--outDir", OUT_DIR, "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, env },
  );
  let log = "";
  for (const stream of [preview.stdout, preview.stderr]) {
    stream.on("data", (chunk: Buffer) => {
      log += chunk.toString();
    });
  }
  const baseUrl = `http://127.0.0.1:${port}`;
  await waitUntilReady(baseUrl, preview, () => log);

  project.provide("baseUrl", baseUrl);
  project.provide("supabase", supabase);

  return async () => {
    if (preview.exitCode !== null || preview.signalCode !== null) return;
    const exited = new Promise((resolve) => preview.once("exit", resolve));
    preview.kill("SIGTERM");
    await exited;
  };
}
