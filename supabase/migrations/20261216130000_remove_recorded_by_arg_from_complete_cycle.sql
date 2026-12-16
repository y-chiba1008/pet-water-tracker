-- RPC complete_cycle_and_start_next から引数 p_recorded_by を削除する。
-- 記録者はトリガー bowl_records_set_recorded_by が auth.uid() で設定するため、引数は不要になった
-- （#119 で互換のために残していたもの）。
--
-- 引数の数が変わるため、旧シグネチャを drop して作り直し、権限を設定し直す。
-- 旧フロントエンドは p_recorded_by を渡すため、このマイグレーションの適用後は交換の保存が失敗する。
-- 新しいフロントエンドを先に反映してから適用すること。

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
  -- end_time is null を条件にし、終了済みの記録を上書きしない。
  -- 同時に交換した場合、後から来た側は行ロックの解放後に条件を再評価して0件になる。
  -- end_recorded_by は、終了を追記したときにトリガーが auth.uid() で設定する。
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

  -- start_recorded_by は列の既定値とトリガーが auth.uid() で設定する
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
