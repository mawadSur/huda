-- ============================================================================
-- Huda — initial schema
--   profiles          one row per user (variety, level, xp, streak, flags)
--   placement_results one row per placement test taken
--   lesson_progress   one row per (user, lesson) — status, score, stars
--   content_cache     AI-generated lesson/placement content (service-role only)
-- RLS: every user-scoped table is locked to auth.uid(). content_cache has no
--      policies, so only the service-role key can touch it.
-- ============================================================================

-- ---- profiles ----
create table if not exists public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  display_name     text,
  variety          text not null default 'msa'
                     check (variety in ('msa', 'egyptian', 'levantine', 'gulf')),
  level            text not null default 'A0'
                     check (level in ('A0', 'A1', 'A2', 'B1')),
  xp               integer not null default 0 check (xp >= 0),
  streak           integer not null default 0 check (streak >= 0),
  last_active_date date,
  onboarded        boolean not null default false,
  placement_done   boolean not null default false,
  created_at       timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Profile row is created by the trigger below (security definer), so no
-- INSERT policy is needed for normal clients.

-- ---- placement_results ----
create table if not exists public.placement_results (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users (id) on delete cascade,
  level     text not null check (level in ('A0', 'A1', 'A2', 'B1')),
  score     jsonb not null default '{}'::jsonb,
  taken_at  timestamptz not null default now()
);

create index if not exists placement_results_user_idx
  on public.placement_results (user_id, taken_at desc);

alter table public.placement_results enable row level security;

drop policy if exists "placement_select_own" on public.placement_results;
create policy "placement_select_own" on public.placement_results
  for select using (auth.uid() = user_id);

drop policy if exists "placement_insert_own" on public.placement_results;
create policy "placement_insert_own" on public.placement_results
  for insert with check (auth.uid() = user_id);

-- ---- lesson_progress ----
create table if not exists public.lesson_progress (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  lesson_id    text not null,
  status       text not null default 'not_started'
                 check (status in ('not_started', 'in_progress', 'completed')),
  best_score   integer not null default 0 check (best_score between 0 and 100),
  stars        integer not null default 0 check (stars between 0 and 3),
  completed_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create index if not exists lesson_progress_user_idx
  on public.lesson_progress (user_id);

alter table public.lesson_progress enable row level security;

drop policy if exists "progress_select_own" on public.lesson_progress;
create policy "progress_select_own" on public.lesson_progress
  for select using (auth.uid() = user_id);

drop policy if exists "progress_insert_own" on public.lesson_progress;
create policy "progress_insert_own" on public.lesson_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "progress_update_own" on public.lesson_progress;
create policy "progress_update_own" on public.lesson_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---- content_cache (service-role only) ----
-- Caches AI-generated lesson/placement content so we don't pay to regenerate
-- the same lesson for the same variety. RLS on with no policies => denied to
-- anon/authenticated; the service-role key bypasses RLS.
create table if not exists public.content_cache (
  cache_key   text primary key,
  payload     jsonb not null,
  created_at  timestamptz not null default now()
);

alter table public.content_cache enable row level security;

-- ---- auto-create profile on signup ----
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', null))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
