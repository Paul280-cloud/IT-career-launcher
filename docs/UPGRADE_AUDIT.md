# Upgrade audit and roadmap: interview-focused AI recruitment system

Date: 12 Dec 2026. Read-only audit. No application code was changed for this document.

Everything under "Verified current state" was checked against the repository on this date. Anything I could not check is labelled **unverified**.

## 1. Verified current state

**Stack:** React 18, Vite 8, TypeScript, React Router 7, Tailwind 3, Supabase (Postgres, Auth, RLS, one Edge Function), Vitest 5, jsPDF, docx, mammoth, pdfjs-dist. About 2,900 lines in `src/lib`, 3,300 in screens and components. `npm audit` reports 0 vulnerabilities (last run 11 Dec).

**Tests:** 84 passing at the last full run (commit 652916f). The working tree has uncommitted CV-editing changes with 2 extra tests in `tests/cvModel.test.ts` (expected total 86). **Unverified:** the user has not run `npm run check` on those changes yet. They must be run, committed and merged before upgrade work starts, so the baseline is clean.

**Database tables (all owner-only RLS):** profiles (with job preferences), education, work_experience, skills, certifications, projects, jobs, tailored_cvs, applications, application_events. Applications already link to a CV (`cv_id`) and a job.

**Routes:** /dashboard, /profile, /profile/import, /jobs, /analyse/:jobId, /cvs, /cvs/:cvId, /applications, /optimiser, /answers, /interview-prep. /analyse and /settings are placeholders.

**Edge Function:** `recruiter-review` exists and is deployed. It requires a signed-in user, validates the model's JSON, and drops any "strength" whose quoted evidence is not in the candidate's text. With no `AI_PROVIDER` / `ANTHROPIC_API_KEY` secret it returns a "not switched on" message and fabricates nothing.

## 2. Gap analysis against the 10 requested features

### Feature 1: Real AI recruiter
- **Exists:** secure server-side function, Anthropic adapter, anti-fabrication validation, one UI card on the job page.
- **Gaps:**
  - No API key is set, so nothing is live and nothing real has been tested.
  - The output schema is small (summary, strengths, gaps, notes). It has no mandatory vs preferred split, transferable skills, missing qualifications, or rejection reasons.
  - Results are not stored, so each click costs money and results vanish.
  - No retry button, no rate limit and no per-user usage cap. Once a key is on, anyone signed in can spend your money.
  - `Access-Control-Allow-Origin` is `*`. Acceptable because requests need a user token, but it should be tightened for production.
  - Only the job page uses it; no other feature consumes AI output.
- **Note on "remove mock responses":** the mock mode returns no fake analysis, only a "not enabled" message. The rule-based scores elsewhere are a labelled fallback, not mock data. I recommend keeping them as a fallback when AI is unavailable, clearly labelled.

### Feature 2: Advanced job matching
- **Exists:** keyword overlap against a fixed list of about 70 skills (`fitScore.ts`); mandatory vs preferred wording check and qualification-level check in `optimiser.ts`.
- **Gaps:**
  - Cannot see any skill outside the fixed list (for example, it found only 3 skills in a Postbank internship).
  - No semantic matching: "help desk" vs "service desk", or "built REST endpoints" vs "API development".
  - No seniority, location or work-arrangement matching, even though the profile now holds location, work arrangement and availability.
  - Scores are not explained per criterion beyond one line.
- **Constraint:** real semantic matching needs an LLM or embeddings, so it depends on Feature 1 being live.

### Feature 3: Advanced ATS analysis
- **Exists:** 7 checks on the tailored CV text; keyword coverage limited to the fixed skill list.
- **Gaps:**
  - No job-specific keyword extraction beyond the fixed list.
  - No "where to put this keyword" guidance.
  - No original vs tailored comparison. The uploaded original CV is not stored anywhere (import only copies fields), so there is nothing to compare against unless we add storage.
  - The generator only reorders profile data; it does not improve wording.
- **Confirmed bug:** the "Download using your template" PDF is built from the profile bundle (`cvTemplatePdf.ts`), so it ignores CV edits. The .docx, plain ATS PDF and .md follow the edited text. This is the inconsistency you named. Fix: render every export from one shared CV model derived from the saved text (see Phase 3).
- **Open design question:** after editing, a user could add things not on their profile. "Never fabricate" is then a user responsibility. The app can warn, and can flag edited claims (skills, employers, qualifications) that are not on the profile.

### Feature 4: Interview Chance Optimiser 2.0
- **Exists:** scorecard (7 items), shortlisting and rejection lists, action plan, ATS list, final review checklist.
- **Gaps:**
  - No "recruiter first impression" section.
  - Actions cannot be applied in one click, so there is no re-run and no before/after comparison or "resolved" tracking.
  - Assessments are not saved, so there is no history to compare.

