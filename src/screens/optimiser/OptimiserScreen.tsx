import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs, type Job } from "../../lib/jobs";
import { listCvs, type TailoredCvWithJob } from "../../lib/cvs";
import {
  getProfile, listCertifications, listEducation, listProjects, listSkills, listWorkExperience,
} from "../../lib/profile";
import type { CandidateProfileBundle } from "../../lib/cvGenerator";
import { optimise, type ReviewItem } from "../../lib/optimiser";
import { errorMessage } from "../../lib/errors";
import { getStoredReview, type Review } from "../../lib/aiReview";
import { computeFitScore } from "../../lib/fitScore";
import { planKeywords, type KeywordAdvice } from "../../lib/keywordPlan";

function tone(score: number | null): string {
  if (score === null) return "text-on-surface-variant";
  if (score >= 70) return "text-green-700 dark:text-green-400";
  if (score >= 40) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

const STATUS: Record<ReviewItem["status"], { icon: string; text: string }> = {
  ok: { icon: "✓", text: "OK" },
  warn: { icon: "!", text: "Check" },
  fail: { icon: "✗", text: "Fix" },
};

export function OptimiserScreen() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [cvs, setCvs] = useState<TailoredCvWithJob[]>([]);
  const [bundle, setBundle] = useState<CandidateProfileBundle | null>(null);
  const [jobId, setJobId] = useState(params.get("job") ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.email) return;
    const email = user.email;
    Promise.all([
      listJobs(user.id), listCvs(user.id), getProfile(user.id), listEducation(user.id),
      listWorkExperience(user.id), listSkills(user.id), listCertifications(user.id), listProjects(user.id),
    ])
      .then(([j, c, profile, education, work, skills, certifications, projects]) => {
        setJobs(j);
        setCvs(c);
        setJobId((cur) => (cur && j.some((x) => x.id === cur) ? cur : (j[0]?.id ?? "")));
        if (profile) setBundle({ profile, email, education, work, skills, certifications, projects });
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your data.")))
      .finally(() => setLoading(false));
  }, [user]);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const cv = useMemo(
    () => cvs.filter((c) => c.job_id === jobId).sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] ?? null,
    [cvs, jobId]
  );
  const [storedReview, setStoredReview] = useState<Review | null>(null);
  useEffect(() => {
    let live = true;
    setStoredReview(null);
    if (jobId) getStoredReview(jobId).then((r) => { if (live) setStoredReview(r?.review ?? null); }).catch(() => {});
    return () => { live = false; };
  }, [jobId]);

  const keywordAdvice = useMemo<KeywordAdvice[] | null>(() => {
    if (!job || !bundle) return null;
    let keywords: Array<{ term: string; kind: "essential" | "preferred" | "general" }> = storedReview?.keywords ?? [];
    if (keywords.length === 0) {
      // No AI review yet: fall back to the fixed skill vocabulary the rule-based fit score uses.
      const corpusText = bundle.skills.map((x) => x.name).join(", ");
      const fit = computeFitScore(corpusText, job.raw_description);
      keywords = [...fit.matchedSkills, ...fit.missingSkills].map((term) => ({ term, kind: "general" as const }));
    }
    if (keywords.length === 0) return null;
    return planKeywords({
      keywords,
      cvText: cv?.cv_content ?? "",
      skills: bundle.skills.map((x) => x.name),
      evidenceItems: [
        ...bundle.work.map((w) => `${w.job_title} ${w.employer} ${w.description ?? ""}`),
        ...bundle.projects.map((x) => `${x.name} ${x.description ?? ""}`),
      ],
    });
  }, [job, bundle, cv, storedReview]);

  const result = useMemo(() => {
    if (!job || !bundle) return null;
    return optimise({
      bundle,
      job: { id: job.id, title: job.title, companyName: job.company_name, text: job.raw_description },
      cv: cv ? { jobId: cv.job_id, content: cv.cv_content, coverLetter: cv.cover_letter_content } : null,
    });
  }, [job, bundle, cv]);

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Interview Chance Optimiser</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          A recruiter-style first screening of your application for one job: what could get you shortlisted,
          what could get you rejected, and what to fix first. These are checklist scores, not the chance of
          getting an interview.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {jobs.length === 0 ? (
        <p className="text-on-surface-variant">
          Save a job first in <Link to="/jobs" className="text-primary hover:underline">Find IT Jobs</Link>.
        </p>
      ) : (
        <>
          <div>
            <label htmlFor="opt-job" className="block text-sm font-medium text-on-surface">Job</label>
            <select id="opt-job" className="input mt-1" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title} — {j.company_name}</option>
              ))}
            </select>
            {!cv && (
              <p className="mt-2 text-sm text-on-surface-variant">
                No tailored CV for this job yet.{" "}
                <Link to={`/analyse/${jobId}`} className="text-primary hover:underline">Generate one</Link> to include the ATS check.
              </p>
            )}
          </div>

          {result && (
            <>
              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">Recruiter scorecard</h2>
                <ul className="mt-3 divide-y divide-line">
                  {result.scorecard.map((s) => (
                    <li key={s.name} className="flex items-start gap-4 py-2">
                      <span className={`w-16 shrink-0 text-xl font-bold ${tone(s.score)}`}>{s.score === null ? "n/a" : s.score}</span>
                      <div>
                        <p className="font-medium text-on-surface">{s.name}</p>
                        <p className="text-sm text-on-surface-variant">{s.explanation}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-on-surface-variant">
                  Scores are out of 100 from transparent checks on your profile and CV. They are not a prediction.
                </p>
              </section>

              <div className="grid gap-4 md:grid-cols-2">
                <section className="rounded-lg border border-line bg-card p-5">
                  <h2 className="font-semibold text-on-surface">Why you could be shortlisted</h2>
                  {result.shortlistReasons.length ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface">
                      {result.shortlistReasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-on-surface-variant">Nothing strong yet. See the action plan.</p>
                  )}
                </section>
                <section className="rounded-lg border border-line bg-card p-5">
                  <h2 className="font-semibold text-on-surface">Why you could be rejected</h2>
                  {result.rejectionRisks.length ? (
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface">
                      {result.rejectionRisks.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-on-surface-variant">No major risks found by these checks.</p>
                  )}
                  {result.preferredMissing.length > 0 && (
                    <p className="mt-2 text-xs text-on-surface-variant">
                      Nice-to-have skills you lack: {result.preferredMissing.join(", ")}.
                    </p>
                  )}
                </section>
              </div>

              {keywordAdvice && (
                <section className="rounded-lg border border-line bg-card p-5">
                  <h2 className="font-semibold text-on-surface">Keyword placement</h2>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    {storedReview && storedReview.keywords.length > 0
                      ? "Keywords come from the posting (checked against its text)."
                      : "No AI review saved for this job, so this uses the built-in skill list. Run the AI review for more."}
                    {!cv && " Generate a tailored CV to check which keywords it already contains."}
                  </p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {keywordAdvice.map((k) => (
                      <li key={k.term} className="text-on-surface">
                        <span aria-hidden="true">{k.state === "on_cv" ? "✓" : "•"}</span>{" "}
                        <span className="font-medium">{k.term}</span>{" "}
                        <span className="text-xs text-on-surface-variant">({k.kind})</span>
                        <span className="block pl-4 text-on-surface-variant">
                          {k.advice}
                          {k.snippet && <> From your profile: “{k.snippet}”</>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">Action plan</h2>
                {result.actions.length ? (
                  <ol className="mt-2 space-y-2">
                    {result.actions.map((a, i) => (
                      <li key={i} className="text-sm text-on-surface">
                        <span className="mr-2 rounded bg-surface-container px-1.5 py-0.5 text-xs font-medium">P{a.priority}</span>
                        {a.action} <span className="text-on-surface-variant">{a.why}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-2 text-sm text-on-surface-variant">Nothing urgent. Do the final review below.</p>
                )}
                <p className="mt-3 text-xs text-on-surface-variant">
                  Only add a skill to your profile once it's true. We never suggest claiming something you haven't done.
                </p>
              </section>

              {cv && (
                <section className="rounded-lg border border-line bg-card p-5">
                  <h2 className="font-semibold text-on-surface">ATS readiness: {result.ats.score}/100</h2>
                  <ul className="mt-2 space-y-1 text-sm">
                    {result.ats.checks.map((c, i) => (
                      <li key={i} className="text-on-surface">
                        <span aria-hidden="true">{c.pass ? "✓" : "✗"}</span>{" "}
                        <span className="sr-only">{c.pass ? "Passed: " : "Failed: "}</span>
                        {c.label}
                        {!c.pass && <span className="block pl-5 text-on-surface-variant">{c.fix}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">Final application review</h2>
                <ul className="mt-2 space-y-2 text-sm">
                  {result.finalReview.map((r, i) => (
                    <li key={i} className="text-on-surface">
                      <span className="mr-2 inline-block w-14 font-medium">
                        <span aria-hidden="true">{STATUS[r.status].icon}</span> {STATUS[r.status].text}
                      </span>
                      <strong>{r.label}.</strong> <span className="text-on-surface-variant">{r.detail}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-on-surface-variant">
                  This app doesn't submit applications. Apply on the employer's site, then record it under Applications.
                </p>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
