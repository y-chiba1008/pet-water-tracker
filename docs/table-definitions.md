# ペット飲水量記録アプリ テーブル定義書

対象: Supabase (PostgreSQL)
認証: Supabase Auth（Google SSO）を利用し、`auth.users` を参照する

---

## 1. users（ユーザー）

Supabase Authの `auth.users` と1:1で対応するアプリ用のユーザー情報テーブル。

| カラム名     | 型          | NULL     | 説明                                                                                 |
| ------------ | ----------- | -------- | ------------------------------------------------------------------------------------ |
| id           | uuid        | NOT NULL | 主キー。`auth.users.id` と同一の値を使用                                             |
| email        | text        | NOT NULL | メールアドレス（表示用。事前登録の照合は基本 `auth.users` 側で完結するため参照用途） |
| display_name | text        | NULL     | 表示名（任意）                                                                       |
| created_at   | timestamptz | NOT NULL | 作成日時（default: now()）                                                           |

- 主キー: `id`
- `auth.users` の作成に連動して、トリガー `on_auth_user_created` がこのテーブルへレコードを作成する（許可ユーザー2名は `pnpm seed-users` で事前に作成する）
- `display_name` は `auth.users.raw_user_meta_data` の `full_name`（無ければ `name`）を設定する。`pnpm seed-users` で作成した時点では氏名が無いため NULL で、最初の Google ログインで `raw_user_meta_data` が更新されると、トリガー `on_auth_user_metadata_updated` が反映する。空文字は氏名が無いものとして扱う。氏名が取得できない更新と、氏名が変わらない更新では、既存の `display_name` を変えない（Google の氏名が変わると、手で直した値も上書きされる）
  - `raw_user_meta_data` は、利用者が自分の分を Auth の API（`updateUser`）で書き換えられるため、自分の表示名は任意の値にできる。利用者は登録済みの2名だけのため許容する（新規登録を始めるときに見直す）

---

## 2. bowls（水皿）

| カラム名   | 型          | NULL     | 説明                                                    |
| ---------- | ----------- | -------- | ------------------------------------------------------- |
| id         | uuid        | NOT NULL | 主キー（default: gen_random_uuid()）                    |
| name       | text        | NOT NULL | 水皿の名称（例: リビング、寝室）                        |
| created_at | timestamptz | NOT NULL | 作成日時                                                |
| is_active  | boolean     | NOT NULL | 廃止フラグ（default: true）。物理削除せず論理削除で対応 |

- 主キー: `id`
- 進行中サイクル（`bowl_records.end_time IS NULL`）がある水皿は、`is_active` を false にできない（トリガー `bowls_reject_deactivate_with_active_cycle`。SQLSTATE `PT409`）。先に終了を記録する

---

## 3. bowl_records（水皿記録）

交換〜交換までの1サイクルを1レコードとして管理する。

| カラム名          | 型          | NULL     | 説明                                                                                                     |
| ----------------- | ----------- | -------- | -------------------------------------------------------------------------------------------------------- |
| id                | uuid        | NOT NULL | 主キー（default: gen_random_uuid()）                                                                     |
| bowl_id           | uuid        | NOT NULL | 対象水皿（`bowls.id` への外部キー）                                                                      |
| start_time        | timestamptz | NOT NULL | 交換直後（開始）の記録時刻                                                                               |
| start_amount_ml   | integer     | NOT NULL | 交換直後の容量（ml）                                                                                     |
| start_recorded_by | uuid        | NOT NULL | 開始記録を行ったユーザー（`users.id` への外部キー。DB が `auth.uid()` を設定する）                       |
| end_time          | timestamptz | NULL     | 次の交換直前（終了）の記録時刻。進行中サイクルはNULL                                                     |
| end_amount_ml     | integer     | NULL     | 次の交換直前の容量（ml）。進行中サイクルはNULL                                                           |
| end_recorded_by   | uuid        | NULL     | 終了記録を行ったユーザー（`users.id` への外部キー。DB が `auth.uid()` を設定する）。進行中サイクルはNULL |
| created_at        | timestamptz | NOT NULL | レコード作成日時                                                                                         |
| updated_at        | timestamptz | NOT NULL | レコード更新日時（更新のたびに設定。競合の検出に使う）                                                   |

