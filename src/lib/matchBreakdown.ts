// A transparent match breakdown computed from the AI review's findings. Every number comes
// from a fixed formula shown to the user, and criteria with no information are left out
// (not guessed). It is an assessment of how well the profile matches this posting, NOT the
// chance of getting an interview.

import type { FitStatus, Requirement, Review } from "./aiReview";

export type Criterion = {
  key: string;
  label: string;
  weight: number;
  score: number | null;
  explanation: string;
};

export type MatchBreakdown = {
  criteria: Criterion[];
  overall: number | null;
  usedWeight: number;
  formula: string;
};

export const WEIGHTS = {
  essential: 55,
  preferred: 10,
  qualifications: 20,
  location: 5,
  workArrangement: 5,
  seniority: 5,
} as const;

function requirementScore(items: Requirement[]): { score: number | null; explanation: string } {
  if (items.length === 0) return { score: null, explanation: "The posting lists none." };
  const d = items.filter((r) => r.status === "demonstrated").length;
  const p = items.filter((r) => r.status === "partial").length;
  const n = items.length - d - p;
  const score = Math.round(((d + 0.5 * p) / items.length) * 100);
  return { score, explanation: `${d} shown, ${p} partly shown, ${n} not shown (of ${items.length}). Partly shown counts half.` };
}

const LOGISTIC_POINTS: Record<FitStatus, number | null> = { fits: 100, stretch: 50, mismatch: 0, unknown: null };
const STATUS_WORDS: Record<FitStatus, string> = {
  fits: "fits",
  stretch: "partly fits",
  mismatch: "doesn't fit",
  unknown: "can't be judged from the posting or your profile",
};

export function computeMatchBreakdown(review: Review): MatchBreakdown {
  const essential = requirementScore(review.essential);
  const preferred = requirementScore(review.preferred);

  // Qualification gaps only count when the AI found some; an empty list says nothing.
  const q = review.missingQualifications;
  const qScore =
    q.length === 0
      ? null
      : Math.round(q.reduce((a, m) => a + (m.status === "in_progress" ? 70 : 30), 0) / q.length);
  const qExplanation =
    q.length === 0
      ? "No qualification gap was found, so this isn't scored."
      : `${q.length} qualification${q.length === 1 ? "" : "s"} asked for but not fully shown (in progress counts 70, missing counts 30).`;

  const logistic = (label: string, l: Review["fit"]["location"]): { score: number | null; explanation: string } => ({
    score: LOGISTIC_POINTS[l.status],
    explanation: `${label}${l.jobValue ? ` (${l.jobValue})` : ""} ${STATUS_WORDS[l.status]}.${l.note ? ` ${l.note}` : ""}`,
  });
  const loc = logistic("Location", review.fit.location);
  const arr = logistic("Work arrangement", review.fit.workArrangement);
  const sen = logistic("Seniority", review.fit.seniority);

  const criteria: Criterion[] = [
    { key: "essential", label: "Essential requirements", weight: WEIGHTS.essential, ...essential },
    { key: "preferred", label: "Preferred requirements", weight: WEIGHTS.preferred, ...preferred },
    { key: "qualifications", label: "Qualifications", weight: WEIGHTS.qualifications, score: qScore, explanation: qExplanation },
    { key: "location", label: "Location", weight: WEIGHTS.location, ...loc },
    { key: "workArrangement", label: "Work arrangement", weight: WEIGHTS.workArrangement, ...arr },
    { key: "seniority", label: "Seniority", weight: WEIGHTS.seniority, ...sen },
  ];

  const scored = criteria.filter((c) => c.score !== null);
  const usedWeight = scored.reduce((a, c) => a + c.weight, 0);
  const overall =
    usedWeight === 0 ? null : Math.round(scored.reduce((a, c) => a + c.weight * (c.score as number), 0) / usedWeight);

  return {
    criteria,
    overall,
    usedWeight,
    formula:
      "Weighted average of the scored criteria: essential 55%, preferred 10%, qualifications 20%, location 5%, work arrangement 5%, seniority 5%. Criteria with no information are left out and the rest are re-weighted.",
  };
}
