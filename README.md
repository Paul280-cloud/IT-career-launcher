# IT Career Launcher

Helps SA IT students, grads, and entry-level professionals apply for jobs with a plan: verify
the employer, see an honest fit score, get a tailored CV and cover letter from a truthful
master profile, and track every application — nothing is ever submitted without explicit
confirmation.

See [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) for the full 8-phase roadmap and current
status.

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

Apply the migration in `supabase/migrations/` to your Supabase project (via the SQL editor
or the Supabase CLI) before signing up — it creates the `profiles` table and its related
child tables (education, work experience, skills, certifications, projects), all protected
by row-level security so each user only ever sees their own data.

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm run typecheck` — TypeScript project check
- `npm run test` — Vitest
- `npm run check` — typecheck + lint + test
