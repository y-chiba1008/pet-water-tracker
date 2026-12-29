# AGENTS.md — AI エージェント向けガイド

このファイルはAIコーディングアシスタント（Cursor Agent など）がこのリポジトリを理解・作業するための情報をまとめたものです。

---

## プロジェクト概要

**pet-water-tracker** は、ペットの飲水量を記録・可視化するプライベートWebアプリです。  
家族2名で共有して使うことを想定しています。

---

## 技術スタック

| カテゴリ               | 採用技術                         | バージョン目安 |
| ---------------------- | -------------------------------- | -------------- |
| フロントエンド         | React                            | 19             |
| 言語                   | TypeScript                       | ~6.0           |
| ビルドツール           | Vite                             | 8              |
| スタイリング           | Tailwind CSS                     | v4             |
| UIコンポーネント       | shadcn/ui（radix-ui ベース）     | —              |
| フォーム               | React Hook Form + Zod            | —              |
| データフェッチ         | TanStack Query (React Query)     | v5             |
| ルーティング           | React Router                     | v8             |
| グラフ                 | Recharts                         | —              |
| バックエンド / DB      | Supabase (PostgreSQL)            | —              |
| 認証                   | Supabase Auth（Google SSO のみ） | —              |
| Linter                 | oxlint（`--type-aware`）         | —              |
| フォーマッター         | oxfmt                            | —              |
| テスト                 | Vitest                           | —              |
| E2E テスト             | Playwright + Vitest              | —              |
| パッケージマネージャ   | pnpm                             | —              |
| ツールのバージョン管理 | mise（node / pnpm / gitleaks）   | —              |
| 秘密情報の検査         | gitleaks                         | —              |

---

## アーキテクチャ方針

詳細は `docs/architecture.md` を参照。要点は以下のとおり。

※ 画面のビジュアルデザイン（色・タイポ・レイアウトなど）は `DESIGN.md` を参照。`docs/architecture.md` はコード設計の指針。

### Repository パターン（データアクセス層の分離）

Supabaseへのクエリはコンポーネント・hookに直書きせず、`api/xxxRepository.ts` に集約する。

- コンポーネントやhookから `supabase.from(...)` を直接呼ばない
- 将来の `house_id` 追加などスキーマ変更の影響範囲を `api/` 層に限定できる

### Functional Core（ドメインロジックの純粋関数化）

飲水量計算・異常値判定・日別集計など、副作用のないロジックは `domain/` に純粋関数として切り出す。

```ts
// features/bowl-records/domain/bowlRecord.ts
export function calcWaterAmount(start: number, end: number): number;
export function isAbnormal(start: number, end: number): boolean;
```

`domain/` は `bowl-records` と `visualization` にのみ配置（単純なCRUDの feature には置かない）。

### カスタムHook + TanStack Query（状態管理）

- コンポーネントからは `useActiveCycles()` / `useDailySummary(calendarYear, calendarMonth)` のようなhookを呼ぶ
- キャッシュ・ローディング・再検証は TanStack Query に委譲する

### 判別可能なUnion型でフォーム状態をモデリング

水皿記録フォームの「進行中サイクルあり/なし」を型で表現し、素朴なif分岐で管理しない。

```ts
type BowlFormState = { mode: "no-active-cycle" } | { mode: "active-cycle"; current: BowlRecord };
```

### feature ベースのフォルダ構成

`components/` `hooks/` のような型別ではなく、機能単位でまとめる。

```
src/features/<feature-name>/
  ├── components/
  ├── hooks/
  ├── api/          # Supabase クエリ（Repository）
  ├── domain/       # 純粋関数（bowl-records / visualization のみ）
  ├── lib/          # Zod スキーマ、エラー判定など
  └── types.ts
```

---

## ディレクトリ構成

