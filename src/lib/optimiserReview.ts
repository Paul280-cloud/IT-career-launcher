// When an AI review exists for the job, the Optimiser scorecard uses its match breakdown for
// the two scores the built-in skill list often can't give (it knows only ~70 skill names),
// so this page and the review card tell the same story. Everything else stays rule-based.

import type { Review } from "./aiReview";
import { computeMatchBreakdown } from "./matchBreakdown";
import type { ScoreItem } from "./optimiser";

export function applyReviewToScorecard(scorecard: ScoreItem[], review: Review | null): ScoreItem[] {
  if (!review) return scorecard;
  const b = computeMatchBreakdown(review);
  const essential = b.criteria.find((c) => c.key === "essential");
  return scorecard.map((s) => {
    if (s.name === "Overall job match" && b.overall !== null) {
      return { ...s, score: b.overall, explanation: "From this job's AI review: a weighted match of requirements, qualifications and fit (see the review for the breakdown)." };
    }
    if (s.name === "Technical skill alignment" && essential && essential.score !== null) {
      return { ...s, score: essential.score, explanation: `From this job's AI review: ${essential.explanation}` };
    }
    return s;
  });
}
