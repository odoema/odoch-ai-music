-- Odoch AI Music Rankings: "This week" chart (Odoch Weekly Top 10)
-- Paste into Supabase > SQL Editor > New query, then press Run.
-- Counts plays from logged-in listeners over the last 7 days, without exposing who played what.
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
