-- Stores AI recruiter reviews so they can be shown again without paying for another call,
-- and so a per-user daily limit can be enforced. Run in the Supabase SQL editor.
-- Owners can read and add rows but cannot edit or delete them, so the daily counter
-- cannot be reset by deleting rows.

create table if not exists public.ai_reviews (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  input_hash text not null,
  model text not null,
  review jsonb not null,
  tokens_in integer,
  tokens_out integer,
  created_at timestamptz not null default now()
);

create index if not exists ai_reviews_profile_created_idx
  on public.ai_reviews (profile_id, created_at desc);
create index if not exists ai_reviews_job_hash_idx
  on public.ai_reviews (job_id, input_hash, created_at desc);

alter table public.ai_reviews enable row level security;

create policy "Users read their own AI reviews" on public.ai_reviews
  for select using (auth.uid() = profile_id);

create policy "Users add their own AI reviews" on public.ai_reviews
  for insert with check (auth.uid() = profile_id);
