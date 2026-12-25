-- Treat the signup display name as a unique username and use it for login lookup.
create unique index if not exists users_username_lower_uidx
  on public.users (lower(trim(fullname)))
  where fullname is not null;

drop function if exists public.get_login_email_by_username(text);
create function public.get_login_email_by_username(p_username text)
returns text
language sql
security definer
set search_path = ''
as $$
  select email
  from public.users
  where lower(trim(fullname)) = lower(trim(p_username))
  limit 1;
$$;

revoke all on function public.get_login_email_by_username(text) from public;
grant execute on function public.get_login_email_by_username(text) to anon, authenticated;
