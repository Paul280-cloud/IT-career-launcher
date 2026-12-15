// Finds the skills that keep coming up in the user's saved jobs but are not on their profile.
// Real data only: a gap is counted once per job, and nothing is guessed. Two sources:
// the rule-based skill vocabulary, and the keywords from a saved AI review (which also tell
// us whether the job treated the skill as essential).

import { computeFitScore, termAppearsIn } from "./fitScore";
import { resourcesFor, type LearningResource } from "../data/learningResources";

export type GapJob = {
  id: string;
  title: string;
  raw_description: string;
  // Keywords from a saved AI review of this job, if one exists.
  aiKeywords?: Array<{ term: string; kind: "essential" | "preferred" }>;
};

export type SkillGap = {
  skill: string;
  jobCount: number;
  essentialCount: number;
  jobs: Array<{ id: string; title: string }>;
  resources: LearningResource[];
};

export type GapReport = {
  gaps: SkillGap[];
  jobsAnalysed: number;
  note: string | null;
};

const MIN_JOBS_FOR_TREND = 3;

// Degrees, diplomas and general soft skills are not something a short course fixes, so they
// stay out of the learning ranking (the AI review still shows them on the job page).
const QUALIFICATION = /\b(b\.?com|bsc|b\.?tech|btech|degree|diploma|honours|nqf|matric|grade 12|qualification|certificate in|national certificate)\b/i;
const SOFT_SKILL = /\b(communication|analytical|problem[- ]solving|team ?work|team player|interpersonal|leadership|time management|attention to detail|organi[sz]ational|self[- ]motivated|work ethic|adaptab|critical thinking|multitask)/i;

export function isLearnableSkill(term: string): boolean {
  return !QUALIFICATION.test(term) && !SOFT_SKILL.test(term);
}

export function analyseGaps(jobs: GapJob[], candidateText: string, profileSkills: string[] = []): GapReport {
  const owned = new Set(profileSkills.map((s) => s.trim().toLowerCase()));
  const map = new Map<string, Map<string, string>>();
  const essentialJobs = new Set<string>();

  function add(skill: string, job: GapJob, essential: boolean) {
    const key = skill.trim().toLowerCase();
    if (!key || !isLearnableSkill(key) || owned.has(key) || termAppearsIn(key, candidateText)) return;
    const jobsForSkill = map.get(key) ?? new Map<string, string>();
    jobsForSkill.set(job.id, job.title);
    map.set(key, jobsForSkill);
    if (essential) essentialJobs.add(`${key}|${job.id}`);
  }

  for (const job of jobs) {
    for (const skill of computeFitScore(candidateText, job.raw_description).missingSkills) add(skill, job, false);
    for (const k of job.aiKeywords ?? []) add(k.term, job, k.kind === "essential");
  }

  const gaps: SkillGap[] = [...map.entries()].map(([skill, jobMap]) => ({
    skill,
    jobCount: jobMap.size,
    essentialCount: [...jobMap.keys()].filter((id) => essentialJobs.has(`${skill}|${id}`)).length,
    jobs: [...jobMap.entries()].map(([id, title]) => ({ id, title })),
    resources: resourcesFor(skill),
  }));

  gaps.sort((a, b) => b.jobCount - a.jobCount || b.essentialCount - a.essentialCount || a.skill.localeCompare(b.skill));

  const note =
    jobs.length === 0
      ? "Save some jobs first. The ranking is built from the jobs you have saved."
      : jobs.length < MIN_JOBS_FOR_TREND
        ? `Only ${jobs.length} saved job${jobs.length === 1 ? "" : "s"} so far, so this is a first look rather than a trend. Save more jobs for a reliable ranking.`
        : null;

  return { gaps, jobsAnalysed: jobs.length, note };
}