```
src/
├── app/
│   ├── App.tsx                        # ルートコンポーネント（AppRoutes を描画）
│   ├── routes.tsx                     # ルーティング定義
│   └── providers/
│       ├── AuthProvider.tsx           # Supabase Authセッション管理
│       └── QueryProvider.tsx          # TanStack Query設定
│
├── features/
│   ├── login/                         # ログイン・セッション関連
│   ├── bowls/                         # 水皿管理
│   ├── bowl-records/                  # 水皿記録
│   │   ├── domain/
│   │   │   └── bowlRecord.ts          # calcWaterAmount, isAbnormal, checkRecordedAtConsistency
│   │   └── api/
│   │       └── bowlRecordRepository.ts
│   ├── individual-records/            # 個別記録
│   ├── individual-record-presets/     # 個別記録の量のプリセット（管理画面・計算補助・ヘルプ）
│   └── visualization/                 # ホーム画面（カレンダー・積み上げ棒グラフ）
│       ├── domain/
│       │   └── dailySummary.ts        # 純粋関数での集計ロジック
│       └── api/
│           └── summaryRepository.ts   # bowl_records + individual_records から集計
│
├── components/ui/                     # shadcn/ui のコンポーネント
├── lib/utils.ts                       # cn()
│
├── shared/
│   ├── components/
│   │   ├── AppShell.tsx               # 共通ヘッダ・フッタ
│   │   └── UserMenu.tsx               # アカウントメニュー（アバター・ログアウト）
│   ├── lib/
│   │   ├── supabaseClient.ts          # Supabase クライアント
│   │   └── getAvatarUrl.ts            # Google アバター URL 取得
│   └── types/
│       └── database.ts                # Supabase CLIで生成した型定義
│
└── main.tsx
```

---

## DBスキーマ

### テーブル一覧

| テーブル                           | 用途                                                   |
| ---------------------------------- | ------------------------------------------------------ |
| `public.users`                     | `auth.users` と1:1対応のアプリ用プロフィール           |
| `public.bowls`                     | 水皿マスタ（`is_active` で論理削除）                   |
| `public.bowl_records`              | 水皿ごとの記録サイクル（交換〜次の交換が1レコード）    |
| `public.individual_records`        | シリンジ等での個別記録                                 |
| `public.individual_record_presets` | 個別記録の量の入力に使う名前付きプリセット（20件まで） |

詳細は `docs/table-definitions.md` を参照。

### 重要な設計ポイント

- **`bowl_records` の進行中サイクル**: `end_time IS NULL` で判定。同一 `bowl_id` に対して1件のみ許可（部分ユニークインデックス `bowl_records_active_cycle_idx` で強制）
- **飲水量の算出**: `start_amount_ml - end_amount_ml`（アプリ側で計算、カラムとしては持たない）
- **日別集計**: `bowl_records`（開始から終了までの時間の割合で各日に按分）と `individual_records`（`recorded_at` の日付）の合計をオンデマンドに算出（按分の規則は `docs/v2/requirements.md` の 3.3.1）

### RLSポリシー設計

全テーブルで Row Level Security を有効化。

```sql
-- 認可判定関数（private スキーマに配置 → PostgREST 経由で直接呼び出し不可）
create or replace function private.is_authorized(uid uuid) returns boolean ...
-- users テーブルに uid が存在すれば true を返す（現状は認証済み = 許可）
```

- `users` 以外の各テーブル（`bowls` / `bowl_records` / `individual_records` / `individual_record_presets`）の SELECT / INSERT / UPDATE ポリシーと、記録の2テーブル（`bowl_records` / `individual_records`）と `individual_record_presets` の DELETE ポリシーはすべて `private.is_authorized(auth.uid())` を条件とする
- `users` は認可の元になる表のため、SELECT のみ許可する（INSERT / UPDATE のポリシーと GRANT は持たない。作成はトリガー `on_auth_user_created` が行う）
- **将来「家」単位の共有を導入する際**は、この関数の中身のみを差し替える（各テーブルのポリシー定義変更は不要）

### DB 関数

水皿記録の交換・修正・取り消しは、複数の行を1つのトランザクションで変えるため DB 関数で行う（`complete_cycle_and_start_next` / `update_bowl_record` / `undo_bowl_exchange` / `reopen_bowl_record`。詳細は `docs/table-definitions.md`）。

### トリガー

| トリガー名                      | タイミング                  | 内容                                   |
| ------------------------------- | --------------------------- | -------------------------------------- |
| `on_auth_user_created`          | `auth.users` INSERT後       | `public.users` にレコードを自動作成    |
| `on_auth_user_metadata_updated` | `auth.users` の氏名の更新後 | `public.users.display_name` に反映する |
| `bowl_records_set_updated_at`   | `bowl_records` UPDATE前     | `updated_at` を `now()` に更新         |

