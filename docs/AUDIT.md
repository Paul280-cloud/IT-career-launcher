# IT Career Launcher: Phase One Audit

Audit date: 10 Dec 2026. Scope: the repo as committed plus uncommitted work (Phases 1-4, tailored-CV scoring). Read-only; no code was changed for this report.

Method: file inventory, code read-through, `tsc`/`eslint` runs, and the `npm run check` output you pasted (17 tests passing, build OK). Items I could not verify from the code are marked **(unverified)**.

## What exists today

Stack: React 18 + Vite + TypeScript + Tailwind, Supabase (Postgres, Auth, RLS), Vitest. About 3,700 lines. Working features: email/password auth, a full master profile (education, work, skills, certifications, projects), job intake, a rule-based legitimacy check, a keyword fit score, template-based CV and cover-letter generation, three CV download formats (template PDF, plain ATS PDF, Markdown), and a per-CV score with verdict.

## Findings

### CRITICAL

1. **No server-side layer exists.** There is no Edge Function or API. Every AI feature in the brief (recruiter engine, interview optimiser, application answers) needs an LLM key, and that key must never ship to the browser. Nothing can safely call a model until a server layer is added. Same for browser automation (Phase Seven), which cannot run in the browser.
2. **Application automation has no safe architecture yet.** It needs a server-side worker, per-application user approval recorded in the database, and an audit log. None of that exists. Do not start it before item 1.

### HIGH

3. **AI features are keyword stand-ins, and the UI is honest about it, but the results are weak.** Legitimacy, fit score and CV tailoring use fixed word lists. Real postings written in plain language (the Daimler one) produce 0 or "not enough to judge". This is the biggest product gap against the brief.
4. **Legitimacy check never looks at the employer.** It scans pasted text only. It does not fetch the URL, check the domain, compare the company website, or store source links. The brief's "domain credibility, official site, verification date with source links" is mostly unbuilt (only a checked-at date exists).
5. **No CV upload.** Users cannot upload PDF or DOCX; the master CV is typed in by hand. No parsing, no extraction.
6. **No DOCX export, no CV editing or preview.** Only PDF (two builders) and Markdown. Tailored CVs cannot be edited after generation.
7. **No application tracking.** The Applications nav item is a placeholder; there is no status pipeline, no outcomes, no learning loop.
8. **No interview preparation.** Placeholder only.
9. **Sign-up flow may break if Supabase email confirmation is on (unverified).** `SignUpScreen` navigates to `/profile` straight after sign-up. With confirmation enabled there is no session yet, so the guard sends the user to login with no explanation.
10. **Fit score is not evidence-based as the brief requires.** It has no mandatory vs preferred split, no explanation of method per criterion, and no recognition of projects/internships/transferable skills beyond word matches.

### MEDIUM

11. **Test coverage is thin.** Pure logic is tested (generator, fit score, legitimacy); there are no tests for data-layer functions, the profile screen (649 lines, the largest file), jobs screens, CV screens or PDF output.
12. **Duplicate PDF builders** (`cvPdf.ts` and `cvTemplatePdf.ts`) with overlapping layout code.
13. **`ProfileScreen.tsx` is 649 lines** with a generic repeatable-section component that relies on casts. Hard to extend (preferences, availability, location are in the brief but not modelled).
14. **Missing profile fields the brief needs:** availability, location preferences, target roles list, work authorisation. Only a single free-text target role exists.
15. **No data validation.** URLs, phone, dates (end before start) are not validated. Duplicate skills are possible (your profile currently lists "HTML & CSS" twice).
16. **Bundle is about 815 kB** because of jsPDF/html2canvas. Not code-split.
17. **`npm audit` reports 10 vulnerabilities (3 critical)** from your install output. I have not inspected which packages; likely transitive and dev-only, but needs triage **(unverified)**.
18. **Error handling is inconsistent.** Some screens show errors (profile, CV), others swallow them (job list load, delete job, recheck).
19. **Dashboard is static.** It shows three links, no real data, charts or progress.
20. **Password rules are minimal** (6 characters, no reset-password flow, no log-in error differentiation).

### LOW

21. `tsconfig.app.tsbuildinfo` is committed; should be gitignored.
22. One lint warning in `AuthContext.tsx` (hook exported next to a component).
23. React Router future-flag warnings in tests.
24. Unused dev dependency `@testing-library/user-event`.
25. `.input` style is used on the profile and jobs screens but not on the login/sign-up forms.
26. The "Analyse Job" nav item lands on a placeholder instead of the latest job.
27. Dark theme: none. Accessibility: no `aria-` attributes anywhere, no focus management, no skip link, colour contrast not checked. Responsive layouts exist but have not been reviewed on every screen.

### What is good (preserve)

