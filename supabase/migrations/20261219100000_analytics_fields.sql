-- Conversion analytics: a user-correctable job category, and when/how an employer first
-- replied to an application. Run in the Supabase SQL editor.

alter table public.jobs
  add column if not exists category text;

alter table public.applications
  add column if not exists first_response_at date,
  add column if not exists response_outcome text
    check (response_outcome in ('interview', 'offer', 'rejected', 'no_reply'));
