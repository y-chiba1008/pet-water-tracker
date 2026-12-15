-- 水皿の交換（進行中サイクルの終了＋新しいサイクルの開始）を1つのトランザクションで行う。
-- 別々のリクエストで送ると、開始に失敗したときに終了だけが保存されるため、関数にまとめる。
--
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
-- bowl_records への書き込みは、終了記録の列（end_time / end_amount_ml / end_recorded_by）の UPDATE と、
-- 新しいサイクルの INSERT だけにする（UPDATE を end_* 列に限定する列単位の権限の下でも動くように）。
--
-- 終了しようとした記録がすでに終了済み、または存在しない（見えない）場合は、
-- SQLSTATE 'PT409'（PostgREST が HTTP 409 として返す）で失敗させる。
-- 他の人が先に記録した競合として、アプリ側で文言を出し分ける。
create or replace function public.complete_cycle_and_start_next(
  p_active_record_id uuid,
  p_end_time timestamptz,
  p_end_amount_ml integer,
  p_start_time timestamptz,
  p_start_amount_ml integer,
  p_recorded_by uuid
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
  update public.bowl_records
  set
    end_time = p_end_time,
    end_amount_ml = p_end_amount_ml,
    end_recorded_by = p_recorded_by
  where id = p_active_record_id
    and end_time is null
  returning bowl_id into v_bowl_id;

  if v_bowl_id is null then
    raise exception using
      errcode = 'PT409',
      message = 'bowl record is already completed',
      detail = 'The active cycle was completed by another request.';
  end if;

  insert into public.bowl_records (bowl_id, start_time, start_amount_ml, start_recorded_by)
  values (v_bowl_id, p_start_time, p_start_amount_ml, p_recorded_by)
  returning * into v_started;

  return v_started;
end;
$$;

revoke all on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer, uuid
) from public, anon;
grant execute on function public.complete_cycle_and_start_next(
  uuid, timestamptz, integer, timestamptz, integer, uuid
) to authenticated;
