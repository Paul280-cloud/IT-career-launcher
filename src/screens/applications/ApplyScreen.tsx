import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs, type Job } from "../../lib/jobs";
import { listCvs, type TailoredCvWithJob } from "../../lib/cvs";
import { getCandidateCorpus, getProfile, listProjects, listWorkExperience, type Profile } from "../../lib/profile";
import { computeFitScore } from "../../lib/fitScore";
import { draftAnswers } from "../../lib/applicationAnswers";
import { extractApplicationDetails } from "../../lib/jobDetails";
import {
  approvalBlockers, buildDocumentChecklist, closingStatus, CONFIRMATIONS, contactFields, hasUnfilledPlaceholder, tidyLineBreaks,
} from "../../lib/applyAssistant";
import {
  getApplicationForJob, startTracking, todayIso, updateApplication, STATUS_LABELS, type Application,
} from "../../lib/applications";
import { errorMessage } from "../../lib/errors";

type Flags = Record<string, boolean>;

function CopyRow({ label, value, hint, answersLink }: { label: string; value: string; hint?: string; answersLink?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("done");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("failed");
    }
  }
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-on-surface">{label}{hint && <span className="ml-2 text-xs font-normal text-on-surface-variant">{hint}</span>}</p>
        <p className="whitespace-pre-wrap break-words text-on-surface-variant">{value}</p>
      </div>
      {hasUnfilledPlaceholder(value) ? (
        <p className="max-w-xs text-xs text-on-surface-variant">
          Has [bracketed] parts for you to fill in.{" "}
          {answersLink && <Link to={answersLink} className="font-medium text-primary hover:underline">Finish it on the Application answers page</Link>}
        </p>
      ) : (
        <button onClick={copy} className="shrink-0 rounded-md border border-line px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-container">
          {state === "done" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}
        </button>
      )}
    </li>
  );
}

