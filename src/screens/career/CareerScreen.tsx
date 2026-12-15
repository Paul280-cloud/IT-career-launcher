import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs } from "../../lib/jobs";
import { listStoredReviews } from "../../lib/aiReview";
import { getCandidateCorpus, listSkills, upsertSkill } from "../../lib/profile";
import { analyseGaps, type GapJob } from "../../lib/skillGaps";
import {
  addGoal, deleteGoal, GOAL_STATUS_LABEL, groupGoals, isOverdue, listGoals, normaliseSkill, updateGoal,
  type CareerGoal, type GoalStatus,
} from "../../lib/careerGoals";
import { resourceById, resourcesFor } from "../../data/learningResources";
import { errorMessage } from "../../lib/errors";
import { requestCareerPlan, type PlanResult } from "../../lib/aiPlan";

const STATUSES: GoalStatus[] = ["todo", "learning", "done"];

export function CareerScreen() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<GapJob[]>([]);
  const [corpus, setCorpus] = useState("");
  const [skillNames, setSkillNames] = useState<string[]>([]);
  const [goals, setGoals] = useState<CareerGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planRemaining, setPlanRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([listJobs(user.id), listStoredReviews(user.id), getCandidateCorpus(user.id), listSkills(user.id), listGoals(user.id)])
      .then(([j, reviews, c, skills, g]) => {
        setJobs(j.map((job) => ({
          id: job.id,
          title: job.title,
          raw_description: job.raw_description,
          aiKeywords: reviews.get(job.id)?.keywords,
        })));
        setCorpus(c);
        setSkillNames(skills.map((s) => s.name));
        setGoals(g);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your career plan.")))
      .finally(() => setLoading(false));
  }, [user]);

  const report = useMemo(() => analyseGaps(jobs, corpus, skillNames), [jobs, corpus, skillNames]);
  const goalSkills = useMemo(() => new Set(goals.map((g) => g.skill)), [goals]);
  const grouped = useMemo(() => groupGoals(goals), [goals]);
  const today = new Date().toISOString().slice(0, 10);

  async function run(fn: () => Promise<void>) {
    setError(null);
    setMessage(null);
    try { await fn(); } catch (err) { setError(errorMessage(err, "That didn't work. Please try again.")); }
  }

  const addAsGoal = (skill: string, resourceId: string | null) => run(async () => {
    if (!user) return;
    const g = await addGoal(user.id, skill, resourceId);
    setGoals((cur) => (cur.some((x) => x.id === g.id) ? cur : [...cur, g]));
  });

  const setStatus = (g: CareerGoal, status: GoalStatus) => run(async () => {
    await updateGoal(g.id, { status });
    setGoals((cur) => cur.map((x) => (x.id === g.id ? { ...x, status } : x)));
  });

  const setDate = (g: CareerGoal, date: string) => run(async () => {
    const target_date = date || null;
    await updateGoal(g.id, { target_date });
    setGoals((cur) => cur.map((x) => (x.id === g.id ? { ...x, target_date } : x)));
  });

  const remove = (g: CareerGoal) => run(async () => {
    await deleteGoal(g.id);
    setGoals((cur) => cur.filter((x) => x.id !== g.id));
  });

  // Only offered for finished goals, and only on the user's own click.
  const addToProfile = (g: CareerGoal) => run(async () => {
    if (!user) return;
    await upsertSkill({ profile_id: user.id, name: g.skill });
    setSkillNames((cur) => [...cur, g.skill]);
    setMessage(`"${g.skill}" was added to your profile skills.`);
  });

  // Skills for the AI plan: unfinished goals first, otherwise the top of the ranking.
  const planSkills = useMemo(() => {
    const open = goals.filter((g) => g.status !== "done").map((g) => g.skill);
    const picked = open.length > 0 ? open : report.gaps.map((g) => g.skill);
    return picked.slice(0, 6).map((skill) => ({ skill, jobCount: report.gaps.find((g) => g.skill === skill)?.jobCount ?? 1 }));
  }, [goals, report]);

  async function makePlan(refresh: boolean) {
    if (jobs.length === 0 || planSkills.length === 0) return;
    setPlanBusy(true);
    setPlanError(null);
    try {
      const res = await requestCareerPlan({ jobId: jobs[0].id, skills: planSkills, refresh });
      if (res.mode === "mock" || !res.plan) setPlanError(res.message ?? "The AI plan isn't switched on yet.");
      else { setPlan(res.plan); setPlanRemaining(res.remaining ?? null); }
    } catch (err) {
      setPlanError(errorMessage(err, "Couldn't make the plan. Please try again."));
    } finally {
      setPlanBusy(false);
    }
  }

  if (loading) return <p className="p-6 text-on-surface-variant">Loading your career plan…</p>;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-on-surface">Career plan</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Skills that keep appearing in the jobs you saved but are not on your profile. You decide what to learn and when it is done; nothing is marked as a skill you have unless you add it yourself.
        </p>
      </header>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-md border border-line bg-card p-3 text-sm text-on-surface">{message}</p>}

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Skills to consider, most common first</h2>
        <p className="mt-1 text-xs text-on-surface-variant">Based on {report.jobsAnalysed} saved job{report.jobsAnalysed === 1 ? "" : "s"}. A skill counts once per job.</p>
        {report.note && <p className="mt-2 text-sm text-on-surface-variant">{report.note}</p>}
        {report.gaps.length === 0 ? (
          <p className="mt-3 text-sm text-on-surface-variant">
            {jobs.length === 0 ? <>No saved jobs yet. <Link className="underline" to="/jobs">Find IT jobs</Link> to build your plan.</> : "No missing skills found in your saved jobs."}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {report.gaps.slice(0, 12).map((gap) => (
              <li key={gap.skill} className="rounded-md border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-on-surface">{gap.skill}</span>
                    <span className="ml-2 text-xs text-on-surface-variant">
                      in {gap.jobCount} job{gap.jobCount === 1 ? "" : "s"}
                      {gap.essentialCount > 0 && `, essential in ${gap.essentialCount}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={goalSkills.has(gap.skill)}
                    onClick={() => addAsGoal(gap.skill, gap.resources[0]?.id ?? null)}
                    className="rounded-md border border-line px-3 py-1 text-sm text-on-surface hover:bg-surface disabled:opacity-50"
                  >
                    {goalSkills.has(gap.skill) ? "In your goals" : "Add as goal"}
                  </button>
                </div>
                {gap.resources.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {gap.resources.map((r) => (
                      <li key={r.id}>
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline text-on-surface">{r.title}</a>
                        <span className="ml-2 text-xs text-on-surface-variant">{r.provider}, free, checked {r.verifiedOn}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-on-surface-variant">No checked free resource for this one yet. Search for an official tutorial and decide whether it is worth your time.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">4-week study plan (optional, uses AI)</h2>
        <p className="mt-1 text-xs text-on-surface-variant">
          The AI arranges {planSkills.length > 0 ? planSkills.map((s) => s.skill).join(", ") : "your skills"} over four weeks. It can only pick from the checked links above, and it counts as one of your daily AI requests. A plan is a suggestion, not a promise of any job or interview.
        </p>
        <button
          type="button"
          disabled={planBusy || planSkills.length === 0 || jobs.length === 0}
          onClick={() => makePlan(plan !== null)}
          className="mt-3 rounded-md border border-line px-3 py-1.5 text-sm text-on-surface hover:bg-surface disabled:opacity-50"
        >
          {planBusy ? "Working…" : plan ? "Make a new plan" : "Arrange my 4-week plan"}
        </button>
        {planRemaining !== null && <span className="ml-3 text-xs text-on-surface-variant">{planRemaining} AI requests left today</span>}
        {planError && <p role="alert" className="mt-2 text-sm text-red-700">{planError}</p>}
        {plan && (
          <ol className="mt-4 space-y-3">
            {plan.weeks.map((w) => (
              <li key={w.week} className="rounded-md border border-line p-3">
                <h3 className="text-sm font-medium text-on-surface">Week {w.week}: {w.focus}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {w.tasks.map((t, i) => {
                    const res = t.resourceId ? resourceById(t.resourceId) : undefined;
                    return (
                      <li key={i} className="text-on-surface">
                        <span className="font-medium">{t.skill}:</span> {t.task} <span className="text-xs text-on-surface-variant">(about {t.hours}h)</span>
                        {res && <> <a href={res.url} target="_blank" rel="noopener noreferrer" className="text-xs underline text-on-surface-variant">{res.title}</a></>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
            {plan.dropped > 0 && <p className="text-xs text-on-surface-variant">{plan.dropped} item{plan.dropped === 1 ? "" : "s"} from the AI were removed because they were not from the checked list.</p>}
          </ol>
        )}
      </section>

      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="font-semibold text-on-surface">Your goals</h2>
        <form
          className="mt-2 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = normaliseSkill(custom);
            if (!name) return;
            const known = resourcesFor(name)[0]?.id ?? null;
            void addAsGoal(name, known).then(() => setCustom(""));
          }}
        >
          <label className="sr-only" htmlFor="goal-skill">Skill to learn</label>
          <input
            id="goal-skill"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Add your own skill goal"
            className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3 py-1.5 text-sm text-on-surface"
          />
          <button type="submit" className="rounded-md border border-line px-3 py-1.5 text-sm text-on-surface hover:bg-surface">Add</button>
        </form>
        {goals.length === 0 ? (
          <p className="mt-3 text-sm text-on-surface-variant">No goals yet. Add one from the list above.</p>
        ) : (
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {STATUSES.map((status) => (
              <div key={status}>
                <h3 className="text-sm font-medium text-on-surface">{GOAL_STATUS_LABEL[status]} ({grouped[status].length})</h3>
                <ul className="mt-2 space-y-2">
                  {grouped[status].map((g) => {
                    const res = g.resource_id ? resourceById(g.resource_id) : undefined;
                    return (
                      <li key={g.id} className="rounded-md border border-line p-2 text-sm">
                        <div className="font-medium text-on-surface">{g.skill}</div>
                        {res && <a href={res.url} target="_blank" rel="noopener noreferrer" className="text-xs underline text-on-surface-variant">{res.title}</a>}
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <label className="sr-only" htmlFor={`status-${g.id}`}>Status for {g.skill}</label>
                          <select id={`status-${g.id}`} value={g.status} onChange={(e) => setStatus(g, e.target.value as GoalStatus)} className="rounded border border-line bg-surface px-1 py-0.5 text-xs text-on-surface">
                            {STATUSES.map((s) => <option key={s} value={s}>{GOAL_STATUS_LABEL[s]}</option>)}
                          </select>
                          <label className="sr-only" htmlFor={`date-${g.id}`}>Target date for {g.skill}</label>
                          <input id={`date-${g.id}`} type="date" value={g.target_date ?? ""} onChange={(e) => setDate(g, e.target.value)} className="rounded border border-line bg-surface px-1 py-0.5 text-xs text-on-surface" />
                        </div>
                        {isOverdue(g, today) && <p className="mt-1 text-xs text-amber-700">Past your target date.</p>}
                        <div className="mt-1 flex gap-3 text-xs">
                          {g.status === "done" && !skillNames.some((n) => n.toLowerCase() === g.skill) && (
                            <button type="button" onClick={() => addToProfile(g)} className="underline text-on-surface" title="Only add it if you can honestly say you have this skill">Add to my profile</button>
                          )}
                          <button type="button" onClick={() => remove(g)} className="underline text-on-surface-variant">Remove</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-on-surface-variant">Add a skill to your profile only once you can honestly say you have it. A finished course is not the same as having used a skill.</p>
      </section>
    </div>
  );
}
