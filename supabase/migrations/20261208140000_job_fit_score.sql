-- Phase 3: fit score fields on jobs, populated by a (currently rule-based, later AI)
-- comparison between the candidate's profile and the job's text.

alter table public.jobs
  add column if not exists fit_score integer check (fit_score >= 0 and fit_score <= 100),
  add column if not exists fit_score_matched_skills jsonb not null default '[]'::jsonb,
  add column if not exists fit_score_missing_skills jsonb not null default '[]'::jsonb,
  add column if not exists fit_score_notes jsonb not null default '[]'::jsonb,
  add column if not exists fit_score_checked_at timestamptz;
