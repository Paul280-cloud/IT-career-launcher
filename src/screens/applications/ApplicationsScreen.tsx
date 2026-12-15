import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  deleteApplication,
  listApplications,
  listEvents,
  summarise,
  updateApplication,
  type ApplicationEvent,
  type ApplicationStatus,
  type ApplicationWithJob,
  type ResponseOutcome,
} from "../../lib/applications";
import { errorMessage } from "../../lib/errors";

type Filter = "all" | ApplicationStatus;

function ApplicationCard({
  app,
  onChange,
  onDelete,
}: {
  app: ApplicationWithJob;
  onChange: (updated: ApplicationWithJob) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(app.notes ?? "");
  const [reference, setReference] = useState(app.reference_number ?? "");
  const [appliedAt, setAppliedAt] = useState(app.applied_at ?? "");
  const [interviewAt, setInterviewAt] = useState(app.interview_at ?? "");
  const [firstReply, setFirstReply] = useState(app.first_response_at ?? "");
  const [outcome, setOutcome] = useState(app.response_outcome ?? "");
  const [events, setEvents] = useState<ApplicationEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function apply(patch: Parameters<typeof updateApplication>[1]) {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await updateApplication(app, patch);
      onChange({ ...app, ...updated, jobs: app.jobs });
      setAppliedAt(updated.applied_at ?? "");
      if (open) setEvents(await listEvents(app.id));
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err, "Couldn't save this change."));
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        setEvents(await listEvents(app.id));
      } catch (err) {
        setError(errorMessage(err, "Couldn't load the history."));
      }
    }
  }

  const title = app.jobs?.title || "Untitled role";

  return (
    <li className="rounded-lg border border-line bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/analyse/${app.job_id}`} className="font-medium text-on-surface hover:text-primary">
            {title}
          </Link>
          <p className="text-sm text-on-surface-variant">{app.jobs?.company_name || "Unknown company"}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-sm text-on-surface-variant">
            <span className="sr-only">Status for {title}</span>
            <select
              className="input !w-auto"
              value={app.status}
              disabled={busy}
              onChange={(e) => apply({ status: e.target.value as ApplicationStatus })}
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            className="text-sm font-medium text-primary"
          >
            {open ? "Hide details" : "Details"}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}

      {open && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Date applied</span>
              <input type="date" className="input mt-1" value={appliedAt} onChange={(e) => setAppliedAt(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Interview date</span>
              <input type="date" className="input mt-1" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Confirmation / reference no.</span>
              <input className="input mt-1" value={reference} onChange={(e) => setReference(e.target.value)} />
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-sm">
              <span className="font-medium text-on-surface">Date of first reply</span>
              <input type="date" className="input mt-1" value={firstReply} onChange={(e) => setFirstReply(e.target.value)} />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-on-surface">What the first reply was</span>
              <select className="input mt-1" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                <option value="">No reply recorded</option>
                <option value="interview">Interview invitation</option>
                <option value="offer">Offer</option>
                <option value="rejected">Rejection</option>
                <option value="no_reply">No reply after waiting</option>
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium text-on-surface">Notes (what they said, what to improve)</span>
            <textarea className="input mt-1" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                apply({
                  applied_at: appliedAt,
                  interview_at: interviewAt,
                  first_response_at: firstReply,
                  response_outcome: outcome === "" ? null : (outcome as ResponseOutcome),
                  reference_number: reference,
                  notes,
                })
              }
              className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save details"}
            </button>
            {saved && (
              <span role="status" className="text-sm text-green-700 dark:text-green-400">
                Saved
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Stop tracking "${title}"? Its history will be deleted.`)) onDelete(app.id);
              }}
              className="ml-auto text-sm font-medium text-danger"
            >
              Stop tracking
            </button>
          </div>
          {events.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-on-surface">History</h3>
              <ul className="mt-1 space-y-1 text-sm text-on-surface-variant">
                {events.map((ev) => (
                  <li key={ev.id}>
                    {new Date(ev.created_at).toLocaleDateString()}:{" "}
                    {ev.from_status ? `${STATUS_LABELS[ev.from_status]} → ` : "Started as "}
                    {STATUS_LABELS[ev.to_status]}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function ApplicationsScreen() {
  const { user } = useAuth();
  const [apps, setApps] = useState<ApplicationWithJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!user) return;
    listApplications(user.id)
      .then(setApps)
      .catch((err) => setError(errorMessage(err, "Couldn't load your applications.")))
      .finally(() => setLoading(false));
  }, [user]);

  async function handleDelete(id: string) {
    try {
      await deleteApplication(id);
      setApps((current) => current.filter((a) => a.id !== id));
    } catch (err) {
      setError(errorMessage(err, "Couldn't stop tracking this application."));
    }
  }

  const summary = summarise(apps);
  const visible = filter === "all" ? apps : apps.filter((a) => a.status === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Applications</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Keep track of every job you're pursuing. This page doesn't send applications for you:
          apply on the employer's site, then record what happened here so you can see what's
          working.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: "Tracking", value: String(summary.total) },
          { label: "Applied", value: String(summary.submitted) },
          { label: "Reached interview", value: String(summary.reachedInterview) },
          {
            label: "Interview rate",
            value: summary.interviewRate === null ? "—" : `${summary.interviewRate}%`,
          },
        ].map((t) => (
          <div key={t.label} className="rounded-lg border border-line bg-card p-4">
            <p className="text-sm text-on-surface-variant">{t.label}</p>
            <p className="mt-1 text-2xl font-bold text-on-surface">{t.value}</p>
          </div>
        ))}
      </div>

      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {(["all", ...APPLICATION_STATUSES] as Filter[]).map((f) => {
          const count = f === "all" ? summary.total : summary.byStatus[f];
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(f)}
              className={`rounded-full border px-3 py-1 text-sm font-medium ${
                active
                  ? "border-primary bg-primary text-white"
                  : "border-line text-on-surface hover:bg-surface-container"
              }`}
            >
              {f === "all" ? "All" : STATUS_LABELS[f]} ({count})
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-on-surface-variant">Loading…</p>
      ) : apps.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          Nothing tracked yet. Open a job in{" "}
          <Link to="/jobs" className="font-medium text-primary">
            Find IT Jobs
          </Link>{" "}
          and click "Start tracking".
        </p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No applications with that status.</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((app) => (
            <ApplicationCard
              key={app.id}
              app={app}
              onChange={(updated) => setApps((cur) => cur.map((a) => (a.id === updated.id ? updated : a)))}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
