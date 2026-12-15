import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { listJobs, type Job } from "../../lib/jobs";
import { getCandidateForAi, listProjects, listWorkExperience } from "../../lib/profile";
import { getCandidateCorpus } from "../../lib/profile";
import { computeFitScore } from "../../lib/fitScore";
import { buildInterviewPrep, type PrepQuestion } from "../../lib/interviewPrep";
import { AiReviewError } from "../../lib/aiReview";
import { requestAnswerFeedback } from "../../lib/aiInterview";
import { basicCheck, CRITERIA_META, selectQuestions, summariseSession, type AnswerFeedback, type BasicCheck, type SessionAnswer } from "../../lib/mockInterview";
import { completeSession, createSession, listSessionsWithAnswers, saveAnswer, type InterviewAnswer, type InterviewSession } from "../../lib/interviewSessions";
import { errorMessage } from "../../lib/errors";

type Phase = "pick" | "question" | "feedback" | "summary";
type Shown = { kind: "ai"; feedback: AnswerFeedback } | { kind: "basic"; check: BasicCheck; reason: string };

function isAiFeedback(f: InterviewAnswer["feedback"]): f is AnswerFeedback {
  return !!f && typeof f === "object" && "scores" in f;
}

export function MockInterviewScreen() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState(params.get("job") ?? "");
  const [profileItems, setProfileItems] = useState<string[]>([]);
  const [corpus, setCorpus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [phase, setPhase] = useState<Phase>("pick");
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [questions, setQuestions] = useState<PrepQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Shown | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [results, setResults] = useState<SessionAnswer[]>([]);
  const [history, setHistory] = useState<Array<InterviewSession & { interview_answers: InterviewAnswer[] }>>([]);

  useEffect(() => {
    if (!user) return;
    Promise.all([listJobs(user.id), listWorkExperience(user.id), listProjects(user.id), getCandidateCorpus(user.id)])
      .then(([j, work, projects, text]) => {
        setJobs(j);
        setJobId((cur) => (cur && j.some((x) => x.id === cur) ? cur : (j[0]?.id ?? "")));
        setCorpus(text);
        setProfileItems([
          ...work.map((w) => `${w.job_title} at ${w.employer}: ${w.description ?? ""}`.trim()),
          ...projects.map((p) => `Project ${p.name}: ${p.description ?? ""}`.trim()),
        ]);
      })
      .catch((err) => setError(errorMessage(err, "Couldn't load your data.")))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    setPhase("pick");
    setHistory([]);
    if (jobId) listSessionsWithAnswers(jobId).then(setHistory).catch(() => {});
  }, [jobId]);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const prep = useMemo(() => {
    if (!job) return [];
    const fit = computeFitScore(corpus, job.raw_description);
    return buildInterviewPrep({ jobTitle: job.title, companyName: job.company_name, matchedSkills: fit.matchedSkills, missingSkills: fit.missingSkills, profileItems });
  }, [job, corpus, profileItems]);

  async function start() {
    if (!user || !job) return;
    setBusy(true);
    setError(null);
    try {
      const picked = selectQuestions(prep);
      if (picked.length === 0) throw new Error("No questions could be built for this job.");
      setSession(await createSession(user.id, job.id));
      setQuestions(picked);
      setIndex(0);
      setAnswer("");
      setShown(null);
      setResults([]);
      setPhase("question");
    } catch (err) {
      setError(errorMessage(err, "Couldn't start the session."));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!user || !job || !session) return;
    const q = questions[index];
    const text = answer.trim();
    setBusy(true);
    setError(null);
    let result: Shown;
    try {
      const candidate = await getCandidateForAi(user.id);
      const res = await requestAnswerFeedback({ jobId: job.id, job: job.raw_description, jobTitle: job.title, company: job.company_name, candidate, question: q.question, category: q.category, answer: text });
      if (res.mode === "live" && res.feedback) {
        result = { kind: "ai", feedback: res.feedback };
        setRemaining(res.remaining ?? null);
      } else {
        result = { kind: "basic", check: basicCheck(text), reason: res.message ?? "AI feedback isn't switched on yet." };
      }
    } catch (err) {
      const reason = err instanceof AiReviewError ? err.message : "AI feedback isn't available right now.";
      result = { kind: "basic", check: basicCheck(text), reason };
    }
    try {
      await saveAnswer({
        session_id: session.id, profile_id: user.id, position: index + 1, category: q.category, question: q.question, answer: text,
        scored_by: result.kind === "ai" ? "ai" : "basic",
        feedback: result.kind === "ai" ? result.feedback : { basic: result.check },
      });
    } catch (err) {
      setError(errorMessage(err, "Your answer couldn't be saved, but you can still read the feedback."));
    }
    setResults((r) => [...r, { scored_by: result.kind === "ai" ? "ai" : "basic", feedback: result.kind === "ai" ? result.feedback : null }]);
    setShown(result);
    setPhase("feedback");
    setBusy(false);
  }

  async function next() {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setAnswer("");
      setShown(null);
      setPhase("question");
      return;
    }
    if (session) {
      try {
        await completeSession(session.id);
        if (job) setHistory(await listSessionsWithAnswers(job.id));
      } catch {
        /* the answers are already saved */
      }
    }
    setPhase("summary");
  }

  const summary = useMemo(() => summariseSession(results), [results]);

  if (loading) return <p className="text-on-surface-variant">Loading…</p>;
  const q = questions[index];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-on-surface">Mock interview</h1>
        <p className="mt-1 text-sm text-on-surface-variant">
          Practise answering real questions for one job, one at a time, and get feedback on each answer. Feedback is about how
          your answer reads. It does not predict how a real interview will go. Looking for question ideas instead?{" "}
          <Link to="/interview-prep" className="text-primary hover:underline">Interview prep</Link>.
        </p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {jobs.length === 0 ? (
        <p className="text-on-surface-variant">Save a job first in <Link to="/jobs" className="text-primary hover:underline">Find IT Jobs</Link>.</p>
      ) : (
        <>
          <div>
            <label htmlFor="mock-job" className="block text-sm font-medium text-on-surface">Job</label>
            <select id="mock-job" className="input mt-1" value={jobId} disabled={phase === "question" || phase === "feedback"} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} — {j.company_name}</option>)}
            </select>
          </div>

          {phase === "pick" && job && (
            <section className="rounded-lg border border-line bg-card p-5">
              <h2 className="font-semibold text-on-surface">Ready?</h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                About {Math.min(6, selectQuestions(prep).length)} questions for {job.title}. Type each answer as you would say it. AI feedback uses one
                of your daily AI requests per answer. If it isn't available you get a simple basic check instead.
              </p>
              <button onClick={start} disabled={busy} className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-60">
                {busy ? "Starting…" : "Start mock interview"}
              </button>
              {history.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-medium text-on-surface">Your earlier sessions for this job</h3>
                  <ul className="mt-1 space-y-1 text-sm text-on-surface-variant">
                    {history.map((h) => {
                      const s = summariseSession(h.interview_answers.map((a) => ({ scored_by: a.scored_by, feedback: isAiFeedback(a.feedback) ? a.feedback : null })));
                      return (
                        <li key={h.id}>
                          {new Date(h.started_at).toLocaleString()}: {h.interview_answers.length} answer{h.interview_answers.length === 1 ? "" : "s"}
                          {s.overall !== null ? `, average ${s.overall}/5 across ${s.aiScored} AI-scored` : ", no AI scores"}
                          {!h.completed_at && " (not finished)"}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          )}

          {(phase === "question" || phase === "feedback") && q && (
            <section className="rounded-lg border border-line bg-card p-5">
              <p className="text-xs font-medium text-on-surface-variant">Question {index + 1} of {questions.length} · {q.category}</p>
              <h2 className="mt-1 text-lg font-semibold text-on-surface">{q.question}</h2>
              {phase === "question" && (
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-on-surface-variant">Tip: {q.tip}</p>
                  <label htmlFor="mock-answer" className="sr-only">Your answer</label>
                  <textarea id="mock-answer" className="input" rows={8} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type your answer here…" />
                  <div className="flex flex-wrap items-center gap-3">
                    <button onClick={submit} disabled={busy || answer.trim().length < 10} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark disabled:opacity-50">
                      {busy ? "Getting feedback…" : "Submit answer"}
                    </button>
                    <span className="text-xs text-on-surface-variant">{answer.trim() ? answer.trim().split(/\s+/).length : 0} words{busy ? " · this can take up to 30 seconds" : ""}</span>
                  </div>
                </div>
              )}
              {phase === "feedback" && shown && (
                <div className="mt-3 space-y-4 text-sm">
                  <p className="rounded-md bg-surface-container p-3 text-on-surface-variant"><span className="font-medium text-on-surface">Your answer:</span> {answer}</p>
                  {shown.kind === "ai" ? (
                    <>
                      <ul className="space-y-1">
                        {CRITERIA_META.map((m) => {
                          const sc = shown.feedback.scores[m.key];
                          return (
                            <li key={m.key} className="text-on-surface-variant">
                              <span className="font-medium text-on-surface">{m.label}</span>{" "}
                              {sc ? `${sc.score}/5. ${sc.note}` : "not scored for this question."}
                            </li>
                          );
                        })}
                      </ul>
                      {shown.feedback.strengths.length > 0 && (
                        <div><h3 className="font-medium text-on-surface">What worked</h3><ul className="mt-1 list-disc pl-5 text-on-surface-variant">{shown.feedback.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                      )}
                      {shown.feedback.improvements.length > 0 && (
                        <div><h3 className="font-medium text-on-surface">What to improve</h3><ul className="mt-1 list-disc pl-5 text-on-surface-variant">{shown.feedback.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                      )}
                      {shown.feedback.example && (
                        <div className="rounded-md border border-line p-3">
                          <h3 className="font-medium text-on-surface">A stronger version, using only your real experience</h3>
                          <p className="mt-1 text-on-surface">{shown.feedback.example.text}</p>
                          <p className="mt-1 text-xs text-on-surface-variant">
                            {shown.feedback.example.basedOn ? `Built on your profile: “${shown.feedback.example.basedOn}”. ` : "Reorganises what you wrote. "}
                            Use it as a guide and say it in your own words.
                          </p>
                        </div>
                      )}
                      {shown.feedback.exampleNote && <p className="text-xs text-on-surface-variant">{shown.feedback.exampleNote}</p>}
                      {remaining !== null && <p className="text-xs text-on-surface-variant">{remaining} AI request{remaining === 1 ? "" : "s"} left today.</p>}
                    </>
                  ) : (
                    <div>
                      <p className="text-xs text-on-surface-variant">Basic check, not AI feedback. {shown.reason}</p>
                      <ul className="mt-2 space-y-1">
                        {shown.check.checks.map((c) => (
                          <li key={c.label} className="text-on-surface-variant">
                            <span aria-hidden="true">{c.pass ? "✓" : "✗"}</span>
                            <span className="sr-only">{c.pass ? " Passed: " : " Needs work: "}</span> {c.label}{!c.pass && c.tip ? ` — ${c.tip}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button onClick={next} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark">
                    {index + 1 < questions.length ? "Next question" : "Finish and see summary"}
                  </button>
                </div>
              )}
            </section>
          )}

          {phase === "summary" && (
            <section className="rounded-lg border border-line bg-card p-5">
              <h2 className="font-semibold text-on-surface">Session summary</h2>
              <p className="mt-1 text-sm text-on-surface-variant">
                {summary.answered} answer{summary.answered === 1 ? "" : "s"}, {summary.aiScored} scored by AI.
                {summary.overall !== null ? ` Average ${summary.overall} out of 5.` : " No AI scores this time, so there is no average."}
              </p>
              {summary.averages.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-on-surface-variant">
                  {summary.averages.map((a) => <li key={a.key}><span className="font-medium text-on-surface">{a.label}</span>: {a.average}/5 ({a.count} answer{a.count === 1 ? "" : "s"})</li>)}
                </ul>
              )}
              {summary.weakest.length > 0 && (
                <p className="mt-3 text-sm text-on-surface">
                  Practise next: {summary.weakest.map((w) => w.label.toLowerCase()).join(" and ")}. With only a few answers these averages are rough, so
                  treat them as pointers, not a verdict.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                <button onClick={() => setPhase("pick")} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark">Practise again</button>
                <Link to="/interview-prep" className="rounded-md border border-line px-4 py-2 text-sm font-medium text-primary hover:bg-surface-container">Back to interview prep</Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