- 主キー: `id`
- 外部キー: `bowl_id` → `bowls.id`、`start_recorded_by` / `end_recorded_by` → `users.id`
- 飲水量（アプリ側で算出、カラムとしては持たない）: `start_amount_ml - end_amount_ml`（`end_amount_ml` がNULLの間は未確定）
- 「進行中サイクル」の判定: `end_time IS NULL` のレコード
- 業務ルールとして、同一 `bowl_id` に対して `end_time IS NULL` のレコードは常に高々1件のみ存在する想定（アプリ側で保証。DB制約での強制は必須ではないが、部分インデックス等での担保も検討可）
- **部分ユニークインデックス**（データ整合性のため）:

```sql
CREATE UNIQUE INDEX bowl_records_active_cycle_idx
  ON bowl_records (bowl_id)
  WHERE end_time IS NULL;
```

同一水皿に対して進行中サイクルが同時に2件以上存在することをDB側で防止する。

- **検索用インデックス**（`bowl_records` / `individual_records`）:
  - `bowl_records_bowl_id_end_time_idx`: `(bowl_id, end_time DESC)`、`end_time IS NOT NULL` のみ。水皿ごとの最新の完了サイクルの取得用
  - `bowl_records_end_time_idx`: `(end_time)`、`end_time IS NOT NULL` のみ。期間集計と最新日時の取得用
  - `bowl_records_start_recorded_by_idx` / `bowl_records_end_recorded_by_idx`: 外部キー列
  - `individual_records_recorded_at_idx`: `(recorded_at)`。期間集計と最新日時の取得用
  - `individual_records_recorded_by_idx`: 外部キー列

- **CHECK 制約**（クライアントの検証と同じ範囲をDB側でも強制する）:
  - `bowl_records_start_amount_ml_range`: `start_amount_ml` は 0〜5000
  - `bowl_records_end_amount_ml_range`: `end_amount_ml` は 0 以上かつ `start_amount_ml` 以下
  - `bowl_records_end_time_after_start`: `end_time >= start_time`
  - `bowl_records_end_columns_consistent`: `end_time` / `end_amount_ml` / `end_recorded_by` は3つそろって NULL（進行中）か、3つそろって値がある（完了）
  - トリガー `bowl_records_reject_start_before_previous_end`: 同じ水皿の完了済みサイクルの `end_time` より前の `start_time` では、サイクルを開始できない（INSERT後に検査。等しい時刻は許可）。SQLSTATE `PT409`。画面の状態が古いまま前回の終了時刻より前の日時で開始するのを防ぐ。同時に別の人が終了している場合も、コミット済みの終了を見て拒否する。過去の記録が原因でも同じエラーになる
- **列単位の UPDATE 権限**: `authenticated` が更新できる列は `start_time` / `start_amount_ml` / `end_time` / `end_amount_ml` / `end_recorded_by` のみ（`bowl_id` や `start_recorded_by` は書き換えられない。`updated_at` はトリガーが設定する）
  - API から直接更新すると、DB 関数の期間の重なりの検査などを避けられる。また、`end_time` と `end_amount_ml` を NULL にする更新は、トリガーが `end_recorded_by` も NULL にするため成功し、`reopen_bowl_record` の検査を通らずに、削除済みの水皿の記録や最新でない記録を設置中に戻せる（同じ水皿に設置中の記録が無い場合）。利用者は登録済みの2名だけで、アプリは必ず関数を使うため許容する（新規登録を始めるときに見直す）
- **DELETE**: `authenticated` に許可する（物理削除）。前後のサイクルは変更しない

### 書き込みの方法

- 終了記録の追記（片付け）は、`end_time IS NULL` を条件にした UPDATE で行う。0件なら、他の人が先に終了した競合として扱う
- 終了済みの記録と、単独で開始した設置中の記録の削除は、`id` と `updated_at` を条件にした DELETE で行う。0件なら競合として扱う
- 修正と取り消しは複数の行を変えるため、下の「DB 関数」で行う
- 交換（終了＋次の開始）は、DB 関数 `public.complete_cycle_and_start_next` で1つのトランザクションにまとめる。開始に失敗したときに終了だけが保存されないようにするため
  - 引数: `p_active_record_id` / `p_end_time` / `p_end_amount_ml` / `p_start_time` / `p_start_amount_ml` / `p_expected_updated_at`（省略可。記録者の引数は持たず、トリガーが `auth.uid()` を設定する）。戻り値は開始した記録
  - 書き込むのは `end_*` 列の UPDATE と新しい記録の INSERT だけ
  - 終了しようとした記録がすでに終了済み、または `p_expected_updated_at` を渡して `updated_at` が違うときは、SQLSTATE `PT409`（HTTP 409）で失敗する

