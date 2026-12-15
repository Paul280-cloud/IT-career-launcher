-- Guided application assistant: remembers which documents the user has ready and which
-- review statements they confirmed, and when they approved the application for
-- submission. Nothing here submits anything; the user submits on the employer's site.
-- Run in the Supabase SQL editor.

alter table public.applications
  add column if not exists checklist jsonb not null default '{}'::jsonb,
  add column if not exists approved_at timestamptz;
