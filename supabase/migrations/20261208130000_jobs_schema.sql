-- Phase 2: job postings the candidate is considering, each owned by its profile.
-- Legitimacy fields are populated by a (currently rule-based, later AI) employer
-- verification check — never fabricated, always re-runnable.

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  source_url text,
  title text not null default '',
  company_name text not null default '',
  raw_description text not null default '',
  legitimacy_rating text check (legitimacy_rating in ('green', 'amber', 'red')),
  legitimacy_reasons jsonb not null default '[]'::jsonb,
  legitimacy_checked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.jobs enable row level security;

create policy "Users manage their own jobs" on public.jobs
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
