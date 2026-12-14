import { useEffect, useState } from "react";
import {
  AiReviewError,
  getStoredReview,
  requestRecruiterReview,
  type Requirement,
  type Review,
} from "../lib/aiReview";
import { getCandidateForAi } from "../lib/profile";
import { computeMatchBreakdown } from "../lib/matchBreakdown";

const STATUS_LABEL: Record<Requirement["status"], { icon: string; text: string; cls: string }> = {
  demonstrated: { icon: "✓", text: "Shown on your profile", cls: "text-green-700 dark:text-green-400" },
  partial: { icon: "~", text: "Partly shown", cls: "text-amber-700 dark:text-amber-400" },
  not_shown: { icon: "✗", text: "Not shown", cls: "text-red-700 dark:text-red-400" },
};

function Requirements({ title, items }: { title: string; items: Requirement[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-1 space-y-2">
        {items.map((r, i) => {
          const s = STATUS_LABEL[r.status];
          return (
            <li key={i} className="text-on-surface-variant">
              <span className={`mr-2 font-medium ${s.cls}`}>
                <span aria-hidden="true">{s.icon}</span> {s.text}
              </span>
              <span className="text-on-surface">{r.requirement}</span>
              {r.evidence && <span className="block pl-5">“{r.evidence}”</span>}
              {r.note && <span className="block pl-5">{r.note}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MatchBreakdownView({ review }: { review: Review }) {
  const b = computeMatchBreakdown(review);
  return (
    <div>
      <h3 className="font-medium">
        Match breakdown{b.overall !== null ? `: ${b.overall}/100` : ""}
      </h3>
      <ul className="mt-1 space-y-1 text-on-surface-variant">
        {b.criteria.map((c) => (
          <li key={c.key}>
            <span className="font-medium text-on-surface">{c.label}</span>{" "}
            {c.score === null ? "(not scored)" : `${c.score}/100`} · weight {c.weight}%. {c.explanation}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-on-surface-variant">
        {b.formula} This is how well your profile matches the posting. It is not your chance of an interview.
      </p>
    </div>
  );
}

function KeywordChips({ review }: { review: Review }) {
  if (review.keywords.length === 0) return null;
  return (
    <div>
      <h3 className="font-medium">Keywords in this posting</h3>
      <ul className="mt-1 flex flex-wrap gap-2">
        {review.keywords.map((k, i) => (
          <li key={i} className="rounded border border-line px-2 py-0.5 text-xs text-on-surface-variant">
            {k.term} <span className="opacity-70">({k.kind})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AiReviewCard({ jobId, jobText, userId }: { jobId: string; jobText: string; userId: string }) {
  const [review, setReview] = useState<Review | null>(null);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [notEnabled, setNotEnabled] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getStoredReview(jobId).then((stored) => {
      if (live && stored) {
        setReview(stored.review);
        setCreatedAt(stored.createdAt);
      }
    });
    return () => { live = false; };
  }, [jobId]);

  async function run(refresh: boolean) {
    setLoading(true);
    setError(null);
    setNotEnabled(null);
    try {
      const candidate = await getCandidateForAi(userId);
      const res = await requestRecruiterReview({ jobId, job: jobText, candidate, refresh });
      if (res.mode === "mock") {
        setNotEnabled(res.message ?? "AI review isn't switched on yet.");
      } else if (res.review) {
        setReview(res.review);
        setCreatedAt(res.createdAt ?? new Date().toISOString());
        setRemaining(res.remaining ?? null);
      }
    } catch (err) {
      setError(err instanceof AiReviewError ? err.message : "Couldn't get an AI review. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-on-surface">AI recruiter review</h2>
        <button
          onClick={() => run(review !== null)}
          disabled={loading}
          className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-container disabled:opacity-60"
        >
          {loading ? "Reviewing…" : review ? "Refresh review" : "Get AI review"}
        </button>
      </div>

      {loading && (
        <p role="status" className="mt-3 text-sm text-on-surface-variant">
          Reading the job and your profile. This usually takes 10 to 30 seconds.
        </p>
      )}
      {error && (
        <div role="alert" className="mt-3 text-sm text-danger">
          <p>{error}</p>
          <button onClick={() => run(review !== null)} disabled={loading} className="mt-1 font-medium underline">
            Try again
          </button>
        </div>
      )}
      {notEnabled && <p role="status" className="mt-3 text-sm text-on-surface-variant">{notEnabled}</p>}

      {review && (
        <div className="mt-3 space-y-4 text-sm text-on-surface">
          <p>{review.summary}</p>
          {review.entryLevel.acceptsEntryLevel !== null && (
            <p className="text-on-surface-variant">
              <strong className="text-on-surface">
                {review.entryLevel.acceptsEntryLevel ? "Open to entry-level candidates." : "Looks for experienced candidates."}
              </strong>{" "}
              {review.entryLevel.note}
            </p>
          )}
          <MatchBreakdownView review={review} />
          <Requirements title="Essential requirements" items={review.essential} />
          <Requirements title="Preferred requirements" items={review.preferred} />
          <KeywordChips review={review} />
          {review.transferable.length > 0 && (
            <div>
              <h3 className="font-medium">Transferable skills you already have</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-on-surface-variant">
                {review.transferable.map((t, i) => (
                  <li key={i}>
                    <span className="text-on-surface">{t.skill}</span> — “{t.evidence}”{t.whyItMatters ? ` ${t.whyItMatters}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {review.missingQualifications.length > 0 && (
            <div>
              <h3 className="font-medium">Qualifications the posting asks for</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-on-surface-variant">
                {review.missingQualifications.map((m, i) => (
                  <li key={i}>
                    <span className="text-on-surface">{m.qualification}</span>
                    {m.status === "in_progress" ? " (in progress)" : ""}
                    {m.suggestion ? ` — ${m.suggestion}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {review.rejectionReasons.length > 0 && (
            <div>
              <h3 className="font-medium">Why a recruiter might reject this application</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-on-surface-variant">
                {review.rejectionReasons.map((r, i) => (
                  <li key={i}><span className="font-medium text-on-surface">{r.severity}:</span> {r.reason}</li>
                ))}
              </ul>
            </div>
          )}
          {review.improvements.length > 0 && (
            <div>
              <h3 className="font-medium">Recommended improvements</h3>
              <ol className="mt-1 space-y-1 text-on-surface-variant">
                {review.improvements.map((m, i) => (
                  <li key={i}>
                    <span className="mr-2 rounded bg-surface-container px-1.5 py-0.5 text-xs font-medium text-on-surface">P{m.priority}</span>
                    {m.action} {m.why}
                  </li>
                ))}
              </ol>
            </div>
          )}
          {review.notes && <p className="text-on-surface-variant">{review.notes}</p>}
        </div>
      )}

      <p className="mt-3 text-xs text-on-surface-variant">
        {createdAt && `Saved ${new Date(createdAt).toLocaleString()}. `}
        {remaining !== null && `${remaining} AI review${remaining === 1 ? "" : "s"} left today. `}
        Your profile text is sent to an AI service to write this. Based only on what is on your profile. It does not
        predict interviews or job offers.
      </p>
    </div>
  );
}
