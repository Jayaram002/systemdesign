-- Apply in the Supabase SQL editor. Do not grant these tables to anon.
-- Opaque versionable backup: client validates application data on restore.
create table if not exists public.learning_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb
    check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 150000),
  updated_at timestamptz not null default now()
);

alter table public.learning_progress enable row level security;
revoke all on table public.learning_progress from anon;
grant select, insert, update, delete on table public.learning_progress to authenticated;

drop policy if exists "owner reads progress" on public.learning_progress;
create policy "owner reads progress" on public.learning_progress for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "owner inserts progress" on public.learning_progress;
create policy "owner inserts progress" on public.learning_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "owner updates progress" on public.learning_progress;
create policy "owner updates progress" on public.learning_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "owner deletes progress" on public.learning_progress;
create policy "owner deletes progress" on public.learning_progress for delete to authenticated
  using ((select auth.uid()) = user_id);
