-- 同じ水皿の直近の完了サイクルの終了時刻より前に、新しいサイクルを開始させない。
-- 画面の状態が古いと、ほかの人が記録した終了時刻を知らないまま、その前の時刻で開始できてしまうため、
-- クライアントの検証に頼らず DB で拒否する。
--
-- SQLSTATE 'PT409'（PostgREST が HTTP 409 として返す）で失敗させる。アプリ側では、
-- ほかの人が先に記録した競合として扱い、記録を読み直させる。
-- 水皿の交換（complete_cycle_and_start_next）は、終了と開始に同じ時刻を使うため、境界（等しい）は許可する。
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
--
-- 同時操作の扱い:
-- 別の人が同じ水皿のサイクルを同時に終了している場合は、このトリガーの時点でその終了が見えないことがある。
-- 同じ水皿に進行中サイクルは1件しか持てず（bowl_records_active_cycle_idx）、
-- 開始できるのは進行中サイクルが無いときだけなので、見逃しが起きる窓は終了のコミット直前に限られる。
create or replace function public.reject_start_before_previous_end()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.bowl_records
    where bowl_id = new.bowl_id
      and end_time > new.start_time
  ) then
    raise exception using
      errcode = 'PT409',
      message = 'start time is before the previous end time',
      detail = 'A cycle cannot start before the end time of the previous cycle of the same bowl.';
  end if;

  return new;
end;
$$;

-- トリガー関数は RPC として呼ばせない
revoke all on function public.reject_start_before_previous_end()
  from public, anon, authenticated;

drop trigger if exists bowl_records_reject_start_before_previous_end on public.bowl_records;
create trigger bowl_records_reject_start_before_previous_end
  before insert on public.bowl_records
  for each row
  execute function public.reject_start_before_previous_end();
