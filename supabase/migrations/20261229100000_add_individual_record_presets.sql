-- 個別記録の名前付きプリセット（docs/v2/design.md の 2.1）。
-- 新しいテーブルを足すだけで、既存の画面の動作は変わらないため、画面より先に本番へ適用する。

create table public.individual_record_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount_ml integer not null,
  -- 並び順（作成順）に使う
  created_at timestamptz not null default now(),
  constraint individual_record_presets_name_length
    check (char_length(name) between 1 and 20),
  -- 空白だけの名前は、名前が無いのと同じため拒否する
  constraint individual_record_presets_name_not_blank
    check (name ~ '[^[:space:]]'),
  constraint individual_record_presets_amount_ml_range
    check (amount_ml between 1 and 500)
);

alter table public.individual_record_presets enable row level security;

create policy "individual_record_presets_select" on public.individual_record_presets
  for select to authenticated
  using (private.is_authorized((select auth.uid())));

create policy "individual_record_presets_insert" on public.individual_record_presets
  for insert to authenticated
  with check (private.is_authorized((select auth.uid())));

create policy "individual_record_presets_update" on public.individual_record_presets
  for update to authenticated
  using (private.is_authorized((select auth.uid())))
  with check (private.is_authorized((select auth.uid())));

create policy "individual_record_presets_delete" on public.individual_record_presets
  for delete to authenticated
  using (private.is_authorized((select auth.uid())));

-- 既定で付く権限（TRUNCATE など）を残さないよう、いったんすべて外してから必要なものだけを付ける。
-- UPDATE できる列は name と amount_ml に限る。
revoke all on table public.individual_record_presets from anon, authenticated;
grant select, insert, delete on table public.individual_record_presets to authenticated;
grant update (name, amount_ml) on table public.individual_record_presets to authenticated;

-- 登録数の上限（全体で20件）。超える INSERT は SQLSTATE 'PT409'（HTTP 409）で拒否する。
-- 同時に追加すると、互いの未コミットの行が数えられず上限を超えるため、
-- アドバイザリロックをトランザクションの終了まで保持して順番に処理する。
-- ロックを取った後の count は新しいスナップショットを使うため（READ COMMITTED）、先行した追加が見える。
create function public.reject_preset_over_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('public.individual_record_presets', 0));

  if (select count(*) from public.individual_record_presets) >= 20 then
    raise exception using
      errcode = 'PT409',
      message = 'preset limit reached',
      detail = 'Up to 20 presets can be registered.';
  end if;

  return new;
end;
$$;

-- トリガー関数は RPC として呼ばせない
revoke all on function public.reject_preset_over_limit()
  from public, anon, authenticated;

create trigger individual_record_presets_reject_over_limit
  before insert on public.individual_record_presets
  for each row
  execute function public.reject_preset_over_limit();
