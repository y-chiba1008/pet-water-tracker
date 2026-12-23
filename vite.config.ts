import { readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

const { version: appVersion } = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "package.json"), "utf-8"),
) as { version: string };

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    // supabase/config.toml の site_url と揃える（OAuth リダイレクト用）
    port: 3000,
    strictPort: true,
  },
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    // StrykerJS の作業ディレクトリと Claude Code の作業ツリー（中にテストのコピーがある）を対象から外す
    exclude: [...configDefaults.exclude, ".stryker-tmp/**", ".claude/worktrees/**"],
    coverage: {
      provider: "v8",
      include: ["src/features/**/domain/**", "src/features/**/lib/**", "src/shared/lib/**"],
      exclude: ["src/shared/lib/supabaseClient.ts", "**/*.test.ts", "**/*.test.tsx"],
      // 数値の下限は設けない。未実行の行と分岐は、テストを足すか理由を報告する（docs/testing.md）
      reporter: ["text", "text-summary"],
    },
  },
});