### Feature 5: Job application assistant
- **Exists:** application answers (copy only, approval gate), application tracking.
- **Gaps:** no URL reading, no requirement or document extraction, no form-field mapping, no confirmation capture.
- **Hard constraints (not code problems):**
  - A browser cannot fetch other sites (CORS). Reading a job URL needs a server fetch. That needs an allow-list and private-address blocking to avoid server-side request forgery.
  - Supabase Edge Functions cannot run a real browser. True form automation needs a separate hosted worker (for example Playwright on a small server). That is new infrastructure and a security and cost decision.
  - Many sites (LinkedIn, PNet, Indeed) forbid automated access in their terms, require login, or use CAPTCHAs. You said not to bypass these. So automation will only ever work on a minority of employer sites.
  - Applications must never be submitted without explicit approval. The submit action must be done by the user, or by an approved step with a visible final confirmation.
- **Recommendation:** build the guided assistant (read the page, list requirements and documents, map fields, side-by-side copy panels, record confirmation). Decide automation later, after seeing how many target sites allow it.

### Feature 6: Mock interview simulator
- **Exists:** static question list in `interviewPrep.ts`.
- **Gaps:** everything else: one-question-at-a-time flow, answer scoring, feedback, example answers, history, repeat practice. Technical accuracy and quality of feedback require the LLM. A rule-based fallback can only judge structure (length, STAR parts, relevant keywords), and it must say so.
- **New tables needed:** interview_sessions, interview_answers.

### Feature 7: Interview conversion analytics
- **Exists:** counts by status, an interview rate (interviews / applied), a `reached_interview` flag, status history events with timestamps, `cv_id` and `applied_at`.
- **Gaps:**
  - No "assessment received" status and no employer-response date.
  - Jobs have no category (support, developer, security, data and so on), so category comparison is impossible.
  - No trend charts.
  - No approach labels (for example "applied with a tailored CV vs generic").
  - The rate is currently defined slightly differently from your formula; I will align it to: interview invitations ÷ submitted applications × 100.
- **Honesty guard:** with few applications, comparisons are noise. The UI should show counts next to every percentage and say when the sample is too small to compare.

### Feature 8: Career improvement engine
- **Exists:** nothing beyond the missing-skills list per job.
- **Needs:** new tables (goals, learning items, progress), aggregation of missing skills across saved jobs, and a source of learning resources.
- **Risk:** AI-generated links and course names are often wrong or invented. I recommend a small curated list of well-known free resources that I check, plus AI used only to choose and order them. **Unverified:** I have not checked any resource URLs yet.

### Feature 9: UI/UX
- **Findings:**
  - Navigation has 8 flat items on mobile and wraps awkwardly. The new Optimiser and Answers pages are only reachable from the job page.
  - The placeholder pages (/analyse, /settings) look unfinished.
  - The Profile page is one 700-line page with many forms.
  - Most pages have few responsive breakpoints (1 to 7 per screen).
  - Loading states are plain text.
  - No real device testing has happened. I cannot do it from here. It needs you on a phone and with a screen reader.

### Feature 10: Testing
- **Exists:** unit tests for pure logic and two routing tests.
- **Gaps:**
  - No component or screen tests, no end-to-end test, and no tests that exercise Supabase calls.
  - The Edge Function has validation tests but has never run against a real model.
- **Constraint:** my sandbox cannot run the test suite or reach the npm registry. All test runs happen on your Mac, and I can only claim what your output shows. The requested end-to-end journey (register through mock interview, including "interview invitation received") needs a browser test tool such as Playwright plus a test Supabase project. A fully automated journey also requires either a test account or mocked auth, so it needs your decision. Real-AI steps cannot be asserted exactly, only checked for shape.

## 3. Risks to plan for
1. **Cost and abuse once AI is on:** needs per-user daily limits, input caps (already 12,000 characters), and cached results.
2. **Prompt injection:** job text is untrusted. The current prompt treats it as data and the output is validated. This must stay for every new AI endpoint.
3. **Privacy:** sending CV text to an AI provider is a data transfer. The UI must say so, and users should be able to opt out (rule-based mode).
4. **Hallucination:** every AI claim about the candidate must quote profile text and be checked server-side, as the current function does.
5. **Scope:** Features 5 and 8 contain parts that depend on outside services and cannot be completed purely in code.
6. **Scores:** every score stays an assessment criterion, never a probability of an interview.

## 4. Decisions needed before Phase 2
1. **AI key:** do you have an Anthropic API key and a monthly spend limit you're comfortable with? Without it Phases 2 to 4 and 6 can be built and tested for shape, but not proven against a real model.
2. **Job URL reading:** allow a server function to fetch public job pages (with safety limits), or stay paste-only?
3. **Application automation:** guided assistant only (recommended), or also plan a separate hosted browser worker later?
4. **Learning resources:** curated list checked by me (recommended) vs AI-suggested.
5. **End-to-end testing:** are you happy to add Playwright and a separate test Supabase project?

