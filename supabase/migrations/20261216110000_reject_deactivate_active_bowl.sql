-- 進行中サイクル（end_time が NULL の bowl_records）がある水皿の論理削除（is_active を false にする更新）を拒否する。
-- 削除すると、そのサイクルは終了を記録できないまま残り、飲水量が集計されないため。
-- 先に終了を記録してから削除する運用とする。
--
-- アプリ側でも削除を案内しているが、画面が古い場合や同時操作に備えて DB でも拒否する。
-- SQLSTATE 'PT409'（PostgREST が HTTP 409 として返す）で失敗させる。
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
create or replace function public.reject_deactivate_bowl_with_active_cycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.is_active and not new.is_active and exists (
    select 1
    from public.bowl_records
    where bowl_id = new.id
      and end_time is null
  ) then
    raise exception using
      errcode = 'PT409',
      message = 'bowl has an active cycle',
      detail = 'Complete the active cycle before deleting the bowl.';
  end if;

  return new;
end;
$$;

revoke all on function public.reject_deactivate_bowl_with_active_cycle() from public, anon;

create trigger bowls_reject_deactivate_with_active_cycle
  before update of is_active on public.bowls
  for each row
  execute function public.reject_deactivate_bowl_with_active_cycle();
