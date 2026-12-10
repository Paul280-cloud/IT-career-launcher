-- Application tracking: one row per job the candidate is pursuing, plus an event log
-- of every status change. The user records what actually happened; nothing here
-- submits an application on their behalf.

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  cv_id uuid references public.tailored_cvs (id) on delete set null,
  status text not null default 'saved'
    check (status in ('saved', 'applied', 'interviewing', 'offer', 'rejected', 'withdrawn')),
  applied_at date,
  interview_at date,
  reference_number text,
  notes text,
  reached_interview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id)
);

create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  from_status text,
  to_status text not null,
  created_at timestamptz not null default now()
);

alter table public.applications enable row level security;
alter table public.application_events enable row level security;

create policy "Users manage their own applications" on public.applications
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage their own application events" on public.application_events
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
