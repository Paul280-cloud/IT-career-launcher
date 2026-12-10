import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { createJobWithLegitimacyCheck, listJobs, type Job } from "../../lib/jobs";
import { LegitimacyBadge } from "../../components/LegitimacyBadge";
import { errorMessage } from "../../lib/errors";

export function JobsScreen() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [rawDescription, setRawDescription] = useState("");

  useEffect(() => {
    if (!user) return;
    listJobs(user.id)
      .then(setJobs)
      .catch((err) => setError(errorMessage(err, "Couldn't load your jobs.")))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError(null);
    try {
      const job = await createJobWithLegitimacyCheck({
        profileId: user.id,
        title,
        companyName,
        sourceUrl,
        rawDescription,
      });
      setJobs([job, ...jobs]);
      setTitle("");
      setCompanyName("");
      setSourceUrl("");
      setRawDescription("");
      setAdding(false);
    } catch (err) {
      setError(errorMessage(err, "Something went wrong analysing this job — please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">Find IT Jobs</h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Paste a job posting's link and description. We'll run a quick legitimacy check for
            common scam signals before you spend any time on it.
          </p>
        </div>
        <button
          onClick={() => setAdding((a) => !a)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          {adding ? "Cancel" : "+ Add a job"}
        </button>
      </div>

      <p className="rounded-md border border-line bg-surface-container px-4 py-3 text-sm text-on-surface-variant">
        <strong className="font-semibold text-on-surface">About this check:</strong> right now this
        is a rule-based scan for known scam patterns (upfront fees, WhatsApp-only contact, no
        company website, and similar), not a true AI assessment — that's planned once an OpenAI
        key is added. Treat GREEN as "no obvious red flags found", not a guarantee.
      </p>

      {adding && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-line bg-card p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Job title</span>
              <input
                className="input mt-1"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Company name</span>
              <input
                className="input mt-1"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </label>
            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-on-surface">Job posting URL</span>
              <input
                className="input mt-1"
                placeholder="https://..."
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
              />
            </label>
            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-on-surface">Job description (paste the full text)</span>
              <textarea
                className="input mt-1"
                rows={8}
                required
                value={rawDescription}
                onChange={(e) => setRawDescription(e.target.value)}
              />
            </label>
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {submitting ? "Checking…" : "Add & check this job"}
          </button>
        </form>
      )}

      {!adding && error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-on-surface-variant">Loading your jobs…</p>
      ) : jobs.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          No jobs added yet. Paste one in to get started.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-card">
          {jobs.map((job) => (
            <li key={job.id} className="flex items-center justify-between gap-4 p-4">
              <div>
                <Link
                  to={`/analyse/${job.id}`}
                  className="font-medium text-on-surface hover:text-primary"
                >
                  {job.title || "Untitled role"}
                </Link>
                <p className="text-sm text-on-surface-variant">{job.company_name || "Unknown company"}</p>
              </div>
              <div className="flex items-center gap-3">
                {job.fit_score !== null && (
                  <span className="text-sm font-semibold text-on-surface-variant">
                    {job.fit_score}/100 fit
                  </span>
                )}
                <LegitimacyBadge rating={job.legitimacy_rating} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
