-- Supabase schema used by the signup flow.
-- Apply this in the Supabase SQL editor or through the Supabase CLI.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  fullname text,
  email text,
  phone text,
  pin_hash text,
  theme_preference text default 'device',
  language_preference text default 'English',
  created_at timestamptz default now()
);

create table if not exists public.linked_bank_accounts (
  user_id uuid primary key references public.users (id) on delete cascade,
  bank_name text not null,
  account_number text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If an earlier version of this migration created the bank table against
-- profiles, point it at the requested public.users table instead.
alter table public.linked_bank_accounts
  drop constraint if exists linked_bank_accounts_user_id_fkey;
alter table public.linked_bank_accounts
  add constraint linked_bank_accounts_user_id_fkey
  foreign key (user_id) references public.users (id) on delete cascade;

alter table public.users enable row level security;
alter table public.linked_bank_accounts enable row level security;

drop policy if exists "Users can read own record" on public.users;
create policy "Users can read own record"
  on public.users for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can read own linked bank account" on public.linked_bank_accounts;
create policy "Users can read own linked bank account"
  on public.linked_bank_accounts for select to authenticated
  using ((select auth.uid()) = user_id);

-- Do not expose the PIN hash through table reads. Writes are done by the
-- security-definer RPCs below, which hash the PIN in Postgres.
revoke all on public.users from anon, authenticated;
grant select (id, fullname, email, phone, theme_preference, language_preference, created_at)
  on public.users to authenticated;
grant select on public.linked_bank_accounts to authenticated;

drop function if exists public.save_signup_profile(text, text, text);
create function public.save_signup_profile(
  p_fullname text,
  p_phone text,
  p_transaction_pin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
begin
  if v_user_id is null or coalesce(v_email, '') = '' then
    raise exception 'Confirm your email before saving signup details.';
  end if;

  if coalesce(trim(p_fullname), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'Name and phone number are required.';
  end if;

  if coalesce(p_transaction_pin, '') !~ '^\d{6}$' then
    raise exception 'Transaction PIN must contain 6 digits.';
  end if;

  insert into public.users (id, fullname, email, phone, pin_hash)
  values (
    v_user_id,
    trim(p_fullname),
    lower(v_email),
    trim(p_phone),
    extensions.crypt(p_transaction_pin, extensions.gen_salt('bf'))
  )
  on conflict (id) do update set
    fullname = excluded.fullname,
    email = excluded.email,
    phone = excluded.phone,
    pin_hash = excluded.pin_hash;
end;
$$;

drop function if exists public.complete_signup(text, text, text, text, text);
create function public.complete_signup(
  p_fullname text,
  p_phone text,
  p_bank_name text,
  p_account_number text,
  p_transaction_pin text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
begin
  if v_user_id is null or coalesce(v_email, '') = '' then
    raise exception 'You must verify your email before completing signup.';
  end if;

  if coalesce(trim(p_fullname), '') = '' or coalesce(trim(p_phone), '') = '' then
    raise exception 'Name and phone number are required.';
  end if;

  if coalesce(trim(p_bank_name), '') = '' or coalesce(p_account_number, '') !~ '^\d{10}$' then
    raise exception 'Enter a bank and a valid 10-digit account number.';
  end if;

  if coalesce(p_transaction_pin, '') !~ '^\d{6}$' then
    raise exception 'Transaction PIN must contain 6 digits.';
  end if;

  insert into public.users (id, fullname, email, phone, pin_hash)
  values (
    v_user_id,
    trim(p_fullname),
    lower(v_email),
    trim(p_phone),
    extensions.crypt(p_transaction_pin, extensions.gen_salt('bf'))
  )
  on conflict (id) do update set
    fullname = excluded.fullname,
    email = excluded.email,
    phone = excluded.phone,
    pin_hash = excluded.pin_hash;

  insert into public.linked_bank_accounts (user_id, bank_name, account_number, updated_at)
  values (v_user_id, trim(p_bank_name), p_account_number, now())
  on conflict (user_id) do update set
    bank_name = excluded.bank_name,
    account_number = excluded.account_number,
    updated_at = now();
end;
$$;

revoke all on function public.save_signup_profile(text, text, text) from public, anon;
grant execute on function public.save_signup_profile(text, text, text) to authenticated;
revoke all on function public.complete_signup(text, text, text, text, text) from public, anon;
grant execute on function public.complete_signup(text, text, text, text, text) to authenticated;
