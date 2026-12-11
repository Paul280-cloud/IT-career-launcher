-- Job preferences on the profile: availability, work arrangement, locations, work authorisation.
-- All optional. Run in the Supabase SQL editor.
alter table public.profiles
  add column if not exists availability text
    check (availability in ('immediately', 'notice_period', 'from_date', 'studying')),
  add column if not exists available_from date,
  add column if not exists work_arrangement text
    check (work_arrangement in ('onsite', 'hybrid', 'remote', 'any')),
  add column if not exists preferred_locations text,
  add column if not exists work_authorisation text
    check (work_authorisation in ('sa_citizen', 'permanent_resident', 'work_permit', 'needs_sponsorship', 'prefer_not_to_say'));