export function ApplyScreen() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState(params.get("job") ?? "");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cvs, setCvs] = useState<TailoredCvWithJob[]>([]);
  const [corpus, setCorpus] = useState("");
  const [projectNames, setProjectNames] = useState<string[]>([]);
  const [latestRole, setLatestRole] = useState<{ title: string; employer: string } | null>(null);
  const [app, setApp] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listJobs(user.id), getProfile(user.id), listCvs(user.id), getCandidateCorpus(user.id), listProjects(user.id), listWorkExperience(user.id)])
      .then(([j, prof, c, text, projects, work]) => {
        setJobs(j);
        setJobId((cur) => (cur && j.some((x) => x.id === cur) ? cur : (j[0]?.id ?? "")));
        setProfile(prof);
        setCvs(c);
        setCorpus(text);
        setProjectNames(projects.map((p) => p.name).filter(Boolean));
        const current = work.find((w) => w.is_current) ?? work[0];
        setLatestRole(current ? { title: current.job_title, employer: current.employer } : null);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your data.")))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    setApp(null);
    setSaved(null);
    if (jobId) getApplicationForJob(jobId).then(setApp).catch(() => {});
  }, [jobId]);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const cv = useMemo(
    () => cvs.filter((c) => c.job_id === jobId).sort((a, b) => b.generated_at.localeCompare(a.generated_at))[0] ?? null,
    [cvs, jobId]
  );
  const details = useMemo(() => (job ? extractApplicationDetails(job.raw_description) : null), [job]);
  const closing = useMemo(() => closingStatus(details?.closingDate ?? null), [details]);

  const docFlags = useMemo(() => ((app?.checklist as { docs?: Flags } | undefined)?.docs ?? {}) as Flags, [app]);
  const confirmed = useMemo(() => ((app?.checklist as { confirmations?: Flags } | undefined)?.confirmations ?? {}) as Flags, [app]);

  const items = useMemo(
    () => buildDocumentChecklist({ documents: details?.documents ?? [], hasCv: !!cv, hasCoverLetter: !!cv?.cover_letter_content?.trim(), ticked: docFlags }),
    [details, cv, docFlags]
  );
  const blockers = useMemo(() => approvalBlockers({ items, confirmed, closing }), [items, confirmed, closing]);
  const approved = !!app?.approved_at;

  const drafts = useMemo(() => {
    if (!job || !profile) return [];
    const fit = computeFitScore(corpus, job.raw_description);
    return draftAnswers({ profile, jobTitle: job.title, companyName: job.company_name, matchedSkills: fit.matchedSkills, projectNames, latestRole }).filter((d) => d.draft.trim());
  }, [job, profile, corpus, projectNames, latestRole]);

  async function ensureApp(): Promise<Application | null> {
    if (app) return app;
    if (!user || !job) return null;
    const created = await startTracking(user.id, job);
    setApp(created);
    return created;
  }

  async function saveChecklist(kind: "docs" | "confirmations", id: string, value: boolean) {
    setBusy(true);
    setError(null);
    try {
      const current = await ensureApp();
      if (!current) return;
      const checklist = { ...(current.checklist as Record<string, unknown>) };
      const group = { ...((checklist[kind] as Flags | undefined) ?? {}), [id]: value };
      checklist[kind] = group;
      // Changing the review after approving withdraws the approval, so it always matches what was reviewed.
      const patch = approved ? { checklist, approved_at: null } : { checklist };
      setApp(await updateApplication(current, patch));
    } catch (err) {
      setError(errorMessage(err, "Couldn't save that."));
    } finally {
      setBusy(false);
    }
  }

  async function setApproval(on: boolean) {
    setBusy(true);
    setError(null);
    try {
      const current = await ensureApp();
      if (!current) return;
      setApp(await updateApplication(current, { approved_at: on ? new Date().toISOString() : null }));
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the approval."));
    } finally {
      setBusy(false);
    }
  }

  async function recordSubmission() {
    if (!app || !approved) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await updateApplication(app, {
        status: "applied",
        applied_at: app.applied_at ?? todayIso(),
        reference_number: reference.trim() || app.reference_number,
        notes: note.trim() ? [app.notes, note.trim()].filter(Boolean).join("\n") : app.notes,
        cv_id: app.cv_id ?? cv?.id ?? null,
      });
      setApp(updated);
      setSaved(`Saved. Status: ${STATUS_LABELS[updated.status]}${updated.applied_at ? ` on ${updated.applied_at}` : ""}${updated.reference_number ? `, reference ${updated.reference_number}` : ""}.`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the submission."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;

  const submitted = app && app.status !== "saved";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Guided application</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Get everything ready, copy it into the employer's form, then confirm. This app never submits for you,
          never signs in for you, and never gets past a CAPTCHA. You submit on the employer's own site.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {jobs.length === 0 ? (
        <p className="text-on-surface-variant">Save a job first in <Link to="/jobs" className="text-primary hover:underline">Find IT Jobs</Link>.</p>
      ) : (
        <>
          <div>
            <label htmlFor="apply-job" className="block text-sm font-medium text-on-surface">Job</label>
            <select id="apply-job" className="input mt-1" value={jobId} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.company_name}</option>)}
            </select>
          </div>

          {job && details && profile && (
            <>
              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">1. The application</h2>
                <p className="mt-1 text-sm text-on-surface">{job.title} at {job.company_name}</p>
                <p className={`mt-1 text-sm ${closing.state === "closed" ? "text-danger" : "text-on-surface-variant"}`}>{closing.label}</p>
                <ul className="mt-2 space-y-1 text-sm text-on-surface-variant">
                  {details.applyEmail && <li>The posting says to send applications to <strong className="text-on-surface">{details.applyEmail}</strong>.</li>}
                  {job.source_url ? (
                    <li>
                      <a href={job.source_url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
                        Open the employer's page in a new tab
                      </a>{" "}
                      (check it for the exact steps and any extra documents).
                    </li>
                  ) : (
                    <li>No link saved for this job. Add the employer's page when you apply.</li>
                  )}
                </ul>
                {app && <p className="mt-2 text-xs text-on-surface-variant">Status: {STATUS_LABELS[app.status]}.</p>}
              </section>

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">2. Documents</h2>
                <p className="mt-1 text-xs text-on-surface-variant">Read from the posting's text. Always check the employer's page for the full list.</p>
                <ul className="mt-2 divide-y divide-line">
                  {items.map((it) => (
                    <li key={it.id} className="py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-on-surface">
                          <span aria-hidden="true">{it.ready ? "✓" : "○"}</span> {it.name}
                          <span className="sr-only">{it.ready ? " (ready)" : " (not ready)"}</span>
                        </span>
                        {it.auto ? (
                          it.id === "cv" || it.id === "cover-letter" ? (
                            cv ? <Link to={`/cvs/${cv.id}`} className="text-xs font-medium text-primary hover:underline">Open to download</Link>
                               : job && <Link to={`/analyse/${job.id}`} className="text-xs font-medium text-primary hover:underline">Generate</Link>
                          ) : null
                        ) : (
                          <label className="flex items-center gap-2 text-xs text-on-surface">
                            <input type="checkbox" disabled={busy} checked={it.ready} onChange={(e) => saveChecklist("docs", it.id, e.target.checked)} />
                            I have this ready
                          </label>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-variant">{it.note}{it.evidence ? ` Posting says: “${it.evidence}”` : ""}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">3. Copy into the employer's form</h2>
                <p className="mt-1 text-xs text-on-surface-variant">Only what is on your profile. Read each item before pasting.</p>
                <h3 className="mt-3 text-sm font-medium text-on-surface">Your details</h3>
                <ul className="divide-y divide-line">
                  {contactFields(profile, user?.email ?? "").map((f) => <CopyRow key={f.label} label={f.label} value={f.value} />)}
                </ul>
                {profile.summary?.trim() && (
                  <>
                    <h3 className="mt-3 text-sm font-medium text-on-surface">Summary</h3>
                    <ul><CopyRow label="Professional summary" value={tidyLineBreaks(profile.summary)} /></ul>
                  </>
                )}
                {cv?.cover_letter_content?.trim() && (
                  <>
                    <h3 className="mt-3 text-sm font-medium text-on-surface">Cover letter</h3>
                    <ul><CopyRow label="Cover letter text" value={cv.cover_letter_content.trim()} /></ul>
                  </>
                )}
                {drafts.length > 0 && (
                  <>
                    <h3 className="mt-3 text-sm font-medium text-on-surface">Answers to common questions</h3>
                    <p className="text-xs text-on-surface-variant">
                      Facts come from your preferences. Starting points are drafts, so edit them on the{" "}
                      <Link to={`/answers?job=${job.id}`} className="text-primary hover:underline">Application answers</Link> page first.
                    </p>
                    <ul className="divide-y divide-line">
                      {drafts.map((d) => <CopyRow key={d.id} label={d.question} value={tidyLineBreaks(d.draft)} hint={d.kind === "fact" ? "from your profile" : "starting point"} answersLink={`/answers?job=${job.id}`} />)}
                    </ul>
                  </>
                )}
              </section>

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">4. Review and approve</h2>
                <ul className="mt-2 space-y-2">
                  {CONFIRMATIONS.map((c) => (
                    <li key={c.id}>
                      <label className="flex items-start gap-2 text-sm text-on-surface">
                        <input type="checkbox" className="mt-1" disabled={busy} checked={confirmed[c.id] === true} onChange={(e) => saveChecklist("confirmations", c.id, e.target.checked)} />
                        {c.text}
                      </label>
                    </li>
                  ))}
                </ul>
                {blockers.length > 0 && !approved && (
                  <div className="mt-3 text-sm text-on-surface-variant">
                    <p className="font-medium text-on-surface">Before you can approve:</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {approved ? (
                    <>
                      <p role="status" className="text-sm font-medium text-on-surface">Approved on {new Date(app!.approved_at!).toLocaleString()}.</p>
                      <button onClick={() => setApproval(false)} disabled={busy} className="text-sm font-medium text-primary underline">Withdraw approval</button>
                    </>
                  ) : (
                    <button onClick={() => setApproval(true)} disabled={busy || blockers.length > 0}
                      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-50">
                      Approve this application for submission
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-on-surface-variant">Approving only unlocks the next step. It does not send anything anywhere.</p>
              </section>

              <section className="rounded-lg border border-line bg-card p-5">
                <h2 className="font-semibold text-on-surface">5. After you have submitted</h2>
                {!approved ? (
                  <p className="mt-1 text-sm text-on-surface-variant">Approve the application above first. Then submit it yourself on the employer's site and come back here to record it.</p>
                ) : submitted ? (
                  <p role="status" className="mt-1 text-sm text-on-surface">
                    {saved ?? `This application is recorded as ${STATUS_LABELS[app!.status]}.`}{" "}
                    <Link to="/applications" className="font-medium text-primary hover:underline">View in Applications</Link>
                  </p>
                ) : (
                  <div className="mt-2 space-y-3 text-sm">
                    <p className="text-on-surface-variant">When the employer's site or email confirms your application, record it here. Only record what really happened.</p>
                    <label className="block">
                      <span className="font-medium text-on-surface">Confirmation or reference number (optional)</span>
                      <input className="input mt-1" value={reference} onChange={(e) => setReference(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="font-medium text-on-surface">Notes, for example what the confirmation said (optional)</span>
                      <textarea className="input mt-1" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                    </label>
                    <button onClick={recordSubmission} disabled={busy}
                      className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60">
                      I submitted it: record it
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
