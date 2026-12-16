-- 進行中サイクル（end_time が NULL の bowl_records）がある水皿の論理削除（is_active を false にする更新）を拒否する。
-- 削除すると、そのサイクルは終了を記録できないまま残り、飲水量が集計されないため。
-- 先に終了を記録してから削除する運用とする。
--
-- アプリ側でも削除を案内しているが、画面が古い場合や同時操作に備えて DB でも拒否する。
-- SQLSTATE 'PT409'（PostgREST が HTTP 409 として返す）で失敗させる。
-- SECURITY INVOKER のため、呼び出したユーザーの権限と RLS がそのまま適用される。
--
-- 同時操作の扱い:
-- bowl_records の INSERT は bowls 行に KEY SHARE ロックを取り、is_active の UPDATE は
-- FOR NO KEY UPDATE を取るため、そのままでは互いに待たず、削除とサイクル開始が両方通ってしまう。
-- そこで、削除側は bowls 行を FOR UPDATE でロックしてから進行中サイクルを調べ、
-- 開始側は bowls 行を FOR SHARE でロックして有効な水皿であることを確認する。
create or replace function public.reject_deactivate_bowl_with_active_cycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.is_active and not new.is_active then
    -- 進行中の開始（FOR SHARE）の完了を待ってから、最新の状態で調べる
    perform 1 from public.bowls where id = new.id for update;

    if exists (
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
  end if;

  return new;
end;
$$;

-- トリガー関数は RPC として呼ばせない
revoke all on function public.reject_deactivate_bowl_with_active_cycle()
  from public, anon, authenticated;

drop trigger if exists bowls_reject_deactivate_with_active_cycle on public.bowls;
create trigger bowls_reject_deactivate_with_active_cycle
  before update of is_active on public.bowls
  for each row
  execute function public.reject_deactivate_bowl_with_active_cycle();

-- 削除済みの水皿に、サイクルを開始させない。
-- 削除と同時に開始した場合も、bowls 行の FOR SHARE ロックで削除側と順序づけられる。
create or replace function public.require_active_bowl_for_cycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1 from public.bowls where id = new.bowl_id and is_active for share;

  if not found then
    raise exception using
      errcode = 'PT409',
      message = 'bowl is not active',
      detail = 'A cycle cannot be started on a deleted bowl.';
  end if;

  return new;
end;
$$;

revoke all on function public.require_active_bowl_for_cycle()
  from public, anon, authenticated;

drop trigger if exists bowl_records_require_active_bowl on public.bowl_records;
create trigger bowl_records_require_active_bowl
  before insert on public.bowl_records
  for each row
  execute function public.require_active_bowl_for_cycle();
