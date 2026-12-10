-- Each tailored CV gets its own fit score, computed from the CV's own text against
-- the job description, so the candidate can see whether that specific CV qualifies.

alter table public.tailored_cvs
  add column if not exists fit_score integer check (fit_score >= 0 and fit_score <= 100),
  add column if not exists fit_matched_skills jsonb not null default '[]'::jsonb,
  add column if not exists fit_missing_skills jsonb not null default '[]'::jsonb,
  add column if not exists fit_scored_at timestamptz;
