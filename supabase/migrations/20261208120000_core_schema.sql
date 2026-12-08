-- Core schema for IT Career Launcher Phase 1: candidate profile data.
-- Every table is owned by a single auth user and protected by row-level security
-- so a user can only ever read or write their own data.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  location text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  summary text,
  target_role text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  institution text not null default '',
  qualification text not null default '',
  field_of_study text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.work_experience (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  employer text not null default '',
  job_title text not null default '',
  start_date date,
  end_date date,
  is_current boolean not null default false,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default '',
  category text,
  proficiency text,
  created_at timestamptz not null default now()
);

create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default '',
  issuer text,
  issue_date date,
  credential_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default '',
  description text,
  repo_url text,
  live_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.education enable row level security;
alter table public.work_experience enable row level security;
alter table public.skills enable row level security;
alter table public.certifications enable row level security;
alter table public.projects enable row level security;

create policy "Users manage their own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users manage their own education" on public.education
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage their own work experience" on public.work_experience
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage their own skills" on public.skills
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage their own certifications" on public.certifications
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage their own projects" on public.projects
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
