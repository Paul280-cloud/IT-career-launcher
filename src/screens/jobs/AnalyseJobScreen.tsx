import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { calculateFitScore, deleteJob, getJob, recheckLegitimacy, type Job } from "../../lib/jobs";
import { generateAndSaveCv } from "../../lib/cvs";
import {
  getApplicationForJob,
  startTracking,
  STATUS_LABELS,
  type Application,
} from "../../lib/applications";
import { useAuth } from "../../context/useAuth";
import { LegitimacyBadge } from "../../components/LegitimacyBadge";
import { VERIFICATION_STEPS } from "../../lib/legitimacyCheck";
import { errorMessage } from "../../lib/errors";
import { requestRecruiterReview, type ReviewResponse } from "../../lib/aiReview";
import { getCandidateCorpus } from "../../lib/profile";

function scoreColor(score: number): string {
  if (score >= 70) return "text-green-700 dark:text-green-400";
  if (score >= 40) return "text-amber-700 dark:text-amber-400";
  return "text-red-700 dark:text-red-400";
}

export function AnalyseJobScreen() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [rechecking, setRechecking] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [generatingCv, setGeneratingCv] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [application, setApplication] = useState<Application | null>(null);
  const [tracking, setTracking] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [review, setReview] = useState<ReviewResponse | null>(null);

  async function handleReview() {
    if (!job || !user) return;
    setReviewing(true);
    setReviewError(null);
    try {
      const candidate = await getCandidateCorpus(user.id);
      setReview(await requestRecruiterReview(job.raw_description, candidate));
    } catch (err) {
      setReviewError(errorMessage(err, "Couldn't get an AI review."));
    } finally {
      setReviewing(false);
    }
  }

  useEffect(() => {
    if (!jobId) return;
    getJob(jobId)
      .then(setJob)
      .catch((err) => setPageError(errorMessage(err, "Couldn't load this job.")))
      .finally(() => setLoading(false));
  }, [jobId]);

  useEffect(() => {
    if (!jobId) return;
    getApplicationForJob(jobId)
      .then(setApplication)
      .catch(() => setApplication(null));
  }, [jobId]);

  async function handleStartTracking() {
    if (!job) return;
    setTracking(true);
    setPageError(null);
    try {
      setApplication(await startTracking(job.profile_id, job));
    } catch (err) {
      setPageError(errorMessage(err, "Couldn't start tracking this job."));
    } finally {
      setTracking(false);
    }
  }

  async function handleRecheck() {
    if (!job) return;
    setRechecking(true);
    setPageError(null);
    try {
      setJob(await recheckLegitimacy(job));
    } catch (err) {
      setPageError(errorMessage(err, "Couldn't re-check this job."));
    } finally {
      setRechecking(false);
    }
  }

  async function handleCalculateFitScore() {
    if (!job) return;
    setScoring(true);
    setScoreError(null);
    try {
      setJob(await calculateFitScore(job));
    } catch (err) {
      setScoreError(errorMessage(err, "Something went wrong calculating your fit score — please try again."));
    } finally {
      setScoring(false);
    }
  }

  async function handleDelete() {
    if (!job) return;
    setPageError(null);
    try {
      await deleteJob(job.id);
      navigate("/jobs");
    } catch (err) {
      setPageError(errorMessage(err, "Couldn't delete this job."));
    }
  }

  async function handleGenerateCv() {
    if (!job || !user?.email) return;
    setGeneratingCv(true);
    setCvError(null);
    try {
      const cv = await generateAndSaveCv(job.profile_id, user.email, job);
      navigate(`/cvs/${cv.id}`);
    } catch (err) {
      setCvError(errorMessage(err, "Something went wrong generating your CV — please try again."));
    } finally {
      setGeneratingCv(false);
    }
  }

  if (loading) {
    return <p className="text-on-surface-variant">Loading…</p>;
  }

  if (!job) {
    return (
      <div>
        <p role="alert" className="text-on-surface-variant">
          {pageError ?? "That job couldn't be found."}
        </p>
        <Link to="/jobs" className="mt-2 inline-block text-sm font-medium text-primary">
          Back to Find IT Jobs
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/jobs" className="text-sm font-medium text-primary">
          ← Back to Find IT Jobs
        </Link>
      </div>
      {pageError && (
        <p role="alert" className="text-sm text-danger">
          {pageError}
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">{job.title || "Untitled role"}</h1>
          <p className="mt-1 text-on-surface-variant">{job.company_name || "Unknown company"}</p>
          {job.source_url && (
            <a
              href={job.source_url}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-sm text-primary hover:underline"
            >
              View original posting ↗
            </a>
          )}
        </div>
        <LegitimacyBadge rating={job.legitimacy_rating} />
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Employer legitimacy check</h2>
          <button
            onClick={handleRecheck}
            disabled={rechecking}
            className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
          >
            {rechecking ? "Re-checking…" : "Re-check"}
          </button>
        </div>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-on-surface">
          {job.legitimacy_reasons.map((reason, i) => (
            <li key={i}>{reason}</li>
          ))}
        </ul>
        <details className="mt-3 text-sm text-on-surface">
          <summary className="cursor-pointer font-medium text-primary">How to verify this employer yourself</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-on-surface-variant">
            {VERIFICATION_STEPS.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-on-surface-variant">
            This check only reads the posting. It can't confirm a company exists, so a green rating is not proof.
          </p>
        </details>
        {job.legitimacy_checked_at && (
          <p className="mt-3 text-xs text-on-surface-variant">
            Last checked {new Date(job.legitimacy_checked_at).toLocaleString()}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Fit score</h2>
          <button
            onClick={handleCalculateFitScore}
            disabled={scoring}
            className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
          >
            {scoring ? "Calculating…" : job.fit_score === null ? "Calculate fit score" : "Recalculate"}
          </button>
        </div>

        {scoreError && <p className="mt-3 text-sm text-danger">{scoreError}</p>}

        {job.fit_score === null ? (
          <p className="mt-3 text-sm text-on-surface-variant">
            Not calculated yet — make sure your profile is filled in first, then click Calculate.
          </p>
        ) : (
          <>
            <p className={`mt-3 text-4xl font-bold ${scoreColor(job.fit_score)}`}>
              {job.fit_score}
              <span className="text-lg font-medium text-on-surface-variant">/100</span>
            </p>

            {job.fit_score_matched_skills.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-on-surface">Skills you already have</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {job.fit_score_matched_skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-green-300 bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:border-green-700 dark:bg-green-900/40 dark:text-green-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {job.fit_score_missing_skills.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-medium text-on-surface">Skills this job mentions that your profile doesn't show</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {job.fit_score_missing_skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-line bg-surface-container px-2.5 py-0.5 text-xs font-medium text-on-surface-variant"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-on-surface-variant">
              {job.fit_score_notes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>

            {job.fit_score_checked_at && (
              <p className="mt-3 text-xs text-on-surface-variant">
                Last calculated {new Date(job.fit_score_checked_at).toLocaleString()}
              </p>
            )}
          </>
        )}
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Tailored CV & cover letter</h2>
          <button
            onClick={handleGenerateCv}
            disabled={generatingCv}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {generatingCv ? "Generating…" : "Generate tailored CV"}
          </button>
        </div>
        <p className="mt-2 text-sm text-on-surface-variant">
          Builds a CV and cover letter from your real profile — nothing fabricated, just
          reordered and emphasized based on this job's matched skills. Run the fit score check
          first for the best result.
        </p>
        {cvError && <p className="mt-3 text-sm text-danger">{cvError}</p>}
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-on-surface">Interview Chance Optimiser</h2>
          <Link
            to={`/optimiser?job=${job.id}`}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark"
          >
            Review my application
          </Link>
        </div>
        <p className="mt-2 text-sm text-on-surface-variant">
          A recruiter-style screening: scorecard, shortlisting risks, ATS check, action plan and a final review before you apply.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-on-surface">AI recruiter review</h2>
          <button
            onClick={handleReview}
            disabled={reviewing}
            className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
          >
            {reviewing ? "Reviewing…" : "Get AI review"}
          </button>
        </div>
        {reviewError && <p role="alert" className="mt-3 text-sm text-danger">{reviewError}</p>}
        {review?.mode === "mock" && (
          <p role="status" className="mt-3 text-sm text-on-surface-variant">{review.message}</p>
        )}
        {review?.review && (
          <div className="mt-3 space-y-3 text-sm text-on-surface">
            <p>{review.review.summary}</p>
            {review.review.strengths.length > 0 && (
              <div>
                <h3 className="font-medium">Strengths (quoted from your profile)</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-on-surface-variant">
                  {review.review.strengths.map((st, i) => (
                    <li key={i}>{st.point} — “{st.evidence}”</li>
                  ))}
                </ul>
              </div>
            )}
            {review.review.gaps.length > 0 && (
              <div>
                <h3 className="font-medium">Gaps and honest next steps</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-on-surface-variant">
                  {review.review.gaps.map((g, i) => (
                    <li key={i}>{g.point}{g.suggestion ? ` — ${g.suggestion}` : ""}</li>
                  ))}
                </ul>
              </div>
            )}
            {review.review.notes && <p className="text-on-surface-variant">{review.review.notes}</p>}
          </div>
        )}
        <p className="mt-3 text-xs text-on-surface-variant">
          Based only on what is on your profile. It does not predict interviews or job offers.
        </p>
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-on-surface">Application tracking</h2>
          {application ? (
            <Link to="/applications" className="text-sm font-medium text-primary">
              Status: {STATUS_LABELS[application.status]} →
            </Link>
          ) : (
            <button
              onClick={handleStartTracking}
              disabled={tracking}
              className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
            >
              {tracking ? "Starting…" : "Start tracking"}
            </button>
          )}
        </div>
        <p className="mt-2 text-sm text-on-surface-variant">
          This app doesn't submit applications for you. Apply on the employer's site, then
          record the outcome here to see what's working.{" "}
          <Link to={`/answers?job=${job.id}`} className="font-medium text-primary hover:underline">
            Draft answers to common application questions
          </Link>
        </p>
      </div>

      <div className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Job description</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-on-surface">{job.raw_description}</p>
      </div>

      <button onClick={handleDelete} className="text-sm font-medium text-danger">
        Delete this job
      </button>
    </div>
  );
}
