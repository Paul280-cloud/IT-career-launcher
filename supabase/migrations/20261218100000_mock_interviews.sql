-- Mock interview practice: one session per run, one row per answered question with the
-- feedback the user received. Owner-only. Run in the Supabase SQL editor.

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  position integer not null,
  category text not null,
  question text not null,
  answer text not null,
  scored_by text not null default 'basic' check (scored_by in ('ai', 'basic')),
  feedback jsonb,
  created_at timestamptz not null default now()
);

create index if not exists interview_sessions_job_idx on public.interview_sessions (profile_id, job_id, started_at desc);
create index if not exists interview_answers_session_idx on public.interview_answers (session_id, position);

alter table public.interview_sessions enable row level security;
alter table public.interview_answers enable row level security;

create policy "Users manage their own interview sessions" on public.interview_sessions
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "Users manage their own interview answers" on public.interview_answers
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
