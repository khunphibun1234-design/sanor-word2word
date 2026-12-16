-- SANOR WORD2WORLD · Phase 09 · two-device private pairing (spec §8.3–8.4).
-- Devices never read pair_rooms or pair_join_failures: RLS is on with no
-- policies, so only the Edge Function (service role) can. A device can read
-- only its own view row, which holds no partner card (server redacts it).
-- Nothing here holds a name, free text, audio, an IP address, or a raw code or token.

create extension if not exists pg_cron;

create table public.pair_rooms (
  id uuid primary key,
  code_hash text not null check (length(code_hash) = 64),
  token_hash text not null check (length(token_hash) = 64),
  host_uid uuid not null references auth.users (id) on delete cascade,
  guest_uid uuid references auth.users (id) on delete cascade,
  status text not null check (status in ('open', 'paired', 'closed')),
  closed_reason text check (closed_reason in ('expired', 'join-timeout', 'idle', 'left', 'completed')),
  mission jsonb not null,
  ready jsonb not null default '{"p1": false, "p2": false}',
  version integer not null default 0,
  created_at timestamptz not null,
  expires_at timestamptz not null,
  join_until timestamptz not null,
  last_activity_at timestamptz not null,
  check (guest_uid is null or guest_uid <> host_uid),
  check (octet_length(mission::text) < 65536)
);
-- A visible code is unique among rooms that are not closed.
create unique index pair_rooms_live_code on public.pair_rooms (code_hash) where status <> 'closed';
create index pair_rooms_host_created on public.pair_rooms (host_uid, created_at);
create index pair_rooms_guest on public.pair_rooms (guest_uid);
alter table public.pair_rooms enable row level security;

create table public.pair_views (
  room_id uuid not null references public.pair_rooms (id) on delete cascade,
  player text not null check (player in ('p1', 'p2')),
  owner_uid uuid not null references auth.users (id) on delete cascade,
  view jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room_id, player)
);
create index pair_views_owner on public.pair_views (owner_uid);
alter table public.pair_views enable row level security;
-- A device reads only its own view (and Realtime pushes only rows it may read).
create policy "own view only" on public.pair_views for select to authenticated using ((select auth.uid()) = owner_uid);
revoke insert, update, delete on public.pair_views from anon, authenticated;
revoke all on public.pair_rooms from anon, authenticated;

create table public.pair_join_failures (
  id bigint generated always as identity primary key,
  uid uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null
);
create index pair_join_failures_uid_at on public.pair_join_failures (uid, at);
alter table public.pair_join_failures enable row level security;
revoke all on public.pair_join_failures from anon, authenticated;

alter publication supabase_realtime add table public.pair_views;

-- Housekeeping, every 5 minutes: close expired rooms (and tell both devices),
-- delete rooms 1 hour after closing, failures after 1 day, and anonymous
-- device accounts after 24 hours (when they are in no live room).
create or replace function public.pair_housekeeping() returns void
language plpgsql security definer set search_path = '' as $$
begin
  with closed as (
    update public.pair_rooms r
       set status = 'closed',
           closed_reason = case
             when now() > r.expires_at then 'expired'
             when r.status = 'open' then 'join-timeout'
             else 'idle' end,
           version = r.version + 1,
           last_activity_at = now()
     where r.status <> 'closed'
       and (now() > r.expires_at
            or (r.status = 'open' and now() > r.join_until)
            or (r.status = 'paired' and now() - r.last_activity_at > interval '15 minutes'))
    returning r.id, r.closed_reason, r.version
  )
  update public.pair_views v
     set view = v.view || jsonb_build_object('status', 'closed', 'closedReason', c.closed_reason, 'version', c.version),
         updated_at = now()
    from closed c
   where v.room_id = c.id;

  delete from public.pair_rooms where status = 'closed' and last_activity_at < now() - interval '1 hour';
  delete from public.pair_rooms where created_at < now() - interval '24 hours';
  delete from public.pair_join_failures where at < now() - interval '1 day';
  delete from auth.users u
   where u.is_anonymous
     and u.created_at < now() - interval '24 hours'
     and not exists (select 1 from public.pair_rooms r where (r.host_uid = u.id or r.guest_uid = u.id) and r.status <> 'closed');
end $$;
revoke all on function public.pair_housekeeping() from public, anon, authenticated;

select cron.schedule('pair-housekeeping', '*/5 * * * *', $$select public.pair_housekeeping()$$);