### Decisions recorded (12 Dec 2026)
1. **AI key:** yes, the owner will set up an Anthropic key. Build against the real model with per-user daily limits. Item 5 below (end-to-end testing) is still open; it is decided in Phase 9.
2. **Job URLs:** yes, server-side fetch of public pages with safety limits (public addresses only, size and time limits, no login-gated sites). Pasting text stays supported.
3. **Automation:** guided assistant now; revisit a separate hosted browser worker later.
4. **Learning resources:** a curated list that I verify; the AI only chooses and orders items.

## 5. Roadmap (matches your phases; each ends with a report)

For every phase I will report: files changed, features implemented, tests completed (as shown by your `npm run check` output), errors found, remaining work.

**Phase 1 (this document):** audit. Exit: you approve the roadmap and answer the decisions above. First, commit the pending CV-editing work after your check passes.

**Phase 2: Real AI recruiter.**
- Extend the function's schema: mandatory vs preferred requirements, demonstrated vs missing skills with evidence quotes, transferable skills, missing qualifications, rejection reasons, improvements.
- Server-side validation of every field, per-user daily limit table, result storage, retry button and clear loading and error states.
- Tighten CORS.
- Exit: unit tests for validation and limits; live check on a real posting once a key is set.

**Phase 3: Matching and ATS.**
- One shared CV model for every export, so the template PDF, .docx, ATS PDF and .md all reflect the latest saved CV.
- Job-specific keyword extraction (AI with a rule-based fallback).
- Keyword placement guidance.
- Store the imported original CV text (new column or table) so original vs tailored can be compared.
- Flag edited claims not found on the profile.
- Multi-criteria match explanation, including location, work arrangement and seniority.
- Entry-level handling: do not penalise graduates when the posting accepts them.

**Phase 4: Optimiser 2.0.**
- Add recruiter first impression.
- Save assessments.
- "Apply" actions for safe changes (for example adding a missing profile field or regenerating the CV).
- Re-run and compare before and after, and show resolved weaknesses.

**Phase 5: Application assistant (guided).**
- URL read on the server with safety limits.
- Extract employer, requirements and documents.
- Field mapping, side-by-side copy panels, final approval screen, confirmation capture into Applications.
- No auto-submit.

**Phase 6: Mock interviews.**
- Sessions and answers tables, one question at a time, scoring on the six criteria, improved example answers using only the candidate's real experience, repeat practice.
- Rule-based fallback labelled as limited.

**Phase 7: Conversion analytics.**
- Add assessment and response fields and a job category.
- Align the interview rate formula.
- Trend charts over time and breakdowns by category and by CV version, with sample-size warnings.
- Only real recorded outcomes.

**Phase 8: Career improvement.**
- Goals and progress tables, missing skills aggregated from saved jobs, curated free resources, project and exercise suggestions, progress tracking.

**Phase 9: UI/UX, testing and deployment checks.**
- Navigation grouping, mobile layout, empty and loading states.
- Component tests and a Playwright journey.
- Full `npm run check`.
- Deployment checklist (secrets, CORS, Supabase settings).
- Manual phone and screen-reader pass (you).
- UI/UX items are applied through the earlier phases as each feature lands.

## 6. What I will not claim
- A feature "works" only when it has passed tests you ran, plus a manual check for anything involving a real AI model or a real website.
- Nothing will be called complete if it depends on a missing key, and the report will say exactly what is untested.

## 7. Progress log (updated at the end of Phase 9)

| Phase | Status | Notes |
|---|---|---|
| 1 Audit | Done | This document. |
| 2 AI recruiter | Done, verified live | Server-side AI with cache, daily limit, grounded quotes. |
| 3 Matching and ATS | Done, verified live | Shared CV model, keyword plan, match breakdown, original-CV compare. |
| 4 Optimiser 2.0 | Done, verified live | First impression, snapshots, AI wording, scorecard from AI review. |
| 5 Application assistant | Done, mostly verified | Job-link reader and guided application. Not seen live: LinkedIn refusal, recording a real submission. |
| 6 Mock interviews | Done, verified live | Six criteria, grounded example answers. Summary screen not seen live. |
| 7 Conversion analytics | Merged | Analytics screen and new Applications fields not confirmed with screenshots. |
| 8 Career plan | Done, verified live | Skill gaps, 10 checked free resources, goals, optional AI 4-week plan. |
| 9 Polish and checks | In progress | Settings page, tidier menu, deployment checklist (`docs/DEPLOYMENT_CHECKLIST.md`). |

Known limits: no browser end-to-end test (needs a separate test Supabase project); mock-interview questions use the built-in skill list, so jobs with unusual skills get few skill questions; the plan AI can mention tools by name that are not on the checked resource list.
