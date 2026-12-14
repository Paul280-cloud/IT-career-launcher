import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getStoredReview } from "../lib/aiReview";
import { compareCvs } from "../lib/cvCompare";
import { computeFitScore } from "../lib/fitScore";
import { getJob } from "../lib/jobs";
import { getOriginalCv, type OriginalCv } from "../lib/originalCv";

export function CvComparePanel({ jobId, tailoredText }: { jobId: string; tailoredText: string }) {
  const { user } = useAuth();
  const [original, setOriginal] = useState<OriginalCv | null | undefined>(undefined);
  const [terms, setTerms] = useState<string[]>([]);
  const [source, setSource] = useState<"ai" | "builtin">("builtin");

  useEffect(() => {
    if (!user) return;
    let live = true;
    Promise.all([getOriginalCv(user.id), getStoredReview(jobId), getJob(jobId)])
      .then(([o, review, job]) => {
        if (!live) return;
        setOriginal(o);
        if (review && review.review.keywords.length > 0) {
          setTerms(review.review.keywords.map((k) => k.term));
          setSource("ai");
        } else if (job) {
          // No AI review yet: every skill term in the posting, using the built-in list.
          setTerms(computeFitScore("", job.raw_description).missingSkills);
          setSource("builtin");
        }
      })
      .catch(() => { if (live) setOriginal(null); });
    return () => { live = false; };
  }, [user, jobId]);

  const result = useMemo(
    () => (original ? compareCvs(original.content, tailoredText, terms) : null),
    [original, tailoredText, terms]
  );

  if (original === undefined) return null;

  return (
    <div className="rounded-lg border border-line bg-card p-5">
      <h2 className="font-semibold text-on-surface">Compare with your original CV</h2>
      {!original ? (
        <p className="mt-2 text-sm text-on-surface-variant">
          No original CV saved. When you <Link to="/profile/import" className="text-primary hover:underline">import a CV</Link>,
          tick the box to keep a copy and you can compare it with tailored CVs here.
        </p>
      ) : !result || result.keywords.length === 0 ? (
        <p className="mt-2 text-sm text-on-surface-variant">No job keywords found to compare yet. Run the AI review on the job page first.</p>
      ) : (
        <div className="mt-2 space-y-3 text-sm text-on-surface">
          <p>
            Job keywords found: original CV <strong>{result.originalCount}</strong> of {result.keywords.length}, this tailored CV{" "}
            <strong>{result.tailoredCount}</strong> of {result.keywords.length}. Length: {result.originalWords} words before,{" "}
            {result.tailoredWords} after.
          </p>
          <ul className="space-y-1 text-on-surface-variant">
            {result.keywords.map((k) => (
              <li key={k.term}>
                <span className="font-medium text-on-surface">{k.term}</span>: original{" "}
                {k.inOriginal ? "✓" : "✗"}, tailored {k.inTailored ? "✓" : "✗"}
                {k.inTailored && !k.inOriginal && " (gained)"}
                {k.inOriginal && !k.inTailored && " (lost: consider adding it back)"}
              </li>
            ))}
          </ul>
          <p className="text-xs text-on-surface-variant">
            {source === "ai" ? "Keywords come from this job's AI review." : "Keywords come from the built-in skill list (no AI review saved for this job)."}{" "}
            Saved original: {original.file_name ?? "imported CV"}, {new Date(original.saved_at).toLocaleDateString()}. This counts keywords only.
            It does not say how a recruiter will see either CV.
          </p>
        </div>
      )}
    </div>
  );
}