このほかに、次のトリガーが書き込みを制御する（詳細は `docs/table-definitions.md`）。拒否するときは SQLSTATE `PT409` で失敗する。

- `bowl_records_set_recorded_by` / `individual_records_set_recorded_by`: 記録者（`*_recorded_by`）を `auth.uid()` で設定する。クライアントから渡した値は上書きされる。終了を取り消すと `end_recorded_by` は NULL になる
- `bowls_reject_deactivate_with_active_cycle`: 進行中サイクルがある水皿の論理削除を拒否する
- `bowl_records_require_active_bowl`: 削除済みの水皿でのサイクル開始を拒否する
- `bowl_records_reject_start_before_previous_end`: 同じ水皿の完了済みサイクルの終了時刻より前の開始を拒否する
- `individual_record_presets_reject_over_limit`: プリセットが20件を超える追加を拒否する（同時の追加はアドバイザリロックで順番に処理する）

---

## 認証

- **Google SSO のみ**（他プロバイダ不使用）
- 利用者は**事前登録した2名のみ**
- 新規サインアップは無効（`supabase/config.toml` の `enable_signup = false`）
- Email プロバイダは、ローカルでは E2E のパスワードログインに使うため有効のまま残す（Supabase CLI では `[auth.email] enable_signup` が Email プロバイダの有効/無効に対応するため `true`）。新規登録の禁止はトップレベルの `enable_signup = false` で行う。本番ではダッシュボードで Email プロバイダを無効にする（`docs/deploy-guide.md` の 2.5）
- Google プロバイダは `[auth.external.google]` で有効化。Client ID / Secret は `.env` の `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` を `env(...)` で参照する
- 許可ユーザーは `pnpm seed-users` で Admin API 経由で事前作成する（`scripts/seed-users.config.json` のメール一覧）

---

## 環境変数

```env
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_SECRET_KEY=your-secret-key
VITE_SUPABASE_URL=${SUPABASE_URL}
VITE_SUPABASE_PUBLISHABLE_KEY=${SUPABASE_PUBLISHABLE_KEY}

# 本番 DB バックアップ用（pnpm db-backup）
SUPABASE_PROJECT_REF=your-project-ref
SUPABASE_DB_PW=your-db-password

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

| 変数名                          | 説明                                                     |
| ------------------------------- | -------------------------------------------------------- |
| `SUPABASE_URL`                  | Supabase の API URL                                      |
| `SUPABASE_PUBLISHABLE_KEY`      | publishable（anon）キー                                  |
| `SUPABASE_SECRET_KEY`           | service role（secret）キー。`pnpm seed-users` で使用     |
| `VITE_SUPABASE_URL`             | フロントエンド用 API URL                                 |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | フロントエンド用 publishable キー                        |
| `SUPABASE_PROJECT_REF`          | 本番の Reference ID。`pnpm db-backup` で使用             |
| `SUPABASE_DB_PW`                | 本番 DB のパスワード。`pnpm db-backup` で使用            |
| `GOOGLE_CLIENT_ID`              | Google Cloud OAuth Client ID（`config.toml` が参照）     |
| `GOOGLE_CLIENT_SECRET`          | Google Cloud OAuth Client Secret（`config.toml` が参照） |

---

## よく使うコマンド

ツールのバージョン（node / pnpm / gitleaks）は `mise.toml` で固定している。初回は `mise install` を実行する。
lint・型チェック・テストなどの検査は mise のタスクにまとめてあり、CI も同じタスクを使う。

| 目的                                     | コマンド             |
| ---------------------------------------- | -------------------- |
| 依存のインストール                       | `mise run install`   |
| lint と整形チェック                      | `mise run lint`      |
| 整形                                     | `mise run format`    |
| 型チェック（テストファイルを含む）       | `mise run typecheck` |
| テスト                                   | `mise run test`      |
| カバレッジ                               | `mise run coverage`  |
| ミューテーションテスト（手動）           | `mise run mutation`  |
| E2E テスト（ローカルの Supabase が必要） | `mise run e2e`       |
| ビルド                                   | `mise run build`     |
| 秘密情報の検査（現在のブランチの全履歴） | `mise run sec:leaks` |
| DB の検査（splinter と型定義の一致）     | `mise run db:check`  |

```bash
# 開発サーバー起動
pnpm dev

