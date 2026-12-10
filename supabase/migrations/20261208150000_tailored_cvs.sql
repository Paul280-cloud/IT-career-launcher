-- Phase 4: tailored CVs + cover letters generated per job application. Each one is
-- a point-in-time snapshot (re-generating creates a new row rather than overwriting),
-- so a candidate can see exactly what was sent for a given application later.

create table if not exists public.tailored_cvs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  cv_content text not null default '',
  cover_letter_content text not null default '',
  generated_at timestamptz not null default now()
);

alter table public.tailored_cvs enable row level security;

create policy "Users manage their own tailored CVs" on public.tailored_cvs
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
