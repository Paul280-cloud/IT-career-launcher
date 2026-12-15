import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listApplications, type ApplicationWithJob } from "../../lib/applications";
import { listCvs, type TailoredCvWithJob } from "../../lib/cvs";
import { jobCategoryOf } from "../../lib/jobCategory";
import { byCategory, byCv, byMonth, conversion, MIN_SAMPLE, responseStats, type AnalyticsApp, type RateRow } from "../../lib/analytics";
import { errorMessage } from "../../lib/errors";

function RateTable({ title, rows, note }: { title: string; rows: RateRow[]; note?: string }) {
  return (
    <section className="rounded-lg border border-line bg-card p-5">
      <h2 className="font-semibold text-on-surface">{title}</h2>
      {note && <p className="mt-1 text-xs text-on-surface-variant">{note}</p>}
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-on-surface-variant">Nothing to show yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-on-surface-variant">
              <tr><th className="py-1 pr-3 font-medium">Group</th><th className="py-1 pr-3 font-medium">Submitted</th><th className="py-1 pr-3 font-medium">Invited</th><th className="py-1 font-medium">Rate</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-line">
                  <td className="py-1.5 pr-3 text-on-surface">{r.label}</td>
                  <td className="py-1.5 pr-3 text-on-surface-variant">{r.submitted}</td>
                  <td className="py-1.5 pr-3 text-on-surface-variant">{r.invited}</td>
                  <td className="py-1.5 text-on-surface">
                    {r.rate}%{r.submitted < MIN_SAMPLE && <span className="ml-2 text-xs text-on-surface-variant">(only {r.submitted})</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function AnalyticsScreen() {
  const { user } = useAuth();
  const [apps, setApps] = useState<ApplicationWithJob[]>([]);
  const [cvs, setCvs] = useState<TailoredCvWithJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listApplications(user.id), listCvs(user.id)])
      .then(([a, c]) => { setApps(a); setCvs(c); })
      .catch((err) => setError(errorMessage(err, "Couldn't load your applications.")))
      .finally(() => setLoading(false));
  }, [user]);

  const rows = useMemo<AnalyticsApp[]>(
    () => apps.map((a) => ({
      status: a.status,
      reached_interview: a.reached_interview,
      applied_at: a.applied_at,
      cv_id: a.cv_id,
      first_response_at: a.first_response_at,
      response_outcome: a.response_outcome,
      category: a.jobs ? jobCategoryOf(a.jobs) : "General IT / other",
    })),
    [apps]
  );
  const cvLabel = useMemo(() => {
    const byId = new Map(cvs.map((c) => [c.id, `CV for ${c.jobs?.title ?? "a job"} (${new Date(c.generated_at).toLocaleDateString()})`]));
    return (id: string) => byId.get(id) ?? "A CV that has since been deleted";
  }, [cvs]);

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;

  const c = conversion(rows);
  const r = responseStats(rows);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Application analytics</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          What your recorded applications show. Everything here is counted from the applications you've tracked. Nothing is estimated.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {c.submitted === 0 ? (
        <p className="rounded-lg border border-line bg-card p-5 text-on-surface-variant">
          No submitted applications recorded yet. Record each application you send on the <Link to="/applications" className="text-primary hover:underline">Applications</Link> page
          (the guided application screen does this for you) and your numbers will appear here.
        </p>
      ) : (
        <>
          <section className="rounded-lg border border-line bg-card p-5">
            <h2 className="font-semibold text-on-surface">Interview conversion rate</h2>
            <p className="mt-2 text-3xl font-bold text-on-surface">{c.rate}%</p>
            <p className="mt-1 text-sm text-on-surface-variant">
              {c.invited} interview invitation{c.invited === 1 ? "" : "s"} from {c.submitted} submitted application{c.submitted === 1 ? "" : "s"}
              {" "}(invitations ÷ submitted × 100).
            </p>
            {c.range && (
              <p className="mt-1 text-sm text-on-surface-variant">
                With {c.submitted} applications, the true rate could plausibly be anywhere from {c.range.low}% to {c.range.high}%.
              </p>
            )}
            {!c.enoughData && (
              <p role="note" className="mt-2 rounded-md bg-surface-container p-3 text-sm text-on-surface">
                That's too few applications to draw conclusions: aim for at least {MIN_SAMPLE}. Treat these numbers as a starting point, not as evidence about what works.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-card p-5">
            <h2 className="font-semibold text-on-surface">Employer responses</h2>
            <ul className="mt-2 space-y-1 text-sm text-on-surface-variant">
              <li>{r.responded} of {r.submitted} submitted applications got a reply ({r.responseRate}%).</li>
              <li>{r.noReply} marked "no reply".</li>
              <li>
                {r.medianDays === null
                  ? "Time to first reply: not enough dates recorded. Add the date of the first reply on each application."
                  : `Typical time to first reply: ${r.medianDays} day${r.medianDays === 1 ? "" : "s"} (middle value across ${r.daysSample} application${r.daysSample === 1 ? "" : "s"} with dates).`}
              </li>
            </ul>
          </section>

          <RateTable title="By month sent" rows={byMonth(rows)} note="Based on the date applied. Applications with no date can't be placed." />
          <RateTable title="By job category" rows={byCategory(rows)} note="Categories are guessed from the job, or the one you set on the job." />
          <RateTable title="By CV version" rows={byCv(rows, cvLabel)} note="Which tailored CV you recorded for each application." />

          <p className="text-xs text-on-surface-variant">
            These are patterns in your own applications. They don't prove that a CV, category or month caused a result, and they are not a
            prediction of future interviews or job offers.
          </p>
        </>
      )}
    </div>
  );
}
