-- 記録の修正・削除・取り消しのための DB の変更（docs/v2/design.md の 2.2〜2.4）。
-- 既存の画面はこのマイグレーションの適用後も動くため、画面より先に本番へ適用する。

-- 1. 削除と、開始の列の更新を許可する
create policy "bowl_records_delete" on public.bowl_records
  for delete to authenticated
  using (private.is_authorized((select auth.uid())));

create policy "individual_records_delete" on public.individual_records
  for delete to authenticated
  using (private.is_authorized((select auth.uid())));

grant delete on table public.bowl_records to authenticated;
grant delete on table public.individual_records to authenticated;

-- start_* を API から直接更新すると期間の重なりの検査を避けられるが、利用者は登録済みの2名だけで、
-- アプリは必ず DB 関数を使うため許容する。新規登録（#8）を始めるときに見直す。
grant update (start_time, start_amount_ml) on table public.bowl_records to authenticated;

-- 2. 記録者のトリガー。終了を取り消したときは end_recorded_by も NULL にする
--    （残すと bowl_records_end_columns_consistent に違反する）。start_recorded_by は UPDATE で変えさせない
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
    return new;
  end if;

  new.start_recorded_by := old.start_recorded_by;
  if new.end_time is null then
    new.end_recorded_by := null;
  elsif old.end_time is null then
    -- 終了を追記したときだけ、終了記録者を設定する（end_* は3つそろって設定される）
    new.end_recorded_by := coalesce((select auth.uid()), new.end_recorded_by);
  else
    -- 完了済みの記録の更新では、終了記録者を変えさせない
    new.end_recorded_by := old.end_recorded_by;
  end if;
  return new;
end;
$$;

-- 3. DB 関数
-- どの関数も、最初に bowls の行を FOR UPDATE でロックする。新しいサイクルの開始（FOR SHARE）や
-- ほかの関数と順番に処理し、ロックの順番を揃えてデッドロックを防ぐため。
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
-- SQLSTATE 'PT409' / 'PT422' / 'PT400' は、PostgREST が同じ番号の HTTP ステータスで返す。

-- 水皿記録の修正。NULL の引数は「変更しない」。時刻を変えると、つながっている記録の時刻も変える
create function public.update_bowl_record(
  p_id uuid,
  p_expected_updated_at timestamptz,
  p_start_time timestamptz default null,
  p_start_amount_ml integer default null,
  p_end_time timestamptz default null,
  p_end_amount_ml integer default null
)
returns public.bowl_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bowl_id uuid;
  v_old public.bowl_records;
  v_updated public.bowl_records;
  v_start_time timestamptz;
  v_end_time timestamptz;
  v_start_changed boolean;
  v_end_changed boolean;
  v_zero_length boolean;
  v_linked jsonb;
  v_retimed_ids uuid[];