# ローカル Supabase 起動（Docker 必要）
pnpm exec supabase start

# DBリセット＆マイグレーション適用
pnpm exec supabase db reset

# 許可ユーザーを事前登録（Admin API）
pnpm seed-users

# テスト
pnpm test:run

# カバレッジ（計測対象は domain / lib。数値の下限は設けない）
pnpm test:coverage

# ミューテーションテスト（StrykerJS。数分かかる。手動で実行する）
pnpm test:mutation

# E2E テスト（事前に pnpm exec supabase start。初回は pnpm exec playwright install --only-shell chromium）
pnpm e2e

# Lint（oxlint-tsgolint で型情報を使うルールも検査する）
pnpm lint

# 整形（oxfmt）と整形チェック
pnpm format
pnpm format:check

# 型チェック（tsc -b。テストファイルは tsconfig.test.json で対象にしている）
pnpm typecheck

# DBアドバイス（splinter）
# ※ supabase-cli のバンドル版は古いため、GitHub の splinter から、コミット SHA を固定して SQL を取得して実行している
# WARN / ERROR、または SECURITY カテゴリの指摘があれば異常終了する
pnpm splinter

# Supabase 型定義を生成（shared/types/database.ts に出力）
pnpm gen-types

# 生成済み型定義がマイグレーションと一致しているか検証
pnpm check-gen-types
```

---

## CI（GitHub Actions）

| ワークフロー                      | トリガー                                         | 内容                                                                                                                                                                                                                |
| --------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`        | PR全般 / `main` への push                        | `lint`（oxlint と oxfmt の整形チェック） / `typecheck` / `test` / `build` / `secrets`（gitleaks） / `e2e`（ローカルの Supabase を起動して E2E テスト）を別ジョブで並列に実行し、集約ジョブ `check` で結果をまとめる |
| `.github/workflows/db.yml`        | `supabase/**` などを含む PR                      | ローカル Supabase を起動して `db reset` → `mise run db:check`（`pnpm splinter` と `pnpm check-gen-types`）                                                                                                          |
| `.github/workflows/db-deploy.yml` | `supabase/migrations/**` を含む `main` への push | 承認後に `supabase link` → `supabase db push` でリモートへマイグレーション適用                                                                                                                                      |

- `db.yml` の型定義チェックがあるため、マイグレーションを変更したら `pnpm gen-types` の結果を必ずコミットする
- `db-deploy.yml` は GitHub Environment `production` の承認待ちで停止する。Secrets は `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_PASSWORD` / `SUPABASE_PROJECT_ID` が必要
- `db push` はマイグレーションのみを反映する。`config.toml` の認証設定は自動化せず、ダッシュボードで手動設定する（`docs/deploy-guide.md` 参照）
- gitleaks の誤検知は、該当の fingerprint を `.gitleaksignore` に書いて除外する
- `main` のルールセット「main protection」は `check` だけを必須チェックにしている。`ci.yml` にジョブを追加したら、`check` の `needs` にも加える
- ワークフローはすべて `jdx/mise-action` でツールを用意し、`mise.toml` のバージョンを使う
- 依存更新は `.github/dependabot.yml` で週次（minor / patch はグループ化）。oxfmt は 0.x でパッチ更新でも整形結果が変わることがあるため、グループから外して単独の PR にする
- 依存のバージョンは `package.json` で完全固定せず、`pnpm-lock.yaml`（CI の `--frozen-lockfile`）で固定する
- Dependabot は `mise.toml` のツールと `package.json` の `packageManager` を更新しない。これらは手動で更新し、pnpm のバージョンは両者で揃える

---

## コーディング規約

### TypeScript / React

- 関数コンポーネントのみ使用（クラスコンポーネント禁止）
- パスエイリアスは `@/` を使用（`src/` にマッピング）
- `import type` を活用して型インポートを明示する

### Lint / 整形

