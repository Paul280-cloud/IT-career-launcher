-- Optional copy of the CV text a user imported, kept only if they tick the consent box, so
-- tailored CVs can be compared with the original. One row per user; owners can read, replace
-- and delete it. Run in the Supabase SQL editor.

create table if not exists public.original_cvs (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  file_name text,
  content text not null,
  saved_at timestamptz not null default now()
);

alter table public.original_cvs enable row level security;

create policy "Users read their own original CV" on public.original_cvs
  for select using (auth.uid() = profile_id);
create policy "Users add their own original CV" on public.original_cvs
  for insert with check (auth.uid() = profile_id);
create policy "Users replace their own original CV" on public.original_cvs
  for update using (auth.uid() = profile_id) with check (auth.uid() = profile_id);
create policy "Users delete their own original CV" on public.original_cvs
  for delete using (auth.uid() = profile_id);
