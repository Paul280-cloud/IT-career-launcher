import type { Job } from "./jobs";
import type { TailoredCvWithJob } from "./cvs";
import type { Profile } from "./profile";
import { listJobs } from "./jobs";
import { listCvs } from "./cvs";
import {
  listApplications,
  summarise,
  type ApplicationStatus,
  type ApplicationSummary,
} from "./applications";
import {
  getProfile,
  listEducation,
  listProjects,
  listSkills,
  listWorkExperience,
} from "./profile";

export type ChecklistItem = { label: string; done: boolean };

export type DashboardStats = {
  jobCount: number;
  cvCount: number;
  applications: ApplicationSummary;
  averageCvScore: number | null;
  legitimacy: { green: number; amber: number; red: number; unchecked: number };
  recentJobs: Job[];
  completeness: { percent: number; items: ChecklistItem[] };
};

export function computeCompleteness(input: {
  profile: Profile | null;
  educationCount: number;
  workCount: number;
  skillCount: number;
  projectCount: number;
}): { percent: number; items: ChecklistItem[] } {
  const p = input.profile;
  const items: ChecklistItem[] = [
    { label: "Add a professional summary", done: !!p?.summary?.trim() },
    { label: "Set your target role", done: !!p?.target_role?.trim() },
    { label: "Add contact details (phone and location)", done: !!p?.phone?.trim() && !!p?.location?.trim() },
    { label: "Add at least one link (LinkedIn, GitHub or portfolio)", done: !!(p?.linkedin_url || p?.github_url || p?.portfolio_url) },
    { label: "Add your education", done: input.educationCount > 0 },
    { label: "Add work experience", done: input.workCount > 0 },
    { label: "List at least 3 skills", done: input.skillCount >= 3 },
    { label: "Add a project", done: input.projectCount > 0 },
  ];
  const done = items.filter((i) => i.done).length;
  return { percent: Math.round((done / items.length) * 100), items };
}

export function computeDashboardStats(input: {
  jobs: Job[];
  cvs: TailoredCvWithJob[];
  applications?: Array<{ status: ApplicationStatus; reached_interview: boolean; applied_at?: string | null }>;
  completeness: { percent: number; items: ChecklistItem[] };
}): DashboardStats {
  const legitimacy = { green: 0, amber: 0, red: 0, unchecked: 0 };
  for (const j of input.jobs) {
    if (j.legitimacy_rating) legitimacy[j.legitimacy_rating] += 1;
    else legitimacy.unchecked += 1;
  }
  const scored = input.cvs.filter((c) => c.fit_score !== null) as Array<
    TailoredCvWithJob & { fit_score: number }
  >;
  const averageCvScore =
    scored.length === 0
      ? null
      : Math.round(scored.reduce((sum, c) => sum + c.fit_score, 0) / scored.length);

  return {
    jobCount: input.jobs.length,
    cvCount: input.cvs.length,
    applications: summarise(input.applications ?? []),
    averageCvScore,
    legitimacy,
    recentJobs: input.jobs.slice(0, 5),
    completeness: input.completeness,
  };
}

export async function getDashboardStats(profileId: string): Promise<DashboardStats> {
  const [jobs, cvs, applications, profile, education, work, skills, projects] = await Promise.all([
    listJobs(profileId),
    listCvs(profileId),
    listApplications(profileId),
    getProfile(profileId),
    listEducation(profileId),
    listWorkExperience(profileId),
    listSkills(profileId),
    listProjects(profileId),
  ]);
  return computeDashboardStats({
    jobs,
    cvs,
    applications,
    completeness: computeCompleteness({
      profile,
      educationCount: education.length,
      workCount: work.length,
      skillCount: skills.length,
      projectCount: projects.length,
    }),
  });
}
