-- Odoch AI Music Rankings: Supabase schema
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.

-- 1. Profiles (one per account, holds the public username)
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; candidate text; n int := 0;
begin
  -- Email sign-ups choose a username; Google sign-ups get one made from their name or email.
  base := coalesce(new.raw_user_meta_data->>'username', new.raw_user_meta_data->>'full_name',
                   new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'creator');
  base := left(regexp_replace(lower(base), '[^a-z0-9_]+', '_', 'g'), 16);
  base := trim(both '_' from base);
  if char_length(base) < 3 then base := base || '_ai'; end if;
  if char_length(base) < 3 then base := 'creator'; end if;
  candidate := base;
  while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
    n := n + 1; candidate := left(base, 15) || '_' || (floor(random() * 9000) + 1000)::int;
    if n > 20 then candidate := 'creator_' || substr(new.id::text, 1, 8); exit; end if;
  end loop;
  insert into public.profiles (id, username) values (new.id, candidate);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Songs
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  username text not null,
  title text not null check (char_length(title) between 1 and 120),
  artist text not null check (char_length(artist) between 1 and 60),
  source text not null check (source in ('suno','udio','elevenlabs','riffusion','mureka','lyria','stableaudio','musicgen','boomy','aiva','soundraw','mubert','loudly','beatoven','other')),
  source_other text check (char_length(source_other) <= 40),
  model text check (char_length(model) <= 30),
  genre text,
  ai_level text check (ai_level in ('full','lyrics','hybrid','remix')),
  prompt text check (char_length(prompt) <= 1000),
  lyrics text check (char_length(lyrics) <= 5000),
  duration real,
  paid_plan boolean not null default false, -- made on a paid plan of the AI tool = commercially cleared
  audio_url text not null,
  audio_path text,
  cover_url text,
  cover_path text,
  plays integer not null default 0,
  likes integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists songs_created on public.songs (created_at desc);
create index if not exists songs_source on public.songs (source);

-- Username on a song always comes from the uploader's profile; counters always start at zero
create or replace function public.songs_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.username := (select username from public.profiles where id = new.user_id);
  new.plays := 0; new.likes := 0; new.created_at := now();
  return new;
end $$;
drop trigger if exists songs_bi on public.songs;
create trigger songs_bi before insert on public.songs for each row execute function public.songs_before_insert();

-- 3. Likes
create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create or replace function public.likes_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update public.songs set likes = likes + 1 where id = new.song_id;
  else update public.songs set likes = greatest(likes - 1, 0) where id = old.song_id; end if;
  return null;
end $$;
drop trigger if exists likes_ai on public.likes;
create trigger likes_ai after insert or delete on public.likes for each row execute function public.likes_count();

-- 4. Plays: only logged-in listeners count, once per song per listener per day
create table if not exists public.plays (
  user_id uuid not null references public.profiles(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  primary key (user_id, song_id, day)
);
alter table public.plays enable row level security; -- no policies: only the function below writes here

create or replace function public.increment_play(sid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.plays (user_id, song_id) values (auth.uid(), sid) on conflict do nothing;
  if found then update public.songs set plays = plays + 1 where id = sid; end if;
end $$;
revoke execute on function public.increment_play(uuid) from anon;
grant execute on function public.increment_play(uuid) to authenticated;

-- Already ran an older version of this file? These lines bring it up to date safely.
alter table public.songs add column if not exists paid_plan boolean not null default false;

-- 5. Row level security
alter table public.profiles enable row level security;
alter table public.songs enable row level security;
alter table public.likes enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);

drop policy if exists "songs readable" on public.songs;
create policy "songs readable" on public.songs for select using (true);
drop policy if exists "upload own songs" on public.songs;
create policy "upload own songs" on public.songs for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "delete own songs" on public.songs;
create policy "delete own songs" on public.songs for delete to authenticated using (auth.uid() = user_id);
-- (no update policy: plays and likes can only change through the functions above)

drop policy if exists "likes readable" on public.likes;
create policy "likes readable" on public.likes for select using (true);
drop policy if exists "like as self" on public.likes;
create policy "like as self" on public.likes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "unlike as self" on public.likes;
create policy "unlike as self" on public.likes for delete to authenticated using (auth.uid() = user_id);

-- 6. Storage buckets for audio and cover art (public read, owner-only write)
insert into storage.buckets (id, name, public, file_size_limit)
values ('audio', 'audio', true, 26214400), ('covers', 'covers', true, 5242880)
on conflict (id) do nothing;

drop policy if exists "odoch upload own files" on storage.objects;
create policy "odoch upload own files" on storage.objects for insert to authenticated
  with check (bucket_id in ('audio','covers') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "odoch delete own files" on storage.objects;
create policy "odoch delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('audio','covers') and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "odoch public read" on storage.objects;
create policy "odoch public read" on storage.objects for select
  using (bucket_id in ('audio','covers'));