- 整形は oxfmt の既定値（ダブルクォート、セミコロンあり、1行100文字）に従う。設定は `.oxfmtrc.json`
- lint は oxlint で、設定は `.oxlintrc.json`。`correctness` カテゴリと、セキュリティ系のルール（`no-new-func`、`react/no-danger`、`react/jsx-no-target-blank` など）をエラーにしている
- `oxlint-tsgolint` で型情報を使うルールも検査する。`no-floating-promises` / `no-misused-promises` / `await-thenable` がエラーになるので、Promise は `await` するか、待たない理由があれば `void` を付ける
- 違反はルールを緩めずにコードを直す。テストでは `vi.fn<typeof 関数>()` のように型引数を付け、`if` の中で `expect` しない
- 生成ファイルの `src/shared/types/database.ts` は lint と整形の対象から外している（`check-gen-types` が生成結果との一致を検査するため）。外部のモック `docs/mock/**` も整形しない
- 全ファイルを整形しただけのコミットは `.git-blame-ignore-revs` に登録する。手元で `git config blame.ignoreRevsFile .git-blame-ignore-revs` を設定すると、`git blame` がそのコミットを飛ばす

### Supabase

- クライアントは `src/shared/lib/supabaseClient.ts` からインポートする
- データアクセスは必ず `api/xxxRepository.ts` 経由で行う（コンポーネント・hookから `supabase.from(...)` を直接呼ばない）
- RLS を信頼し、クライアント側で認可チェックを二重実装しない

### フォーム

- React Hook Form + Zod のセットで実装する
- スキーマ定義（`z.object(...)`）はコンポーネントファイルの外に切り出す

### テスト / カバレッジ

詳細は `docs/testing.md` を参照。要点のみ:

- **テスト対象を絞る**: `domain/`・Zod スキーマ・日付/エラーパース等の `lib/`。見た目用コンポーネント・Repository・薄い hook は原則書かない
- **Page の通信失敗 UI** は Testing Library でピンポイントに書いてよい（hook をモックして定型文を確認）
- **計測対象も domain / lib に限定**する（UI / api は除外。Page テストも計測対象外）
- カバレッジの数値の目標と下限は設けない。テストを作成・変更したら `mise run coverage` を実行し、未実行の行と分岐のうち動作の確認が必要なものにはテストを足す。テストを足さない箇所は、理由とともに報告する
- 数値を上げるためだけのテストは書かない。異常系・境界など手動確認しにくい分岐にアサーションを置く
- テストの抜けを探すには、`mise run mutation`（StrykerJS）を手動で実行する。CI には入れず、スコアの下限も設けない。単体テストを作成・更新するとき、コードを手で書き換えてテストが失敗するかを確かめる作業を自力で行わない
- テストは `docs/testing.md` の「レビューの観点」で確認する

### E2E テスト

詳細は `docs/testing.md` の「E2E テスト」を参照。要点のみ:

- `mise run e2e` で実行する。テストは `e2e/` に置き、設定は `vitest.e2e.config.ts`。通常のテストとは mise のタスクと CI のジョブを分けている
- 目的は、代表ケースで画面・Supabase・DB がつながって動くことの確認。網羅はせず、計算や分岐の確認は単体テストで行う
- ローカルの Supabase を相手に実行し、**各テストの前に水皿・水皿記録・個別記録・プリセットを全件削除する**（手元の開発データも消える）。ローカル以外の Supabase には接続しない
- 認証は、Admin API で作ったテスト用ユーザー（`e2e@example.com`）でパスワードログインし、セッションをブラウザに入れる。Google への実接続の確認は手動で行う
- 画面の文言や構造に依存する指定は `e2e/screen.ts` にまとめる

### スタイリング / UIデザイン

画面の見た目・レイアウト・カラー・タイポグラフィなどは **`DESIGN.md` に従う**（カラーパレット、フォント、コンポーネント方針など）。

