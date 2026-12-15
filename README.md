# IT Career Launcher

**Your IT career journey, from job search to interview preparation.**

IT Career Launcher is a career development platform built for South African IT students,
graduates and early-career professionals. It helps users evaluate job opportunities, create
tailored CVs and cover letters, prepare applications, practise interviews, track employer
responses and close skill gaps.

The platform uses AI to give guidance based on information users have actually supplied. It
does not fabricate qualifications, experience, achievements or job opportunities.

**Core promise:** prepare better applications, make informed career decisions and build skills
that employers request.

**Product principles:** accuracy, transparency, privacy, user control and measurable progress.

## What it does

- **Evaluate jobs:** legitimacy check, AI recruiter review, match breakdown and keyword advice.
- **Build CVs:** a truthful master profile, tailored CVs and cover letters, PDF and Word export, Optimiser with version comparison.
- **Apply:** job-link reader, guided application with explicit approval. It never submits for you.
- **Practise:** interview prep and a mock interview scored on six criteria.
- **Track:** applications, first replies, and interview-invitation analytics with small-sample warnings.
- **Grow:** a career plan that ranks missing skills across saved jobs, links checked free resources, and tracks your goals.

Scores are guides, not predictions of an interview or a job.

See [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md), [`docs/UPGRADE_AUDIT.md`](docs/UPGRADE_AUDIT.md)
and [`docs/DEPLOYMENT_CHECKLIST.md`](docs/DEPLOYMENT_CHECKLIST.md).

## Stack

React 18, Vite, TypeScript, React Router, Tailwind CSS, Supabase (Postgres, Auth, Row Level
Security), Vitest, React Testing Library.

## Run locally

```bash
npm install
cp .env.example .env   # fill in your Supabase project URL and anon key
npm run dev
```

## Database

Apply every migration in `supabase/migrations/`, in date order, to your Supabase project (via the SQL editor
or the Supabase CLI) before signing up. The tables are all protected by row-level security so each user only
sees their own data. Deploy the Edge Functions in `supabase/functions/` with
`supabase functions deploy <name>`; the AI key is set only as a Supabase secret, never in the repo.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript project check
- `npm run test` — Vitest
- `npm run check` — lint + typecheck + test + build
