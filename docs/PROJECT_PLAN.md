# IT Career Launcher — Project Plan

A tool to help South African IT students, grads, and entry-level professionals apply for jobs
with more confidence: verify employers, score real fit, tailor CVs honestly, and track
applications — with a human always confirming before anything is submitted.

## Phases

1. **Phase 1 — Foundation (this phase).** Auth (sign up / log in / log out), the full
   candidate profile (education, work experience, skills, certifications, projects,
   preferences — all user-entered, nothing fabricated), the navigation shell, and the
   Supabase schema with row-level security. Placeholder screens for every later phase.
2. **Phase 2 — Job intake & employer verification.** Paste a job URL, scrape/parse the
   posting, run an employer legitimacy check (GREEN / AMBER / RED) with reasoning shown
   to the user.
3. **Phase 3 — Fit scoring.** Score the candidate 0–100 against a given job's stated
   requirements, using only what's in the candidate's profile.
4. **Phase 4 — CV tailoring & cover letters.** Generate a tailored CV (from the immutable
   master profile, never inventing experience) and a cover letter per application.
5. **Phase 5 — Application assistance.** Help fill in / submit the application, including
   optional browser automation — always with explicit per-application human confirmation
   before anything is sent.
6. **Phase 6 — Application tracking.** A status pipeline (analysed → tailored → submitted
   → interviewing → offer → closed) per application.
7. **Phase 7 — Interview preparation.** Likely-question generation and mock interview
   practice based on the job and the candidate's profile.
8. **Phase 8 — Polish & compliance.** POPIA-aligned data handling review, freemium gating,
   production hardening.

## Current status

Phase 1 complete: build tooling, Tailwind design tokens, Supabase client, auth
context/route guard, nav shell, welcome/login/signup screens, the full profile screen
(education, work experience, skills, certifications, projects, basic details), and
placeholder screens for every later-phase nav item. Database migration for profiles and
related child tables with RLS is in `supabase/migrations/`.

Phase 2 complete: a `jobs` table (with RLS) for job postings the candidate pastes in, a
rule-based "legitimacy check" (`src/lib/legitimacyCheck.ts`) that scans the pasted job text
and URL for known scam signals (upfront fees, WhatsApp-only contact, no verifiable company
website, urgency language, early ID requests, and similar) and rates the posting GREEN /
AMBER / RED with specific reasons, the **Find IT Jobs** screen to add and list jobs, and
the **Analyse Job** detail screen showing the rating, reasoning, and the original posting
text (with a fit-score section held for Phase 3). The checker is explicitly a stand-in for
a real AI assessment — swap `checkLegitimacy` for an AI call later without changing the UI,
since it returns the same `{ rating, reasons }` shape.

Phase 3 complete: fit-score columns on `jobs` (`fit_score`, matched/missing skills,
notes, checked-at), a rule-based fit calculator (`src/lib/fitScore.ts`) that builds a
"candidate corpus" from the whole profile (`getCandidateCorpus` in `src/lib/profile.ts`)
and compares it against a job's text using the same fixed skill vocabulary approach as
the legitimacy checker, and a "Calculate fit score" button on the Analyse Job screen
showing the 0–100 score, matched/missing skill chips, and notes. Same philosophy as
Phase 2: transparent keyword overlap, not real AI, with a stable `FitScoreResult` shape
ready to be swapped for an AI call later.

Phase 4 complete: a `tailored_cvs` table (RLS) storing one snapshot per generated
application, a deterministic template generator (`src/lib/cvGenerator.ts`) that builds
a CV and cover letter from the candidate's full profile — reordering skills (job-matched
ones first) and experience (most recent/current first), and referencing only real
profile content in the cover letter, never inventing anything — a "Generate tailored CV"
button on Analyse Job, and **My CVs** / CV detail screens with markdown/text download
buttons. Same stand-in philosophy as Phases 2–3: swap `generateTailoredCv` for a real
AI writer later without changing the surrounding screens.

AI features (employer verification, fit scoring, CV tailoring, interview prep) are stubbed
or deferred until a real OpenAI API key is added — by design, so the app is fully usable
and testable before any paid API cost is incurred.

## Stack

React 18 + Vite + TypeScript + React Router + Tailwind CSS, Supabase (Postgres + Auth +
Row Level Security), Vitest + React Testing Library, ESLint flat config. Server-side AI
calls (never from the browser) are planned for later phases, using the OpenAI API.
