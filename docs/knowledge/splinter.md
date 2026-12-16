# splinterについて

コマンドラインでsplinterを実行するには、本来は`supabase db advisors --local`で良い。
しかし現在(2026/9/15)のところ、supabase-cli経由のsplinterでは拾えない警告が存在する。（利用しているsplinterが古い？）
そこで、splinterのGithubリポジトリより、SQLを取得してpsqlで直接実行する形にしている。
（スクリプト詳細はpackage.jsonのscripts.splinterを参照）

取得元はコミットSHAで固定している（`scripts/check-splinter.sh`の`SPLINTER_REF`）。結果を再現でき、上流の変更で意図しないSQLが実行されないようにするため。
固定したSHAはDependabotでは更新されない。上流の新しいlintを取り込むときは、splinterの差分を確認したうえで、手動で`SPLINTER_REF`を差し替える。
