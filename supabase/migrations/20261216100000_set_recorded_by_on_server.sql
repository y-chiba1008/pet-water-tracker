-- 記録者（*_recorded_by）をクライアントから受け取らず、DB 側で auth.uid() に設定する。
-- 許可済みのユーザーが、別のユーザーの名前で記録することを防ぐ。
--
-- - 列の既定値を auth.uid() にし、クライアントは値を渡さなくてよくする
-- - BEFORE トリガーで、クライアントが値を渡しても auth.uid() で上書きする
-- - auth.uid() が NULL（service role や管理操作など、JWT を伴わない接続）のときは、渡された値をそのまま使う
-- - RPC complete_cycle_and_start_next は引数 p_recorded_by を廃止し、トリガーに任せる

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

-- RPC から p_recorded_by を除く。引数が変わるため、旧関数を削除して作り直す。
drop function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer, uuid
);

create function public.complete_cycle_and_start_next(
  p_active_record_id uuid,
  p_end_time timestamptz,
  p_end_amount_ml integer,
  p_start_time timestamptz,
  p_start_amount_ml integer
)
returns public.bowl_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bowl_id uuid;
  v_started public.bowl_records;
begin
  -- 記録者（end_recorded_by / start_recorded_by）は bowl_records のトリガーが auth.uid() で設定する。
  -- end_recorded_by は列単位の UPDATE 権限の対象のため、end_time の更新と同時にトリガーが埋める。
  -- end_time is null を条件にし、終了済みの記録を上書きしない。
  update public.bowl_records
  set
    end_time = p_end_time,
    end_amount_ml = p_end_amount_ml
  where id = p_active_record_id
    and end_time is null
  returning bowl_id into v_bowl_id;

  if v_bowl_id is null then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record is already completed',
      detail = 'The active cycle was completed by another request.';
  end if;

  insert into public.bowl_records (bowl_id, start_time, start_amount_ml)
  values (v_bowl_id, p_start_time, p_start_amount_ml)
  returning * into v_started;

  return v_started;
end;
$$;

revoke all on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer
) from public, anon;
grant execute on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer
) to authenticated;
