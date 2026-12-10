import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { getDashboardStats, type DashboardStats } from "../../lib/dashboard";
import { errorMessage } from "../../lib/errors";
import { LegitimacyBadge } from "../../components/LegitimacyBadge";

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-line bg-card p-5">
      <p className="text-sm text-on-surface-variant">{label}</p>
      <p className="mt-1 text-3xl font-bold text-on-surface">{value}</p>
      {hint && <p className="mt-1 text-xs text-on-surface-variant">{hint}</p>}
    </div>
  );
}

const LEGIT_ROWS = [
  { key: "green", label: "Looks legitimate", bar: "bg-green-600" },
  { key: "amber", label: "Worth a closer look", bar: "bg-amber-500" },
  { key: "red", label: "Likely a scam", bar: "bg-red-600" },
] as const;

export function DashboardScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    getDashboardStats(user.id)
      .then(setStats)
      .catch((err) => setError(errorMessage(err, "Couldn't load your dashboard.")));
  }, [user]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }

  if (!stats) {
    return <p className="text-sm text-on-surface-variant">Loading your dashboard…</p>;
  }

  const maxLegit = Math.max(1, stats.legitimacy.green, stats.legitimacy.amber, stats.legitimacy.red);
  const nextStep = stats.completeness.items.find((i) => !i.done);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Dashboard</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Your job search at a glance. Scores are keyword-based guides, not predictions of whether
          you'll get an interview.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile label="Jobs checked" value={String(stats.jobCount)} />
        <StatTile label="Tailored CVs" value={String(stats.cvCount)} />
        <StatTile
          label="Applied"
          value={String(stats.applications.submitted)}
          hint={`${stats.applications.total} tracked`}
        />
        <StatTile
          label="Interview rate"
          value={stats.applications.interviewRate === null ? "—" : `${stats.applications.interviewRate}%`}
          hint={
            stats.applications.interviewRate === null
              ? "Record applications to see this"
              : `${stats.applications.reachedInterview} reached interview`
          }
        />
        <StatTile
          label="Average CV fit"
          value={stats.averageCvScore === null ? "—" : `${stats.averageCvScore}/100`}
          hint={stats.averageCvScore === null ? "Score a CV to see this" : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="completeness-heading" className="rounded-lg border border-line bg-card p-5">
          <h2 id="completeness-heading" className="font-semibold text-on-surface">
            Profile completeness
          </h2>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.completeness.percent}
            aria-label="Profile completeness"
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
          >
            <div className="h-full bg-primary" style={{ width: `${stats.completeness.percent}%` }} />
          </div>
          <p className="mt-2 text-sm text-on-surface-variant">{stats.completeness.percent}% complete</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {stats.completeness.items.map((item) => (
              <li key={item.label} className={item.done ? "text-on-surface-variant" : "text-on-surface"}>
                <span aria-hidden="true">{item.done ? "✓ " : "○ "}</span>
                <span className="sr-only">{item.done ? "Done: " : "To do: "}</span>
                {item.label}
              </li>
            ))}
          </ul>
          {nextStep && (
            <Link to="/profile" className="mt-4 inline-block text-sm font-medium text-primary">
              Go to your profile →
            </Link>
          )}
        </section>

        <section aria-labelledby="legit-heading" className="rounded-lg border border-line bg-card p-5">
          <h2 id="legit-heading" className="font-semibold text-on-surface">
            Employer checks
          </h2>
          {stats.jobCount === 0 ? (
            <p className="mt-3 text-sm text-on-surface-variant">
              No jobs yet.{" "}
              <Link to="/jobs" className="font-medium text-primary">
                Add your first job
              </Link>{" "}
              to run a legitimacy check.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {LEGIT_ROWS.map((row) => {
                const count = stats.legitimacy[row.key];
                return (
                  <li key={row.key}>
                    <div className="flex justify-between text-sm text-on-surface">
                      <span>{row.label}</span>
                      <span className="font-medium">{count}</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-surface-container">
                      <div
                        className={`h-full ${row.bar}`}
                        style={{ width: `${(count / maxLegit) * 100}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="recent-heading" className="rounded-lg border border-line bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 id="recent-heading" className="font-semibold text-on-surface">
            Recent jobs
          </h2>
          <Link to="/jobs" className="text-sm font-medium text-primary">
            View all →
          </Link>
        </div>
        {stats.recentJobs.length === 0 ? (
          <p className="mt-3 text-sm text-on-surface-variant">Nothing here yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {stats.recentJobs.map((job) => (
              <li key={job.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <Link to={`/analyse/${job.id}`} className="font-medium text-on-surface hover:text-primary">
                    {job.title || "Untitled role"}
                  </Link>
                  <p className="text-sm text-on-surface-variant">{job.company_name || "Unknown company"}</p>
                </div>
                <LegitimacyBadge rating={job.legitimacy_rating} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
