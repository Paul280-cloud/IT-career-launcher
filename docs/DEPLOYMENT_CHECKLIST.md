# Deployment checklist

Tick each item yourself before sharing the app with other people.

## Secrets (Supabase dashboard > Edge Functions > Secrets)
- [ ] `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` are set. The key exists only here, never in Git, chat or any project file.
- [ ] `ALLOWED_ORIGINS` lists your real site address (comma-separated). Until it is set, the functions accept any origin.
- [ ] `AI_DAILY_LIMIT` is set to a number you can afford (default 20 requests per user per 24 hours, shared by reviews, wording help, interview feedback and study plans).
- [ ] If the API key was ever pasted anywhere public, delete it and create a new one.

## Functions deployed
- [ ] `recruiter-review`, `improve-wording`, `fetch-job-page`, `score-interview-answer`, `career-plan` (`supabase functions deploy <name>` for each).
- [ ] Functions keep their default setting that requires a signed-in user (JWT verification). Do not switch it off.

## Database
- [ ] Every file in `supabase/migrations` has been run, in date order. The latest is `20261220100000_career_goals.sql`.
- [ ] Row-level security is on for every table (all policies are owner-only: `auth.uid() = profile_id`).
- [ ] Supabase Auth: site URL and redirect URLs point at your real site.

## Cost and abuse
- [ ] After a few days, open the Anthropic Console and compare real spend with the in-app usage count (Settings page). Set a monthly spend limit there.
- [ ] `fetch-job-page` has no request limit of its own beyond requiring sign-in. If it is abused, add a per-user limit.
- [ ] Known residual risk: the job-link reader checks that each address resolves to a public IP, but a DNS change between the check and the fetch (DNS rebinding) is not fully ruled out. It reads only public HTML pages, with redirect, size and time limits.

## Before launch (you)
- [ ] Run `npm run check` on the final branch.
- [ ] Walk the full journey once on a phone: sign up, add profile, save a job, AI review, optimiser, guided application, mock interview, career plan.
- [ ] Try the main screens with a screen reader (VoiceOver on Mac) and with the keyboard only.
- [ ] Check dark and light themes on each screen.
