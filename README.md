# 🐾 pet-water-tracker

ペット（猫など）の1日の飲水量を記録・可視化するプライベートWebアプリです。  
家族2名で共有して使うことを前提とした、シンプルなトラッカーです。

---

## 技術スタック

| カテゴリ               | 採用技術                        |
| ---------------------- | ------------------------------- |
| フロントエンド         | React 19, TypeScript, Vite      |
| スタイリング           | Tailwind CSS v4, shadcn/ui      |
| フォーム               | React Hook Form + Zod           |
| データフェッチ         | TanStack Query (React Query v5) |
| ルーティング           | React Router v8                 |
| グラフ                 | Recharts                        |
| バックエンド / DB      | Supabase (PostgreSQL)           |
| 認証                   | Supabase Auth（Google SSO）     |
| Linter                 | oxlint                          |
| フォーマッター         | oxfmt                           |
| テスト                 | Vitest                          |
| E2E テスト             | Playwright + Vitest             |
| パッケージマネージャ   | pnpm                            |
| ツールのバージョン管理 | mise                            |

---

## 機能概要

- **水皿記録**：水皿ごとに「交換〜次の交換」の1サイクルを記録し、飲水量を自動算出
- **個別記録**：シリンジ等で直接飲ませた量を別途記録
- **日別集計**：対象日の飲水量合計をグラフで可視化
- **認証**：Google SSO のみ（事前登録2名・新規サインアップ禁止）

---

## セットアップ

### クイックスタート（最短手順）

```bash
# 0. mise で node / pnpm / gitleaks を用意（バージョンは mise.toml で固定）
mise install

# 1. 依存パッケージをインストール
pnpm install

# 2. 環境変数ファイルを作成し、値を埋める
cp .env.example .env
#   → Google OAuth の Client ID / Secret を記入
#   → `supabase start` 後に表示される URL・キーも記入

# 3. ローカル Supabase を起動（Docker が必要）
pnpm exec supabase start

# 4. DBスキーマを適用
pnpm exec supabase db reset

# 5. 許可ユーザーを事前登録（新規サインアップは無効）
pnpm seed-users

# 6. 開発サーバーを起動
pnpm dev
```

### 必要な環境変数（`.env`）

```env
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key
VITE_SUPABASE_URL=${SUPABASE_URL}
VITE_SUPABASE_PUBLISHABLE_KEY=${SUPABASE_PUBLISHABLE_KEY}

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

| 変数名                          | 説明                                                                      |
| ------------------------------- | ------------------------------------------------------------------------- |
| `SUPABASE_URL`                  | Supabase の API URL。ローカルは `supabase start` 実行後に表示される URL   |
| `SUPABASE_PUBLISHABLE_KEY`      | publishable（anon）キー。ローカルは `supabase start` 実行後に表示される値 |
| `SUPABASE_SECRET_KEY`           | service role（secret）キー。`pnpm seed-users` で使用                      |
| `VITE_SUPABASE_URL`             | フロントエンド用。通常は `SUPABASE_URL` と同じ                            |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | フロントエンド用。通常は `SUPABASE_PUBLISHABLE_KEY` と同じ                |
| `GOOGLE_CLIENT_ID`              | Google Cloud OAuth の Client ID（`supabase/config.toml` が参照）          |
| `GOOGLE_CLIENT_SECRET`          | Google Cloud OAuth の Client Secret（`supabase/config.toml` が参照）      |

---

## スクリプト一覧

| コマンド             | 内容                                                                                |
| -------------------- | ----------------------------------------------------------------------------------- |
| `pnpm dev`           | 開発サーバー起動                                                                    |
| `pnpm build`         | プロダクションビルド                                                                |
| `pnpm preview`       | ビルド結果をプレビュー                                                              |
| `pnpm test`          | Vitest をウォッチモードで実行                                                       |
| `pnpm test:run`      | Vitest を1回実行                                                                    |
| `pnpm test:coverage` | カバレッジを計測（domain / lib）                                                    |
| `pnpm test:mutation` | StrykerJS でミューテーションテスト（数分かかる）                                    |
| `pnpm e2e`           | ローカルの Supabase を相手に E2E テスト（各テストの前に記録とプリセットを全件削除） |
| `pnpm lint`          | oxlint でLintチェック（型情報を使うルールを含む）                                   |
| `pnpm format`        | oxfmt で整形                                                                        |
| `pnpm format:check`  | oxfmt で整形済みかを確認                                                            |
| `pnpm typecheck`     | tsc で型チェック（テストファイルを含む）                                            |
| `pnpm seed-users`    | 許可ユーザーを Admin API で事前作成                                                 |
| `pnpm splinter`      | [splinter](https://github.com/supabase/splinter) でDBアドバイスを確認               |

mise のタスク（`mise run lint`（lint と整形チェック）、`mise run format`、`mise run typecheck`、`mise run test`、`mise run coverage`、`mise run build`、`mise run e2e`、`mise run sec:leaks`、`mise run db:check`）からも同じ検査を実行できます。CI も mise のタスクを使います。ミューテーションテスト（`mise run mutation`）は数分かかるため CI には入れておらず、手動で実行します。一覧は `mise tasks` で確認できます。

---

## DBスキーマ概要

```
auth.users (Supabase 管理)
    └── public.users          # アプリ用プロフィール（1:1）
         ├── public.bowls     # 水皿マスタ
         │    └── public.bowl_records      # 水皿ごとの記録サイクル
         ├── public.individual_records    # 個別（シリンジ等）記録
         └── public.individual_record_presets  # 個別記録の量のプリセット