- Tailwind CSS のユーティリティクラスを使用
- shadcn/ui のコンポーネントを積極的に活用する
- クラス名の結合には `cn()` ユーティリティを使用する
- 色・余白・角丸・影などは `DESIGN.md` のトークン・指針に合わせる（独自の見た目を増やさない）
- `frontend-design` スキルを使うときも `DESIGN.md` を優先する（スキルの提案が `DESIGN.md` と食い違う場合は `DESIGN.md` に従う）
- **同じ意味のボタンは色と形を揃える。** 画面が違っても、取り消し・確定・破壊的操作は既存のボタンと見た目を一致させる。shadcn の `outline` や `destructive`（薄い赤）をそのまま使うと既存ダイアログとずれて見づらくなるので、次のクラスに合わせる
  - 取り消し（「キャンセル」）: `h-12 rounded-full bg-[#F5EFEB] text-base font-semibold text-[#78716C] hover:bg-[#eae1da]`
  - 主アクションの確定（追加・保存など）: `h-12 rounded-full bg-[#0EA5E9] text-base font-semibold text-white shadow-[0_4px_14px_rgba(14,165,233,0.25)] hover:bg-[#0284C7]`
  - 破壊的な確定（削除など）: `h-12 rounded-full bg-[#ba1a1a] text-base font-semibold text-white hover:bg-[#93000a]`

### Git / ブランチ命名

Issue に紐づく作業では、ブランチ名を `<プレフィックス>/#<issue番号>_<短い説明>` の形式にする。

プレフィックスは作業内容に応じて使い分ける（よく使われるもの）:

| プレフィックス | 用途                                                 |
| -------------- | ---------------------------------------------------- |
| `feature`      | 新機能の追加                                         |
| `fix`          | バグ修正                                             |
| `hotfix`       | 本番向けの緊急修正                                   |
| `refactor`     | 挙動を変えずに内部構造を整理・改善                   |
| `chore`        | ビルド設定・依存関係・雑務などプロダクト機能外の変更 |
| `docs`         | ドキュメントのみの変更                               |
| `test`         | テストの追加・修正                                   |
| `ci`           | CI/CD 設定の変更                                     |

例:

- `feature/#1_sample_branch`
- `fix/#12_login_redirect`
- `docs/#3_update_agents_md`

### Git / ファイルのリネーム・移動

ファイルやディレクトリのリネーム・移動は、履歴を引き継ぐために `git mv` を使う（通常の削除＋新規作成や OS の `mv` のみは避ける）。

### Git / コミットのタイミング

ソースコードの修正がある場合、ユーザーから指示があるまでコミットしない（ユーザーが動作確認してから指示する）。

### Git / バージョンアップ（マージ前）

その PR に**ソースコードの変更**（`src/` などアプリ本体の変更。ドキュメントのみ・CI設定のみなどは対象外）がある場合は、PR 作成時にはバージョンを上げない。マージの承認を得た後に、PR のブランチへ `main` を取り込んでからバージョンアップを行い、CI の成功を待ってからマージする。バージョンコミットは PR のブランチに乗せる。1つの依頼を複数の PR に分けるときは、上げる PR が異なる（下の該当項目に従う）。

- マージ方式は merge commit が前提。squash / rebase だと tag が `main` に含まれないコミットを指すため使わない
- マージの承認は、このバージョンコミットの指示も兼ねる（「Git / コミットのタイミング」の例外）
- マージは1件ずつ行う。複数の PR を続けて出すときは、1件をマージしてから次の PR の手順を始める
- 1つの依頼を複数の PR に分けて進めるとき（`dev-team` で複数の Issue を進めるときを含む）は、**最後にマージする PR で1回だけ**上げる。それより前の PR は、バージョンを上げずに、CI の成功を待ち、確認したコミットを `--match-head-commit` に指定してマージする
  - いずれかの PR にソースコードの変更があれば上げる。最後の PR にソースコードの変更がなくても、その PR で上げる
  - 種別は、まとめた PR の中で最も大きいものにする（1件でも新機能があれば `minor`）
  - 一部の PR が保留（判断待ちや後日対応）になったら、待たずに、その時点でマージできる最後の PR で上げる。保留した PR は、後でマージするときに改めて上げる
  - 保留や取りやめで上げる PR が残らず、マージ済みのソースコードの変更がある場合は、バージョンだけを上げる PR を作る。この PR に限り、ユーザーの承認を得てから、`main` から切ったブランチでバージョンを上げて push し、そのあとで PR を作る

下の手順は、バージョンを上げる PR で行う。

