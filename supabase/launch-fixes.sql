-- Odoch AI Music Rankings: launch fixes (run once)
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.

-- 1. "This week" chart: plays from logged-in listeners over the last 7 days
create or replace function public.weekly_chart()
returns table (song_id uuid, week_plays bigint)
language sql stable security definer set search_path = public as $$
  select p.song_id, count(*)::bigint as week_plays
  from public.plays p
  where p.day >= (now() at time zone 'utc')::date - 6
  group by p.song_id
  order by week_plays desc
  limit 200;
$$;
grant execute on function public.weekly_chart() to anon, authenticated;

-- 2. Anonymous visit counts (no IP addresses, no names). Read them in Table Editor > visits.
create table if not exists public.visits (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  page text check (char_length(page) <= 40),
  ref text check (char_length(ref) <= 100),
  source text check (char_length(source) <= 40),
  device text check (device in ('mobile', 'desktop')),
  visitor text check (char_length(visitor) <= 40),
  first boolean not null default false
);
alter table public.visits enable row level security;
drop policy if exists "anyone can record a visit" on public.visits;
create policy "anyone can record a visit" on public.visits for insert to anon, authenticated with check (true);
-- (no select policy: only you can read visits, in the dashboard)

-- 3. A daily summary you can open any time: Table Editor > daily_stats
create or replace view public.daily_stats with (security_invoker = true) as
select (created_at at time zone 'Africa/Kampala')::date as day,
       count(*) as page_views,
       count(distinct visitor) as visitors,
       count(*) filter (where first) as new_sessions,
       count(*) filter (where device = 'mobile') as on_phones
from public.visits group by 1 order by 1 desc;
revoke all on public.daily_stats from anon, authenticated;