#### DB 関数

すべて `SECURITY INVOKER`（呼び出したユーザーの権限と RLS が適用される）、`search_path = ''` で、実行権限は `authenticated` のみ。最初に対象の水皿の `bowls` の行を `FOR UPDATE` でロックし、順番に処理する。`p_expected_updated_at` を受け取る修正・取り消しの関数は、記録が存在しないか `updated_at` が違うときに `PT409` で失敗する。

| 関数                            | 引数                                                                                                                          | 戻り値       |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `update_bowl_record`            | `p_id` / `p_expected_updated_at` / `p_start_time` / `p_start_amount_ml` / `p_end_time` / `p_end_amount_ml`（後の4つは省略可） | 更新後の記録 |
| `undo_bowl_exchange`            | `p_active_record_id` / `p_expected_updated_at`                                                                                | 設置中の記録 |
| `reopen_bowl_record`            | `p_id` / `p_expected_updated_at`                                                                                              | 設置中の記録 |
| `complete_cycle_and_start_next` | 上の「交換」を参照                                                                                                            | 開始した記録 |

- `update_bowl_record`（修正）
  - NULL（省略）の引数は変更しない。入力欄は分単位のため、触っていない時刻を送り直すと秒以下が失われ、隣とのつながりが切れる
  - 時刻を変えると、つながっている記録の時刻も同じ時刻にする。対象が0より長い場合は、同じ水皿で変更前の時刻と等しい `start_time` / `end_time` をすべて変える。対象が長さ0の場合は、開始の変更では前の記録の終了だけ、終了の変更では次の記録の開始だけを変え、同じ時刻のほかの長さ0の記録は変えない
  - `PT422`: 連動先の開始が終了より後になる、または時刻を変えた記録が同じ水皿のほかの記録と重なる（設置中の記録は終了が無限に先とする。境目が等しいのは重なりではない。時刻を変えない修正では検査しない）
  - `PT400`: 未来の時刻を指定した、または設置中の記録に終了の値を指定した
  - 対象の記録自体の前後関係と容量の範囲は CHECK 制約で検査する
- `undo_bowl_exchange`（交換の取り消し）: 設置中の記録を削除し、`end_time` がその `start_time` と等しい記録（複数あれば `start_time`、`created_at` の順で最も新しいもの）の `end_*` を NULL にする。前の記録が無ければ `PT409`
- `reopen_bowl_record`（終了の取り消し）: 対象の `end_*` を NULL にする。水皿に設置中の記録がある、最新の終了済みの記録でない（`end_time`、`start_time`、`created_at` の順で比べる）、水皿が削除済み、のいずれかは `PT409`

- **記録者はサーバー側で設定する**: `start_recorded_by` / `end_recorded_by` はトリガー `bowl_records_set_recorded_by` が `auth.uid()` で設定する。クライアントが値を渡しても上書きされる。`end_recorded_by` は終了を追記したとき（`end_time` が NULL から値になるとき）に設定し、`end_time` を NULL に戻したときは NULL にし、それ以外の UPDATE では変えさせない。`start_recorded_by` は UPDATE で変えさせない。別のユーザーの名前では記録できない（`auth.uid()` が NULL の service role などでは、渡された値を使う）。`start_recorded_by` の既定値も `auth.uid()`
- 開始時に、同じ水皿に進行中の記録がすでにある場合は、部分ユニークインデックス違反（`23505`）になる。これも競合として扱う

---

## 4. individual_records（個別記録）

| カラム名    | 型          | NULL     | 説明                                                                       |
| ----------- | ----------- | -------- | -------------------------------------------------------------------------- |
| id          | uuid        | NOT NULL | 主キー（default: gen_random_uuid()）                                       |
| recorded_at | timestamptz | NOT NULL | 飲ませた時刻                                                               |
| amount_ml   | integer     | NOT NULL | 量（ml）                                                                   |
| recorded_by | uuid        | NOT NULL | 記録したユーザー（`users.id` への外部キー。DB が `auth.uid()` を設定する） |
| created_at  | timestamptz | NOT NULL | レコード作成日時                                                           |

- 主キー: `id`
- 外部キー: `recorded_by` → `users.id`
- `recorded_by` はトリガー `individual_records_set_recorded_by` が `auth.uid()` で設定する（既定値も `auth.uid()`。INSERT で渡した値は上書きされ、UPDATE では `recorded_by` を変えさせない）
- CHECK 制約 `individual_records_amount_ml_range`: `amount_ml` は 1〜500
- 修正・削除は、`id` を条件にした UPDATE / DELETE で行う。0件なら、すでに削除されていた競合として扱う

