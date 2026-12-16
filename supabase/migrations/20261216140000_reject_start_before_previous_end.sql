-- 同じ水皿の完了済みサイクルの終了時刻より前に、新しいサイクルを開始させない
-- （同じ水皿の最も遅い end_time 以降の時刻でしか開始できない）。
-- 画面の状態が古いと、ほかの人が記録した終了時刻を知らないまま、その前の時刻で開始できてしまうため、
-- クライアントの検証に頼らず DB で拒否する。
--
-- SQLSTATE 'PT409'（PostgREST が HTTP 409 として返す）で失敗させる。アプリ側では、
-- ほかの人が先に記録した競合として扱い、記録を読み直させる。
-- 過去の記録の終了時刻が原因のときも同じ扱いになる。
-- 水皿の交換（complete_cycle_and_start_next）は、終了と開始に同じ時刻を使うため、境界（等しい）は許可する。
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
--
-- 同時操作の扱い:
-- BEFORE INSERT で調べると、別の人が同じ水皿の進行中サイクルを終了している最中（未コミット）の終了時刻が見えず、
-- 検査をすり抜ける。その後、INSERT は進行中サイクルの部分ユニークインデックス（bowl_records_active_cycle_idx）で
-- 相手のコミットを待ち、コミット後に成功してしまう。
-- そこで AFTER INSERT で調べる。INSERT がユニークインデックスの待ちを終えた後に検査するため、
-- コミット済みの終了時刻が見える（READ COMMITTED では、トリガー内のクエリが毎回新しいスナップショットを使う）。
-- 拒否すると INSERT ごとロールバックされる。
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
      and id <> new.id
      and end_time > new.start_time
  ) then
    raise exception using
      errcode = 'PT409',
      message = 'start time is before the previous end time',
      detail = 'A cycle cannot start before the end time of a completed cycle of the same bowl.';
  end if;

  return null;
end;
$$;

-- トリガー関数は RPC として呼ばせない
revoke all on function public.reject_start_before_previous_end()
  from public, anon, authenticated;

drop trigger if exists bowl_records_reject_start_before_previous_end on public.bowl_records;
create trigger bowl_records_reject_start_before_previous_end
  after insert on public.bowl_records
  for each row
  execute function public.reject_start_before_previous_end();