```bash
# 1. PR のブランチで main を取り込む（衝突したら解消してコミットする。衝突中は pnpm version が失敗する）
git fetch origin
git merge origin/main

# 2. バージョンを上げる。minor / patch はエージェントが判断する（メジャーは個別指示があるときのみ）
pnpm version patch   # または pnpm version minor

# 3. 先にブランチを push し、成功してから tag を push する（tag だけが残るのを防ぐ）
git push
git push origin vX.Y.Z

# 4. CI（必須チェック check）の成功を待つ。成功後、上げたコミットを指定してマージする
gh pr merge <PR番号> --merge --match-head-commit <バージョンコミットのSHA>
```

- 手順 1 から 4 の間に `origin/main` が進んだ場合は、バージョンが重なるおそれがある。tag を `git push origin :refs/tags/vX.Y.Z` と `git tag -d vX.Y.Z` で消し、バージョンコミットを取り消してから手順 1 をやり直す（force push はしない。取り消しは `git revert` で行う）。PR をマージせずに閉じるときも、push 済みの tag は消す

判断の目安:

| 種別    | 使うとき                                               |
| ------- | ------------------------------------------------------ |
| `patch` | バグ修正、小さな改善、リファクタなど                   |
| `minor` | ユーザー向けの新機能・挙動の追加など                   |
| `major` | **行わない**（ユーザーから個別に指示があった場合のみ） |

- `pnpm version` は `package.json` の更新・コミット・tag 作成を行う。バージョンコミットは PR のブランチに乗せる
- 先に `main` を取り込むのは、ほかの PR が先にバージョンを上げていても、バージョンが重なりにくくするため（完全には防げないので、上のとおりマージ直前の確認をする）
- tag の push（`git push origin vX.Y.Z`）を忘れない
- ドキュメントのみ・依存の自動更新のみなど、ソースコード変更がない PR ではバージョンアップしない（複数の PR をまとめて最後に上げる場合を除く）

---

## チェックリスト

### コード修正後

```bash
mise run build      # ビルドエラーがないことを確認
mise run lint       # Lint 警告・エラーがなく、整形済みであることを確認
mise run typecheck  # テストファイルを含めて型エラーがないことを確認
mise run test       # テストが通ることを確認（CI の test ジョブと同じ）
mise run coverage   # テストを作成・変更したとき。未実行の行と分岐を確認し、テストを足さない箇所は理由とともに報告する
```

警告を残したままにしない。

### DB（マイグレーション）修正後

```bash
# マイグレーションをローカルに適用する。ローカルのデータがすべて消えるため、実行前にユーザーへ確認する
# 適用しないと、以降の検査が古いスキーマを相手に成功してしまう
pnpm exec supabase db reset
pnpm seed-users    # db reset で消えた許可ユーザーを再作成する

pnpm gen-types     # 型定義を生成し、差分があればマイグレーションと一緒にコミットする
mise run db:check  # splinter の警告がなく、型定義がマイグレーションと一致することを確認（CI と同じ）
```

警告を残したままにしない。

### マージ前（ソースコード変更がある場合、複数の PR に分けた作業の最後の PR）

PR 作成時にはバージョンを上げない。マージの承認を得た後に、「Git / バージョンアップ（マージ前）」の手順（main の取り込み、`pnpm version`、ブランチと tag の push、CI の成功待ち、`--match-head-commit` 付きのマージ）に従う。バージョンアップのコミット・tag を当該 PR に含めること。1つの依頼を複数の PR に分けたときは、最後にマージする PR にだけ含める。

---

## 注意事項

- **`splinter` の実行について**: `supabase db advisors --local` は古いバンドル版 splinter を使うため一部警告が拾えない。`pnpm splinter` を使うこと（詳細は `docs/knowledge/splinter.md`）
- **マイグレーション変更時**: `pnpm exec supabase db reset` でローカルに再適用する。リモートへは `main` へのマージ後に `db-deploy.yml` が承認を経て反映するため、手元から `supabase db push` を実行しない
- **`shared/types/database.ts`**: Supabase CLIの型生成コマンド（`supabase gen types typescript`）の出力先として想定。手動編集しない
- **ローカル認証**: Google OAuth 用の `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` が `.env` に必要。`db reset` 後は `pnpm seed-users` で許可ユーザーを再作成する