- RLS is enabled on every table with owner-only policies.
- No secrets in git (`.env` is ignored; only the publishable key is used in the browser).
- The "never fabricate" rule is enforced in the generator and covered by tests.
- Honest UI copy about the limits of the keyword checks.
- Clean typecheck, small focused library modules, working CI-style `npm run check`.

## Prioritised improvement plan

| Order | Work | Why first |
|---|---|---|
| 1 | Add a server layer (Supabase Edge Functions) and a provider-agnostic AI client with a mock mode | Unblocks everything AI-related; keeps keys off the client |
| 2 | Fix quick bugs: sign-up confirmation flow, error handling gaps, gitignore, validation, duplicate skills | Cheap, removes visible rough edges |
| 3 | Design system plus dark mode plus accessibility pass plus real dashboard | Brief's UI/UX phase; mostly independent of AI |
| 4 | Application tracking pipeline (statuses, outcomes) | Needed by interview engine and automation; no AI cost |
| 5 | CV upload (PDF/DOCX parsing), editing, DOCX export | Core user value |
| 6 | Real AI: recruiter engine, evidence-based scoring, ATS readiness, Interview Chance Optimiser, cover letters, application answers | Needs items 1 and a paid API key |
| 7 | Employer verification with real domain/source checks | Needs server layer |
| 8 | Application assistant with approval gates | Last; highest risk |

## Decisions needed from you

1. Do you want to add an LLM API key now, or stay in mock mode a while longer? (Order above changes.)
2. Which provider (OpenAI per the original brief, or Anthropic)?
3. Is Supabase email confirmation turned on for this project?

## Not covered

The brief ended mid-sentence in Phase Eight ("Also help candidates answer common application questions"). Phases Nine onward (if any) were not received, so they are not in this audit.

## Progress log

### 10 Dec 2026: quick fixes and UI foundation

Addressed: #9 (sign-up now handles email confirmation), #15 (URL, date-order, required-field and duplicate-skill validation, with tests), #18 (load/delete/recheck errors now shown), #19 (dashboard now shows real data: counts, average CV fit, profile completeness, employer-check chart, recent jobs), #21, #22, #24, #25, #27 (partly).

Added: design tokens (CSS variables) and a light/dark theme with a toggle that follows the system setting by default; skip link, labelled navigation landmarks, visible keyboard focus, `role="alert"` on errors, reduced-motion support, progress bar semantics. Text/background pairs in both themes were calculated at 5.4:1 to 16:1 (WCAG AA needs 4.5:1).

Not yet done from #27: a full screen-by-screen review on phone/tablet/desktop in a real browser, and a screen-reader pass. These need manual testing.

Still open: #1-#8, #10-#14, #16, #17, #20, #23, #26.

### 11 Dec 2026: application tracking

Addressed #7. Added `applications` and `application_events` tables (RLS), an Applications screen (status, dates, reference number, notes, history, interview rate), a "Start tracking" card on each job, and dashboard tiles. Statuses are recorded by the user; the app does not submit applications.

### 11 Dec 2026: CV import/export, server layer, interview prep, employer checks, preferences, answers, dependency upgrades

- **CV upload and DOCX export:** PDF and Word CVs are read in the browser (no upload), parsed into contact details, summary and skills, and imported only after review; existing profile fields are never overwritten. Tailored CVs also download as .docx. CV page preview now renders formatted text.
- **Server layer:** `recruiter-review` Supabase Edge Function with a provider-agnostic AI client (Anthropic adapter). Runs in mock mode until `AI_PROVIDER` and `ANTHROPIC_API_KEY` are set as secrets. Every strength the model returns must quote the candidate's own profile text or it is dropped; no scores or interview predictions.
- **Interview preparation:** rule-based questions from the job's detected skills, with evidence lines taken only from the candidate's own work and projects; honest tips for skills the candidate lacks.
- **Employer verification (no paid service):** contact-email and link domain compared with the company name, URL shorteners, chat/social/classifieds sources, plain http, advance-fee and gift-card wording, chat-app interviews, guaranteed-income claims, plus a "verify this employer yourself" checklist. These checks cannot prove a company exists.
- **Job preferences:** availability, work arrangement, preferred locations and work authorisation on the profile.
- **Application answers:** drafts for common application questions from profile data. Facts only from set preferences, narrative answers are labelled starting points with `[brackets]` to replace, salary is never drafted, and "Copy" unlocks only after the candidate edits and approves. Nothing is submitted.
- **Performance and security:** screens are lazy-loaded (main bundle about 850 kB down to about 420 kB). jsPDF, React Router, Vite, Vitest and the React plugin upgraded; `npm audit` reports 0 vulnerabilities.

Still open: a real AI key (switches on the recruiter review and enables evidence-based fit scoring), real third-party employer lookups, a full responsive and screen-reader review, a one-time `docs` refresh of the roadmap.