begin
  select bowl_id into v_bowl_id from public.bowl_records where id = p_id;
  perform 1 from public.bowls where id = v_bowl_id for update;

  select * into v_old from public.bowl_records where id = p_id for update;
  if not found or v_old.updated_at is distinct from p_expected_updated_at then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record was changed',
      detail = 'The record was changed or deleted by another request.';
  end if;

  if v_old.end_time is null and (p_end_time is not null or p_end_amount_ml is not null) then
    raise exception using
      errcode = 'PT400',
      message = 'cannot set end values on an active cycle';
  end if;

  v_start_time := coalesce(p_start_time, v_old.start_time);
  v_end_time := coalesce(p_end_time, v_old.end_time);
  v_start_changed := v_start_time is distinct from v_old.start_time;
  v_end_changed := v_end_time is distinct from v_old.end_time;
  -- 設置中の記録は、長さが0より長いものとして扱う
  v_zero_length := coalesce(v_old.end_time = v_old.start_time, false);

  if (v_start_changed and v_start_time > now()) or (v_end_changed and v_end_time > now()) then
    raise exception using
      errcode = 'PT400',
      message = 'time is in the future';
  end if;

  -- つながっている可能性のある記録をロックしてから、変更後の時刻を求める
  perform 1
  from public.bowl_records
  where bowl_id = v_bowl_id
    and id <> p_id
    and (
      start_time in (v_old.start_time, v_old.end_time)
      or end_time in (v_old.start_time, v_old.end_time)
    )
  for update;

  -- 長さが0より長い記録: 変更前の時刻と等しい start_time / end_time をすべて動かす。
  -- 長さ0の記録: 開始の変更は前の記録の終了だけ、終了の変更は次の記録の開始だけを動かし、
  -- 同じ時刻にあるほかの長さ0の記録は動かさない
  select
    coalesce(
      jsonb_agg(
        jsonb_build_object('id', c.id, 'start_time', c.new_start, 'end_time', c.new_end)
      ),
      '[]'::jsonb
    )
  into v_linked
  from (
    select
      r.id,
      r.start_time,
      r.end_time,
      case
        when v_zero_length then
          case
            when v_end_changed and r.start_time = v_old.end_time
              and r.end_time is distinct from r.start_time then v_end_time
            else r.start_time
          end
        when v_start_changed and r.start_time = v_old.start_time then v_start_time
        when v_end_changed and r.start_time = v_old.end_time then v_end_time
        else r.start_time
      end as new_start,
      case
        when v_zero_length then
          case
            when v_start_changed and r.end_time = v_old.start_time
              and r.end_time is distinct from r.start_time then v_start_time
            else r.end_time
          end
        when v_start_changed and r.end_time = v_old.start_time then v_start_time
        when v_end_changed and r.end_time = v_old.end_time then v_end_time
        else r.end_time
      end as new_end
    from public.bowl_records as r
    where r.bowl_id = v_bowl_id
      and r.id <> p_id
  ) as c
  where c.new_start is distinct from c.start_time
    or c.new_end is distinct from c.end_time;

  -- CHECK 制約の違反（23514）では画面に理由を出せないため、更新の前に拒否する
  if exists (
    select 1
    from jsonb_to_recordset(v_linked) as l(start_time timestamptz, end_time timestamptz)
    where l.start_time > l.end_time
  ) then
    raise exception using
      errcode = 'PT422',
      message = 'bowl record periods overlap',
      detail = 'The new time passes the opposite end of a linked record.';
  end if;

  -- 対象の記録の前後関係と容量の範囲は、CHECK 制約で検査する
  update public.bowl_records
  set
    start_time = v_start_time,
    start_amount_ml = coalesce(p_start_amount_ml, start_amount_ml),
    end_time = v_end_time,
    end_amount_ml = coalesce(p_end_amount_ml, end_amount_ml)
  where id = p_id
  returning * into v_updated;

  update public.bowl_records as r
  set
    start_time = l.start_time,
    end_time = l.end_time
  from jsonb_to_recordset(v_linked) as l(id uuid, start_time timestamptz, end_time timestamptz)
  where r.id = l.id;

  select coalesce(array_agg(l.id), '{}')
  into v_retimed_ids
  from jsonb_to_recordset(v_linked) as l(id uuid);

  if v_start_changed or v_end_changed then
    v_retimed_ids := v_retimed_ids || p_id;
  end if;

  -- 時刻を変えた記録だけを検査する（過去のデータに重なりがあっても、容量は直せるようにする）。
  -- 設置中の記録は終了が無限に先の期間とし、境目の時刻が等しいのは重なりとみなさない
  if exists (
    select 1
    from public.bowl_records as r
    join public.bowl_records as o on o.bowl_id = r.bowl_id and o.id <> r.id
    where r.id = any (v_retimed_ids)
      and r.start_time < coalesce(o.end_time, 'infinity'::timestamptz)
      and o.start_time < coalesce(r.end_time, 'infinity'::timestamptz)
  ) then
    raise exception using
      errcode = 'PT422',
      message = 'bowl record periods overlap',
      detail = 'The new time overlaps another record of the same bowl.';
  end if;

  return v_updated;
end;
$$;

-- 交換の取り消し。設置中の記録を削除し、前の記録を設置中に戻す
create function public.undo_bowl_exchange(
  p_active_record_id uuid,
  p_expected_updated_at timestamptz
)
returns public.bowl_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bowl_id uuid;
  v_active public.bowl_records;
  v_previous_id uuid;
  v_reopened public.bowl_records;
