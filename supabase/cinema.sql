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

-- Friends voting on a show. The tables are closed; the three functions below are the only way in.
create table public.cinema_poll (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  owner uuid not null references auth.users(id) on delete cascade,
  film text not null, title text not null, options jsonb not null,
  created_at timestamptz not null default now()
);
create index cinema_poll_owner on public.cinema_poll (owner, created_at);
create table public.cinema_vote (
  poll text not null references public.cinema_poll(id) on delete cascade,
  voter text not null, name text not null, picks int[] not null,
  updated_at timestamptz not null default now(),
  primary key (poll, voter)
);
alter table public.cinema_poll enable row level security;
alter table public.cinema_vote enable row level security;
revoke all on public.cinema_poll, public.cinema_vote from anon, authenticated;

create function public.cinema_poll_create(p_film text, p_title text, p_options jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); clean jsonb; new_id text;
begin
  if me is null then raise exception 'sign in first'; end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) not between 1 and 8 then raise exception 'pick 1 to 8 times'; end if;
  if coalesce(length(p_film), 0) not between 1 and 120 or coalesce(length(p_title), 0) not between 1 and 160 then raise exception 'bad film'; end if;
  if (select count(*) from public.cinema_poll where owner = me and created_at > now() - interval '1 day') >= 20 then raise exception 'too many polls today'; end if;
  -- only these four fields are kept, so a poll cannot carry links or anything else
  select jsonb_agg(jsonb_build_object('d', left(o->>'d', 10), 'c', left(o->>'c', 80), 'e', left(o->>'e', 40), 't', (o->>'t')::int) order by n)
    into clean from jsonb_array_elements(p_options) with ordinality as x(o, n);
  insert into public.cinema_poll (owner, film, title, options) values (me, p_film, p_title, clean) returning id into new_id;
  return new_id;
end $$;

create function public.cinema_poll_get(p_id text, p_voter text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('film', p.film, 'title', p.title, 'options', p.options, 'votes', coalesce((
    select jsonb_agg(jsonb_build_object('name', v.name, 'picks', v.picks,
      'mine', v.voter = coalesce('u:' || auth.uid()::text, 't:' || p_voter)) order by v.updated_at)
    from public.cinema_vote v where v.poll = p.id), '[]'::jsonb))
  from public.cinema_poll p where p.id = p_id
$$;

create function public.cinema_poll_vote(p_id text, p_voter text, p_name text, p_picks int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare who text; many int; clean int[];
begin
  if auth.uid() is null and coalesce(length(p_voter), 0) not between 32 and 64 then raise exception 'bad voter'; end if;
  who := coalesce('u:' || auth.uid()::text, 't:' || p_voter);
  if coalesce(length(btrim(p_name)), 0) not between 1 and 30 then raise exception 'write your name'; end if;
  select jsonb_array_length(options) into many from public.cinema_poll where id = p_id for update;
  if many is null then raise exception 'no such poll'; end if;
  select coalesce(array_agg(distinct i), '{}') into clean from unnest(coalesce(p_picks[1:8], '{}')) i where i >= 0 and i < many;
  if not exists (select 1 from public.cinema_vote where poll = p_id and voter = who)
     and (select count(*) from public.cinema_vote where poll = p_id) >= 50 then raise exception 'this poll is full'; end if;
  insert into public.cinema_vote (poll, voter, name, picks) values (p_id, who, btrim(p_name), clean)
  on conflict (poll, voter) do update set name = excluded.name, picks = excluded.picks, updated_at = now();
end $$;

revoke all on function public.cinema_poll_create(text, text, jsonb), public.cinema_poll_get(text, text), public.cinema_poll_vote(text, text, text, int[]) from public, anon, authenticated;
grant execute on function public.cinema_poll_create(text, text, jsonb) to authenticated;
grant execute on function public.cinema_poll_get(text, text), public.cinema_poll_vote(text, text, text, int[]) to anon, authenticated;
