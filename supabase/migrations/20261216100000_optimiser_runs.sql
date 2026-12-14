-- Snapshots of the Interview Chance Optimiser for one job, so a later check can be compared
-- with an earlier one (scores, and which weaknesses were resolved). Run in the Supabase SQL editor.

create table if not exists public.optimiser_runs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  cv_id uuid references public.tailored_cvs (id) on delete set null,
  scores jsonb not null,
  weaknesses jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists optimiser_runs_job_idx on public.optimiser_runs (profile_id, job_id, created_at desc);

alter table public.optimiser_runs enable row level security;

create policy "Users read their own optimiser runs" on public.optimiser_runs
  for select using (auth.uid() = profile_id);
create policy "Users add their own optimiser runs" on public.optimiser_runs
  for insert with check (auth.uid() = profile_id);
create policy "Users delete their own optimiser runs" on public.optimiser_runs
  for delete using (auth.uid() = profile_id);