```

詳細は [`docs/table-definitions.md`](docs/table-definitions.md) を参照してください。

### RLS

全テーブルで Row Level Security を有効化。認可判定は `private.is_authorized(uid)` 関数に集約しており、将来「家」単位の共有機能を追加する際もこの関数を差し替えるだけで対応できます。

---

## ディレクトリ構成

```
pet-water-tracker/
├── src/
│   ├── app/                     # ルーティング・プロバイダ
│   ├── features/
│   │   ├── login/               # ログイン・セッション関連
│   │   ├── bowls/               # 水皿管理
│   │   ├── bowl-records/        # 水皿記録（components / hooks / api / domain）
│   │   ├── individual-records/  # 個別記録
│   │   ├── individual-record-presets/ # 個別記録の量のプリセット
│   │   └── visualization/       # ホーム画面（カレンダー・グラフ）
│   ├── shared/
│   │   ├── components/          # AppShell / UserMenu など共通 UI
│   │   ├── lib/
│   │   │   ├── supabaseClient.ts
│   │   │   └── getAvatarUrl.ts
│   │   └── types/
│   │       └── database.ts      # Supabase CLIで生成した型定義
│   └── main.tsx
├── scripts/
│   ├── seed-users.ts            # 許可ユーザー作成スクリプト
│   └── seed-users.config.json   # 事前登録するメール一覧
├── supabase/
│   ├── config.toml
│   └── migrations/              # SQLマイグレーション
├── docs/                        # 設計ドキュメント
│   ├── table-definitions.md
│   ├── architecture.md
│   └── knowledge/               # ナレッジ蓄積
├── .env.example
└── package.json
```

詳細なフォルダ構成は [`docs/architecture.md`](docs/architecture.md) を参照してください。

---

## 認証について

- Google SSO のみ対応（他のプロバイダは使用しない）
- 利用者は事前登録した2名のみ
- 新規サインアップは無効（`supabase/config.toml` の `enable_signup = false`）
- Email プロバイダは、ローカルでは E2E のパスワードログインに使うため有効のまま残す（Supabase CLI では `[auth.email] enable_signup` が Email プロバイダの有効/無効に対応するため `true`）。新規登録の禁止はトップレベルの `enable_signup = false` で行う。本番ではダッシュボードで Email プロバイダを無効にする（`docs/deploy-guide.md` の 2.5）
- Google プロバイダは `[auth.external.google]` で有効化し、Client ID / Secret は `.env` の `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` から読む

### 許可ユーザーの事前登録

新規サインアップが無効なため、Google ログイン前に Admin API でユーザーを作成する必要があります。

1. `scripts/seed-users.config.json` に許可するメールアドレスを記載する
2. `.env` に `SUPABASE_SECRET_KEY` を設定する（ローカルは `supabase start` の出力）
3. `pnpm seed-users` を実行する

作成されたユーザーは、同じメールの Google アカウントでログインできます。

---

## ライセンス

プライベートリポジトリのため、ライセンスは適用しません。
