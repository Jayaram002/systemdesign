-- Apply after supabase/schema.sql as your Supabase project administrator.
-- Turn on Confirm email in Authentication > Sign In / Providers before exposing sign-up.
-- This script does not create a user, set a password, or send email.
begin;

create schema if not exists systemdesign_private;
revoke all on schema systemdesign_private from public, anon, authenticated;

create table if not exists systemdesign_private.admin_emails (
  email text primary key check (email = lower(trim(email)) and length(email) <= 254)
);
alter table systemdesign_private.admin_emails enable row level security;
revoke all on table systemdesign_private.admin_emails from public, anon, authenticated;

-- Replace the empty string below with your own confirmed Supabase email before running this script.
do $setup$
declare designated_email text := '';
begin
  if length(trim(designated_email)) > 0 then
    insert into systemdesign_private.admin_emails (email)
    values (lower(trim(designated_email)))
    on conflict (email) do nothing;
  end if;
end;
$setup$;

-- Bind authorization to Supabase's current verified user, never to metadata or a value sent by the frontend.
create or replace function public.systemdesign_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join systemdesign_private.admin_emails a on a.email = lower(trim(u.email))
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.systemdesign_is_admin() from public, anon, authenticated;
grant execute on function public.systemdesign_is_admin() to authenticated;

-- Example admin operation: safe aggregate totals only. It never exposes email addresses or individual notes.
create or replace function public.systemdesign_admin_overview()
returns table (registered_users bigint, learning_backups bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.systemdesign_is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return query select
    (select count(*) from auth.users where email_confirmed_at is not null),
    (select count(*) from public.learning_progress);
end;
$$;
revoke all on function public.systemdesign_admin_overview() from public, anon, authenticated;
grant execute on function public.systemdesign_admin_overview() to authenticated;
commit;
