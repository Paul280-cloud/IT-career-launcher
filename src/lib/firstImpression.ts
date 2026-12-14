// The "first impression" a recruiter gets in the first few seconds: the headline, what
// stands out, and what raises a question. It is built only from the profile, the CV and
// the Optimiser's findings. It is not a prediction of any decision.

import type { CandidateProfileBundle } from "./cvGenerator";
import type { OptimiserResult } from "./optimiser";
import type { Review } from "./aiReview";
import { findEvidence } from "./interviewPrep";

export type FirstImpression = {
  headline: string;
  standsOut: string[];
  raisesQuestions: string[];
};

export function buildFirstImpression(input: {
  bundle: CandidateProfileBundle;
  result: OptimiserResult;
  matchedSkills: string[];
  review: Review | null;
}): FirstImpression {
  const { bundle: b, result, matchedSkills, review } = input;
  const p = b.profile;
  const role = p.target_role?.trim();
  const latest = [...b.work].sort((a, c) => (c.start_date ?? "").localeCompare(a.start_date ?? ""))[0];
  const study = b.education[0];

  const parts: string[] = [];
  if (role) parts.push(role);
  else parts.push("No target role stated");
  if (latest) parts.push(`latest role: ${latest.job_title} at ${latest.employer}`);
  else if (study) parts.push(`${study.qualification ?? "Education"}${study.institution ? `, ${study.institution}` : ""}`);
  const headline = parts.join(" · ");

  const evidenceItems = [
    ...b.work.map((w) => `${w.job_title} ${w.employer} ${w.description ?? ""}`),
    ...b.projects.map((x) => `${x.name} ${x.description ?? ""}`),
  ];
  const backed = matchedSkills.filter((s) => findEvidence(s, evidenceItems, 1).length > 0).slice(0, 4);

  const standsOut: string[] = [];
  if (backed.length) standsOut.push(`Skills this job asks for, backed by real work or projects: ${backed.join(", ")}.`);
  if (b.projects.length) standsOut.push(`${b.projects.length} project${b.projects.length === 1 ? "" : "s"} on your profile.`);
  if (p.github_url || p.portfolio_url) standsOut.push("A link to your code or portfolio.");
  if (review) {
    for (const t of review.transferable.slice(0, 2)) standsOut.push(`Transferable: ${t.skill}.`);
    if (review.entryLevel.acceptsEntryLevel) standsOut.push("The posting is open to entry-level candidates.");
  }

  const raisesQuestions: string[] = [];
  if (!p.summary?.trim()) raisesQuestions.push("No professional summary at the top.");
  if (result.mandatoryMissing.length) raisesQuestions.push(`Must-have skills not shown: ${result.mandatoryMissing.slice(0, 3).join(", ")}.`);
  if (review) {
    for (const r of review.rejectionReasons.filter((x) => x.severity === "high").slice(0, 2)) raisesQuestions.push(r.reason);
  }
  const failedAts = result.ats.checks.filter((c) => !c.pass);
  if (failedAts.length) raisesQuestions.push(`The tailored CV fails ${failedAts.length} ATS check${failedAts.length === 1 ? "" : "s"}.`);

  return { headline, standsOut, raisesQuestions: [...new Set(raisesQuestions)] };
}