begin
  select bowl_id into v_bowl_id from public.bowl_records where id = p_active_record_id;
  perform 1 from public.bowls where id = v_bowl_id for update;

  select * into v_active from public.bowl_records where id = p_active_record_id for update;
  if not found
    or v_active.end_time is not null
    or v_active.updated_at is distinct from p_expected_updated_at
  then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record was changed',
      detail = 'The record was changed or deleted by another request.';
  end if;

  select id into v_previous_id
  from public.bowl_records
  where bowl_id = v_active.bowl_id
    and id <> v_active.id
    and end_time = v_active.start_time
  order by start_time desc, created_at desc
  limit 1
  for update;

  if v_previous_id is null then
    raise exception using
      errcode = 'PT409',
      message = 'previous bowl record is not found';
  end if;

  -- 逆の順番では、設置中を1件に限るユニークインデックスに違反する
  delete from public.bowl_records where id = v_active.id;

  update public.bowl_records
  set
    end_time = null,
    end_amount_ml = null
  where id = v_previous_id
  returning * into v_reopened;

  return v_reopened;
end;
$$;

-- 終了の取り消し。水皿の最新の終了済みの記録を設置中に戻す
create function public.reopen_bowl_record(
  p_id uuid,
  p_expected_updated_at timestamptz
)
returns public.bowl_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bowl_id uuid;
  v_bowl_is_active boolean;
  v_target public.bowl_records;
  v_reopened public.bowl_records;
begin
  select bowl_id into v_bowl_id from public.bowl_records where id = p_id;
  select is_active into v_bowl_is_active from public.bowls where id = v_bowl_id for update;

  select * into v_target from public.bowl_records where id = p_id for update;
  if not found or v_target.updated_at is distinct from p_expected_updated_at then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record was changed',
      detail = 'The record was changed or deleted by another request.';
  end if;

  if not v_bowl_is_active then
    raise exception using
      errcode = 'PT409',
      message = 'bowl is not active';
  end if;

  if exists (
    select 1 from public.bowl_records where bowl_id = v_bowl_id and end_time is null
  ) then
    raise exception using
      errcode = 'PT409',
      message = 'bowl has an active cycle';
  end if;

  -- 終了時刻が同じ記録（長さ0など）は、開始時刻、作成日時の順で新しいものを最新とする
  if exists (
    select 1
    from public.bowl_records
    where bowl_id = v_bowl_id
      and (end_time, start_time, created_at)
        > (v_target.end_time, v_target.start_time, v_target.created_at)
  ) then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record is not the latest';
  end if;

  update public.bowl_records
  set
    end_time = null,
    end_amount_ml = null
  where id = p_id
  returning * into v_reopened;

  return v_reopened;
end;
$$;

-- 交換。最初に bowls をロックし、引数 p_expected_updated_at を加える。
-- 引数の数が変わるため、drop して作り直す。既定値があるため、既存の画面は5引数のまま呼べる。
drop function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer
);

create function public.complete_cycle_and_start_next(
  p_active_record_id uuid,
  p_end_time timestamptz,
  p_end_amount_ml integer,
  p_start_time timestamptz,
  p_start_amount_ml integer,
  p_expected_updated_at timestamptz default null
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
  select bowl_id into v_bowl_id from public.bowl_records where id = p_active_record_id;
  perform 1 from public.bowls where id = v_bowl_id for update;

  -- end_time is null を条件にし、終了済みの記録を上書きしない。
  -- end_recorded_by は、終了を追記したときにトリガーが auth.uid() で設定する。
  update public.bowl_records
  set
    end_time = p_end_time,
    end_amount_ml = p_end_amount_ml
  where id = p_active_record_id
    and end_time is null
    and (p_expected_updated_at is null or updated_at = p_expected_updated_at)
  returning bowl_id into v_bowl_id;

  if not found then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record was changed',
      detail = 'The active cycle was changed or completed by another request.';
  end if;

  -- start_recorded_by は列の既定値とトリガーが auth.uid() で設定する
  insert into public.bowl_records (bowl_id, start_time, start_amount_ml)
  values (v_bowl_id, p_start_time, p_start_amount_ml)
  returning * into v_started;

  return v_started;
end;
$$;

revoke all on function public.update_bowl_record(
  uuid, timestamptz, timestamptz, integer, timestamptz, integer
) from public, anon;
grant execute on function public.update_bowl_record(
  uuid, timestamptz, timestamptz, integer, timestamptz, integer
) to authenticated;

revoke all on function public.undo_bowl_exchange(uuid, timestamptz) from public, anon;
grant execute on function public.undo_bowl_exchange(uuid, timestamptz) to authenticated;

revoke all on function public.reopen_bowl_record(uuid, timestamptz) from public, anon;
grant execute on function public.reopen_bowl_record(uuid, timestamptz) to authenticated;

revoke all on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer, timestamptz
) from public, anon;
grant execute on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer, timestamptz
) to authenticated;
