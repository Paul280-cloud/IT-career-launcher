import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs, type Job } from "../../lib/jobs";
import { getCandidateCorpus, listProjects, listWorkExperience } from "../../lib/profile";
import { computeFitScore } from "../../lib/fitScore";
import { buildInterviewPrep } from "../../lib/interviewPrep";
import { errorMessage } from "../../lib/errors";

export function InterviewPrepScreen() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState("");
  const [items, setItems] = useState<string[]>([]);
  const [corpus, setCorpus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listJobs(user.id), listWorkExperience(user.id), listProjects(user.id), getCandidateCorpus(user.id)])
      .then(([j, work, projects, text]) => {
        setJobs(j);
        if (j[0]) setJobId(j[0].id);
        setCorpus(text);
        setItems([
          ...work.map((w) => `${w.job_title} at ${w.employer}: ${w.description ?? ""}`.trim()),
          ...projects.map((p) => `Project ${p.name}: ${p.description ?? ""}`.trim()),
        ]);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your jobs and profile.")))
      .finally(() => setLoading(false));
  }, [user]);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const questions = useMemo(() => {
    if (!job) return [];
    const fit = computeFitScore(corpus, job.raw_description);
    return buildInterviewPrep({
      jobTitle: job.title,
      companyName: job.company_name,
      matchedSkills: fit.matchedSkills,
      missingSkills: fit.missingSkills,
      profileItems: items,
    });
  }, [job, corpus, items]);

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Interview preparation</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Likely questions for a saved job, based on its skills. Answers are yours to write: we only
          point to real things on your profile and never invent experience.
        </p>
        <Link to={jobId ? `/mock-interview?job=${jobId}` : "/mock-interview"} className="mt-2 inline-block rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-dark">
          Practise as a mock interview
        </Link>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {jobs.length === 0 ? (
        <p className="text-on-surface-variant">
          Save a job first in <Link to="/jobs" className="text-primary hover:underline">Find IT Jobs</Link>.
        </p>
      ) : (
        <>
          <div>
            <label htmlFor="prep-job" className="block text-sm font-medium text-on-surface">Job</label>
            <select id="prep-job" className="input mt-1" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title} — {j.company_name}</option>
              ))}
            </select>
          </div>
          <ol className="space-y-3">
            {questions.map((q, i) => (
              <li key={i} className="rounded-lg border border-line bg-card p-4">
                <p className="text-xs uppercase tracking-wide text-on-surface-variant">{q.category}</p>
                <p className="mt-1 font-medium text-on-surface">{q.question}</p>
                <p className="mt-2 text-sm text-on-surface-variant">{q.tip}</p>
                {q.evidence.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-sm text-on-surface">
                    {q.evidence.map((e, k) => <li key={k}>{e}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
