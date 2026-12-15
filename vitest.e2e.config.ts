import { defineConfig } from "vitest/config";

// E2E テストの設定。通常のテスト（vite.config.ts）とは対象と実行を分ける
export default defineConfig({
  test: {
    include: ["e2e/**/*.e2e.ts"],
    environment: "node",
    // 画面のビルドと配信は、全体で1回だけ行う
    globalSetup: ["e2e/globalSetup.ts"],
    // 同じローカルの Supabase を使うため、テストファイルを並列に実行しない
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
    expect: { poll: { timeout: 15_000 } },
  },
});
