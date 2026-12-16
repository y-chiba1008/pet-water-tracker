#!/usr/bin/env bash
# splinter（DB lint）を実行して結果を判定する。
# ※ supabase-cli のバンドル版は古いため、GitHub の splinter リポジトリから、コミット SHA を固定して SQL を取得して実行している
#
# 失敗とみなす条件:
#   - レベルが WARN / ERROR の指摘（カテゴリ問わず）
#   - SECURITY カテゴリの指摘（INFO であっても許容しない）
set -euo pipefail

# 結果を再現でき、上流の変更で任意の SQL が実行されないよう、コミット SHA で固定する。
# 更新するときは、差分を確認したうえでこの SHA を差し替える。
SPLINTER_REF='cc529aa9d3eeffd2e64576c7591e60b22abd205c'
SPLINTER_URL="https://raw.githubusercontent.com/supabase/splinter/${SPLINTER_REF}/splinter.sql"

DB_URL="$(supabase status -o env | grep '^DB_URL=' | cut -d= -f2- | tr -d '"')"

# -A -t -q でヘッダ・行数フッタ・コマンドタグを抑止し、タブ区切りの結果行だけを得る
# 列: name, title, level, facing, categories, description, detail, remediation, metadata, cache_key
# curl の失敗と SQL の実行エラーを検査の通過にしないよう、--fail と ON_ERROR_STOP を付ける（pipefail で全体が失敗する）
if ! rows="$(curl -fsSL "$SPLINTER_URL" | psql "$DB_URL" -v ON_ERROR_STOP=1 -A -F $'\t' -t -q)"; then
  echo "::error::splinter の取得または実行に失敗しました（${SPLINTER_URL}）" >&2
  exit 1
fi

if [ -z "$rows" ]; then
  echo "splinter: 指摘なし"
  exit 0
fi

echo "splinter の指摘一覧:"
printf '%s\n' "$rows" | awk -F'\t' '{ print $3, $5, $1 }' | sort | uniq -c

blocking="$(printf '%s\n' "$rows" | awk -F'\t' '$3 == "WARN" || $3 == "ERROR" || $5 ~ /SECURITY/')"

if [ -n "$blocking" ]; then
  count="$(printf '%s\n' "$blocking" | wc -l | tr -d ' ')"
  echo "::error::splinter で許容できない指摘が ${count} 件検出されました（WARN / ERROR、または SECURITY カテゴリ）"
  printf '%s\n' "$blocking" | awk -F'\t' '{ print "- [" $3 "][" $5 "] " $1 ": " $7 }'
  exit 1
fi

echo "splinter: SECURITY 以外の INFO のみのため通過"
