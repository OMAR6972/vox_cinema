-- The website's tables in the shared Supabase project. Everything starts with cinema_.
create table public.cinema_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
alter table public.cinema_state enable row level security;
revoke all on public.cinema_state from anon, authenticated;
grant select, insert, update on public.cinema_state to authenticated;
create policy cinema_state_read on public.cinema_state for select to authenticated using (user_id = (select auth.uid()));
create policy cinema_state_add on public.cinema_state for insert to authenticated with check (user_id = (select auth.uid()));
create policy cinema_state_change on public.cinema_state for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- One row for each device that asked for notifications. Only real push services are accepted.
create table public.cinema_push (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sub jsonb not null check (pg_column_size(sub) < 4000),
  lang text not null default 'en' check (lang in ('en', 'ar')),
  created_at timestamptz not null default now()
);
create index cinema_push_user on public.cinema_push (user_id);
alter table public.cinema_push enable row level security;
revoke all on public.cinema_push from anon, authenticated;
grant select, insert, update, delete on public.cinema_push to authenticated;
create policy cinema_push_own on public.cinema_push for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Only the sending function may touch these two.
create table public.cinema_notified (user_id uuid primary key references auth.users(id) on delete cascade, seen jsonb not null default '{}'::jsonb);
create table public.cinema_secret (name text primary key, value text not null);
alter table public.cinema_notified enable row level security;
alter table public.cinema_secret enable row level security;
revoke all on public.cinema_notified, public.cinema_secret from anon, authenticated;
