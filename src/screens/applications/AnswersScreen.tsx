import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs, type Job } from "../../lib/jobs";
import { getCandidateCorpus, getProfile, listProjects, listWorkExperience, type Profile } from "../../lib/profile";
import { computeFitScore } from "../../lib/fitScore";
import { draftAnswers } from "../../lib/applicationAnswers";
import { errorMessage } from "../../lib/errors";

type Edits = Record<string, string>;

export function AnswersScreen() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState(params.get("job") ?? "");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [corpus, setCorpus] = useState("");
  const [projectNames, setProjectNames] = useState<string[]>([]);
  const [latestRole, setLatestRole] = useState<{ title: string; employer: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [approved, setApproved] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listJobs(user.id), getProfile(user.id), getCandidateCorpus(user.id), listProjects(user.id), listWorkExperience(user.id)])
      .then(([j, prof, text, projects, work]) => {
        setJobs(j);
        setJobId((cur) => (cur && j.some((x) => x.id === cur) ? cur : (j[0]?.id ?? "")));
        setProfile(prof);
        setCorpus(text);
        setProjectNames(projects.map((p) => p.name).filter(Boolean));
        const current = work.find((w) => w.is_current) ?? work[0];
        setLatestRole(current ? { title: current.job_title, employer: current.employer } : null);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your data.")))
      .finally(() => setLoading(false));
  }, [user]);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const drafts = useMemo(() => {
    if (!job || !profile) return [];
    const fit = computeFitScore(corpus, job.raw_description);
    return draftAnswers({
      profile,
      jobTitle: job.title,
      companyName: job.company_name,
      matchedSkills: fit.matchedSkills,
      projectNames,
      latestRole,
    });
  }, [job, profile, corpus, projectNames, latestRole]);

  function changeJob(id: string) {
    setJobId(id);
    setEdits({});
    setApproved({});
  }

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Couldn't copy automatically. Select the text and copy it yourself.");
    }
  }

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Application answers</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Drafts for common application questions, built only from your profile. Edit each one, tick
          that it's accurate, then copy it into the employer's form yourself. Nothing is submitted for you.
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
            <label htmlFor="ans-job" className="block text-sm font-medium text-on-surface">Job</label>
            <select id="ans-job" className="input mt-1" value={jobId} onChange={(e) => changeJob(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title} — {j.company_name}</option>
              ))}
            </select>
          </div>
          <ul className="space-y-4">
            {drafts.map((d) => {
              const text = edits[d.id] ?? d.draft;
              const hasBrackets = /\[[^\]]*\]/.test(text);
              const canCopy = !!approved[d.id] && text.trim() !== "" && !hasBrackets;
              return (
                <li key={d.id} className="rounded-lg border border-line bg-card p-4">
                  <h2 className="font-medium text-on-surface">{d.question}</h2>
                  <p className="mt-1 text-xs text-on-surface-variant">{d.note}</p>
                  <textarea
                    aria-label={`Your answer to: ${d.question}`}
                    className="input mt-2"
                    rows={d.kind === "fact" ? 2 : 4}
                    value={text}
                    onChange={(e) => {
                      setEdits({ ...edits, [d.id]: e.target.value });
                      setApproved({ ...approved, [d.id]: false });
                    }}
                  />
                  {hasBrackets && (
                    <p className="mt-1 text-xs text-danger">Replace the [bracketed] parts with your own words first.</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-on-surface">
                      <input
                        type="checkbox"
                        checked={!!approved[d.id]}
                        disabled={text.trim() === "" || hasBrackets}
                        onChange={(e) => setApproved({ ...approved, [d.id]: e.target.checked })}
                      />
                      I've checked this and it's true
                    </label>
                    <button
                      onClick={() => copy(d.id, text)}
                      disabled={!canCopy}
                      className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-50"
                    >
                      {copied === d.id ? "Copied" : "Copy answer"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
