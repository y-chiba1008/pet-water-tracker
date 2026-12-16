-- 記録者（*_recorded_by）をクライアントから受け取らず、DB 側で auth.uid() に設定する。
-- 許可済みのユーザーが、別のユーザーの名前で記録することを防ぐ。
--
-- - 列の既定値を auth.uid() にし、クライアントは値を渡さなくてよくする
-- - BEFORE トリガーで、クライアントが値を渡しても auth.uid() で上書きする
-- - auth.uid() が NULL（service role や管理操作など、JWT を伴わない接続）のときは、渡された値をそのまま使う
-- - RPC complete_cycle_and_start_next は引数 p_recorded_by を残す（古いフロントエンドとの互換のため）。
--   渡された値は bowl_records のトリガーが auth.uid() で上書きする。引数の廃止は、本番へ適用した後に別途行う

alter table public.bowl_records
  alter column start_recorded_by set default auth.uid();
alter table public.individual_records
  alter column recorded_by set default auth.uid();

create or replace function public.set_bowl_records_recorded_by()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.start_recorded_by := coalesce((select auth.uid()), new.start_recorded_by);
    -- 完了済みの記録を直接 INSERT する場合も、終了記録者を上書きする
    if new.end_time is not null then
      new.end_recorded_by := coalesce((select auth.uid()), new.end_recorded_by);
    end if;
  elsif old.end_time is null and new.end_time is not null then
    -- 終了を追記したときだけ、終了記録者を設定する（end_* は3つそろって設定される）
    new.end_recorded_by := coalesce((select auth.uid()), new.end_recorded_by);
  else
    -- それ以外の更新（完了済みの記録の更新など）では、終了記録者を変えさせない
    new.end_recorded_by := old.end_recorded_by;
  end if;
  return new;
end;
$$;

create or replace function public.set_individual_records_recorded_by()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.recorded_by := coalesce((select auth.uid()), new.recorded_by);
  else
    -- 既存の記録を別のユーザーの名前に書き換えさせない
    new.recorded_by := old.recorded_by;
  end if;
  return new;
end;
$$;

revoke all on function public.set_bowl_records_recorded_by() from public, anon, authenticated;
revoke all on function public.set_individual_records_recorded_by() from public, anon, authenticated;

create trigger bowl_records_set_recorded_by
  before insert or update on public.bowl_records
  for each row execute function public.set_bowl_records_recorded_by();

create trigger individual_records_set_recorded_by
  before insert or update on public.individual_records
  for each row execute function public.set_individual_records_recorded_by();
