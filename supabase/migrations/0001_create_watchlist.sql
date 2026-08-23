-- CineSeeker: watchlist table + Row Level Security
--
-- How to run this:
--   1. Open your Supabase project at https://supabase.com/dashboard
--   2. Go to SQL Editor (left sidebar)
--   3. Paste this entire file in and click "Run"
--   4. You only need to do this once per Supabase project.

-- 1. The table itself. One row = one movie in one user's watchlist.
create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id integer not null,
  title text not null,
  poster_path text,
  backdrop_path text,
  vote_average numeric,
  release_date text,
  overview text,
  created_at timestamptz not null default now(),

  -- a user can only favorite a given movie once
  unique (user_id, movie_id)
);

-- Speeds up "get everything for this user" queries, which is the only
-- query pattern the app uses.
create index if not exists watchlist_user_id_idx on public.watchlist (user_id);

-- 2. Turn on Row Level Security. Until policies are added below, this
-- actually blocks ALL access — that's the safe default to start from.
alter table public.watchlist enable row level security;

-- 3. Policies: a user may only see/change their own rows. auth.uid()
-- is provided automatically by Supabase based on the logged-in session,
-- so there's nothing for the client to fake or spoof here.
drop policy if exists "Users can view own watchlist" on public.watchlist;
create policy "Users can view own watchlist"
  on public.watchlist for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own watchlist rows" on public.watchlist;
create policy "Users can insert own watchlist rows"
  on public.watchlist for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own watchlist rows" on public.watchlist;
create policy "Users can update own watchlist rows"
  on public.watchlist for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own watchlist rows" on public.watchlist;
create policy "Users can delete own watchlist rows"
  on public.watchlist for delete
  using (auth.uid() = user_id);
