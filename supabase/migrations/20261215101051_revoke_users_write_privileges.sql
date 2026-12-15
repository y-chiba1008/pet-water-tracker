-- public.users は private.is_authorized が参照する認可の元になる表のため、
-- API（anon / authenticated）からの書き込みを禁止し、authenticated の SELECT だけを許可する。
-- レコードの作成はトリガー on_auth_user_created（SECURITY DEFINER）が行うため、
-- アプリからの書き込みは不要。
-- 将来更新が必要になった場合は、自分の行（id = (select auth.uid())）に限定したポリシーを追加する。

drop policy if exists "users_insert" on public.users;
drop policy if exists "users_update" on public.users;

-- 既定で付く DELETE / TRUNCATE なども残さないよう、いったんすべて外してから SELECT だけを付け直す。
revoke all on table public.users from anon, authenticated;
grant select on table public.users to authenticated;
