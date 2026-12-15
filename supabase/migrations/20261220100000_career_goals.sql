-- Learning goals the user sets and updates themselves. Nothing is marked done automatically.
-- Owner-only. Run in the Supabase SQL editor.

create table if not exists public.career_goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  skill text not null,
  status text not null default 'todo' check (status in ('todo', 'learning', 'done')),
  target_date date,
  resource_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, skill)
);

create index if not exists career_goals_profile_idx on public.career_goals (profile_id, status);

alter table public.career_goals enable row level security;

create policy "Users manage their own career goals" on public.career_goals
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
