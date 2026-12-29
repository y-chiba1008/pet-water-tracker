-- auth.users の氏名の更新を public.users.display_name に反映する。
-- pnpm seed-users はメールアドレスだけでユーザーを作り、氏名は最初の Google ログインで
-- auth.users.raw_user_meta_data に入る。INSERT のトリガー on_auth_user_created では反映できないため、
-- UPDATE のトリガーを追加し、登録済みのユーザーは補完する。
--
-- - 氏名は full_name、無ければ name を使う（空文字は無いものとして扱う）
-- - 氏名が取得できない場合は、既存の display_name を変えない
-- - 氏名が変わらない更新（アバターの URL だけの変化など）では、display_name を変えない

-- 作成時も空文字を氏名が無いものとして扱う（それ以外は init_schema の定義と同じ）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'full_name', ''),
      nullif(new.raw_user_meta_data ->> 'name', '')
    )
  );
  return new;
end;
$$;

create or replace function public.handle_user_metadata_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', '')
  );
  v_old_display_name text := coalesce(
    nullif(old.raw_user_meta_data ->> 'full_name', ''),
    nullif(old.raw_user_meta_data ->> 'name', '')
  );
begin
  if v_display_name is not null and v_display_name is distinct from v_old_display_name then
    update public.users
    set display_name = v_display_name
    where id = new.id
      and display_name is distinct from v_display_name;
  end if;
  return new;
end;
$$;

revoke all on function public.handle_user_metadata_updated() from public, anon, authenticated;

create trigger on_auth_user_metadata_updated
  after update of raw_user_meta_data on auth.users
  for each row
  when (old.raw_user_meta_data is distinct from new.raw_user_meta_data)
  execute function public.handle_user_metadata_updated();

-- 登録済みのユーザーの補完
update public.users as u
set display_name = coalesce(
  nullif(a.raw_user_meta_data ->> 'full_name', ''),
  nullif(a.raw_user_meta_data ->> 'name', '')
)
from auth.users as a
where a.id = u.id
  and nullif(u.display_name, '') is null
  and coalesce(
    nullif(a.raw_user_meta_data ->> 'full_name', ''),
    nullif(a.raw_user_meta_data ->> 'name', '')
  ) is not null;