---

## 5. individual_record_presets（個別記録のプリセット）

個別記録の量の入力を補助する、名前付きの水分量。全ユーザーで共有する。記録はプリセットを参照しない。

| カラム名   | 型          | NULL     | 説明                                                     |
| ---------- | ----------- | -------- | -------------------------------------------------------- |
| id         | uuid        | NOT NULL | 主キー（default: gen_random_uuid()）                     |
| name       | text        | NOT NULL | 名前。重複は許可する                                     |
| amount_ml  | integer     | NOT NULL | 水分量（ml）                                             |
| created_at | timestamptz | NOT NULL | 作成日時（default: now()）。画面の並び順（作成順）に使う |

- 主キー: `id`
- CHECK 制約 `individual_record_presets_name_length`: `name` は 1〜20文字
- CHECK 制約 `individual_record_presets_name_not_blank`: 空白文字だけの `name` は不可
- CHECK 制約 `individual_record_presets_amount_ml_range`: `amount_ml` は 1〜500
- **登録数の上限は全体で20件**: トリガー `individual_record_presets_reject_over_limit` が INSERT の前に件数を調べ、超える追加を SQLSTATE `PT409`（HTTP 409）で拒否する。同時に追加しても超えないように、アドバイザリロックをトランザクションの終了まで保持して順番に処理する
- **列単位の UPDATE 権限**: `authenticated` が更新できる列は `name` / `amount_ml` のみ
- **DELETE**: `authenticated` に許可する（物理削除）
- 1袋の内容量と水分の割合は保存しない（計算結果の水分量だけを保存する）

---

## 6. 日別集計について

日別の飲水量合計は集計用テーブルを持たず、アプリ側（`src/features/visualization/domain/dailySummary.ts`）でオンデマンドに算出する。規則は [v2 の要件定義書](v2/requirements.md) の 3.3.1 に従う。

- 日別の飲水量 = その日に按分された水皿記録の飲水量 + その日の `individual_records`（`recorded_at` の日付）の `amount_ml` の合計
- 水皿記録は、完了済みサイクル（`end_time IS NOT NULL`）の飲水量（`start_amount_ml - end_amount_ml`）を、`start_time` から `end_time` までを日付の境目（端末のローカル時刻の 0:00）で区切り、各日の時間の割合で按分する。進行中サイクルは含めない
  - 各日の値は整数（ml）とし、合計がサイクル全体の飲水量と一致するように最大剰余法で調整する。小数部分が同じ日は、日付が早い方を優先する
  - `start_time` と `end_time` が同じサイクルは、`end_time` の日付に全量を計上する
  - 按分の結果が 0ml の日も、サイクルがかかっていれば記録ありとして扱う
- 取得した期間の外の日の値は使わない（一部のサイクルの値しか入らないため）
- `end_amount_ml` が `start_amount_ml` より大きい異常値は 0ml として扱う（CHECK 制約で登録できないが、集計側でも負の値を足さない）

---

## 7. RLSポリシー設計

将来「家」単位の共有設定を導入する際の移行コストを抑えるため、ポリシー条件を直接各テーブルに書かず、**認可判定用のSQL関数を1つ用意し、各テーブルのポリシーはその関数を呼ぶだけにする**方針とする。

- 関数例: `is_authorized(uid uuid) returns boolean`
  - 現時点の実装: 引数のユーザーが `users` テーブルに存在すれば `true` を返すだけ（＝認証済みユーザーは無条件で許可）
- 各テーブル（`bowls` / `bowl_records` / `individual_records` / `individual_record_presets`）のRLSポリシーは、SELECT/INSERT/UPDATE（`bowl_records` / `individual_records` / `individual_record_presets` は DELETE も）いずれも `is_authorized(auth.uid())` を条件とする
- `users` は `is_authorized` が参照する認可の元になる表のため、SELECT のポリシーと GRANT のみを持つ（INSERT / UPDATE はAPIから不可。レコードの作成はトリガー `on_auth_user_created` が行う）。更新が必要になった場合は、自分の行（`id = (select auth.uid())`）に限定する
- 将来「家」概念を導入する際は、この関数の中身を「同じ `house_id` に属するか」の判定に差し替えるだけで、各テーブルのポリシー定義自体は変更不要とする想定
- `house_id` カラムの追加自体は今回のスコープでは行わず、実際に「家」機能に着手するタイミングで対応する
