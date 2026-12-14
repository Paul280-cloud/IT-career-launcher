import { supabase } from "./supabase";
import {
  isDuplicateName,
  validateDateOrder,
  validateRequired,
  validateUrl,
} from "./validation";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  portfolio_url: string | null;
  summary: string | null;
  target_role: string | null;
  availability: string | null;
  available_from: string | null;
  work_arrangement: string | null;
  preferred_locations: string | null;
  work_authorisation: string | null;
  created_at: string;
  updated_at: string;
};

export const AVAILABILITY_OPTIONS = [
  { value: "immediately", label: "Available immediately" },
  { value: "notice_period", label: "Serving a notice period" },
  { value: "from_date", label: "Available from a date" },
  { value: "studying", label: "Still studying" },
] as const;

export const WORK_ARRANGEMENT_OPTIONS = [
  { value: "onsite", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
  { value: "any", label: "Open to any" },
] as const;

export const WORK_AUTHORISATION_OPTIONS = [
  { value: "sa_citizen", label: "South African citizen" },
  { value: "permanent_resident", label: "Permanent resident" },
  { value: "work_permit", label: "Hold a valid work permit" },
  { value: "needs_sponsorship", label: "Need sponsorship to work in South Africa" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export function optionLabel(
  options: ReadonlyArray<{ value: string; label: string }>,
  value: string | null | undefined
): string | null {
  return options.find((o) => o.value === value)?.label ?? null;
}

export type Education = {
  id: string;
  profile_id: string;
  institution: string;
  qualification: string;
  field_of_study: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  notes: string | null;
};

export type WorkExperience = {
  id: string;
  profile_id: string;
  employer: string;
  job_title: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  description: string | null;
};

export type Skill = {
  id: string;
  profile_id: string;
  name: string;
  category: string | null;
  proficiency: string | null;
};

export type Certification = {
  id: string;
  profile_id: string;
  name: string;
  issuer: string | null;
  issue_date: string | null;
  credential_url: string | null;
};

export type CandidateProject = {
  id: string;
  profile_id: string;
  name: string;
  description: string | null;
  repo_url: string | null;
  live_url: string | null;
};

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertProfile(profile: Partial<Profile> & { id: string }) {
  validateUrl(profile.linkedin_url, "LinkedIn URL");
  validateUrl(profile.github_url, "GitHub URL");
  validateUrl(profile.portfolio_url, "Portfolio URL");
  const { data, error } = await supabase
    .from("profiles")
    .upsert(sanitize(profile))
    .select()
    .single();
  if (error) throw error;
  return data as Profile;
}

async function listByProfile<T>(table: string, profileId: string): Promise<T[]> {
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .eq("profile_id", profileId)
    .order("id");
  if (error) throw error;
  return (data ?? []) as T[];
}

export const listEducation = (profileId: string) => listByProfile<Education>("education", profileId);
export const listWorkExperience = (profileId: string) =>
  listByProfile<WorkExperience>("work_experience", profileId);
export const listSkills = (profileId: string) => listByProfile<Skill>("skills", profileId);
export const listCertifications = (profileId: string) =>
  listByProfile<Certification>("certifications", profileId);
export const listProjects = (profileId: string) =>
  listByProfile<CandidateProject>("projects", profileId);

// Empty-string form fields (e.g. a cleared or disabled date input) must become
// null before hitting Postgres — an empty string is not a valid date/number value.
function sanitize<T extends object>(row: T): T {
  const cleaned = { ...row } as Record<string, unknown>;
  for (const key of Object.keys(cleaned)) {
    if (cleaned[key] === "") {
      cleaned[key] = null;
    }
  }
  return cleaned as T;
}

async function upsertRow<T extends { id?: string }>(table: string, row: T) {
  const { data, error } = await supabase.from(table).upsert(sanitize(row)).select().single();
  if (error) throw error;
  return data;
}

export const upsertEducation = (row: Partial<Education> & { profile_id: string }) => {
  validateRequired(row.qualification, "Qualification");
  validateRequired(row.institution, "Institution");
  validateDateOrder(row.start_date, row.end_date, row.is_current);
  return upsertRow("education", row);
};
export const upsertWorkExperience = (row: Partial<WorkExperience> & { profile_id: string }) => {
  validateRequired(row.employer, "Employer");
  validateRequired(row.job_title, "Job title");
  validateDateOrder(row.start_date, row.end_date, row.is_current);
  return upsertRow("work_experience", row);
};
export const upsertSkill = async (row: Partial<Skill> & { profile_id: string }) => {
  validateRequired(row.name, "Skill name");
  const existing = await listSkills(row.profile_id);
  const others = existing.filter((s) => s.id !== row.id).map((s) => s.name);
  if (isDuplicateName(others, row.name ?? "")) {
    throw new Error(`"${(row.name ?? "").trim()}" is already in your skills.`);
  }
  return upsertRow("skills", row);
};
export const upsertCertification = (row: Partial<Certification> & { profile_id: string }) => {
  validateRequired(row.name, "Certification name");
  validateUrl(row.credential_url, "Credential URL");
  return upsertRow("certifications", row);
};
export const upsertProject = (row: Partial<CandidateProject> & { profile_id: string }) => {
  validateRequired(row.name, "Project name");
  validateUrl(row.repo_url, "Repo URL");
  validateUrl(row.live_url, "Live URL");
  return upsertRow("projects", row);
};

async function deleteRow(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}

export const deleteEducation = (id: string) => deleteRow("education", id);
export const deleteWorkExperience = (id: string) => deleteRow("work_experience", id);
export const deleteSkill = (id: string) => deleteRow("skills", id);
export const deleteCertification = (id: string) => deleteRow("certifications", id);
export const deleteProject = (id: string) => deleteRow("projects", id);

// Adds the candidate's job preferences to the profile text, so the AI can judge location,
// work-arrangement and availability fit. Work authorisation is left out if they chose
// "prefer not to say".
export function buildAiCandidateText(profile: Profile | null, corpus: string): string {
  if (!profile) return corpus;
  const lines: string[] = [];
  if (profile.location?.trim()) lines.push(`Location: ${profile.location.trim()}`);
  if (profile.preferred_locations?.trim()) lines.push(`Preferred locations: ${profile.preferred_locations.trim()}`);
  const arrangement = optionLabel(WORK_ARRANGEMENT_OPTIONS, profile.work_arrangement);
  if (arrangement) lines.push(`Work arrangement preference: ${arrangement}`);
  const availability = optionLabel(AVAILABILITY_OPTIONS, profile.availability);
  if (availability) {
    lines.push(`Availability: ${availability}${profile.availability === "from_date" && profile.available_from ? ` (${profile.available_from})` : ""}`);
  }
  if (profile.work_authorisation && profile.work_authorisation !== "prefer_not_to_say") {
    const auth = optionLabel(WORK_AUTHORISATION_OPTIONS, profile.work_authorisation);
    if (auth) lines.push(`Work authorisation: ${auth}`);
  }
  return lines.length ? `${corpus}\n${lines.join("\n")}` : corpus;
}

export async function getCandidateForAi(profileId: string): Promise<string> {
  const [profile, corpus] = await Promise.all([getProfile(profileId), getCandidateCorpus(profileId)]);
  return buildAiCandidateText(profile, corpus);
}

// Pulls together everything on a candidate's profile into one block of text, for
// comparing against a job posting's text (fit scoring) or building a tailored CV
// later. Never invents anything — it's a plain concatenation of what the candidate
// actually entered.
export async function getCandidateCorpus(profileId: string): Promise<string> {
  const [profile, education, work, skills, certifications, projects] = await Promise.all([
    getProfile(profileId),
    listEducation(profileId),
    listWorkExperience(profileId),
    listSkills(profileId),
    listCertifications(profileId),
    listProjects(profileId),
  ]);

  const parts: string[] = [];

  if (profile) {
    parts.push(profile.target_role ?? "", profile.summary ?? "");
  }
  for (const e of education) {
    parts.push(e.qualification, e.institution, e.field_of_study ?? "", e.notes ?? "");
  }
  for (const w of work) {
    parts.push(w.job_title, w.employer, w.description ?? "");
  }
  for (const s of skills) {
    parts.push(s.name, s.category ?? "");
  }
  for (const c of certifications) {
    parts.push(c.name, c.issuer ?? "");
  }
  for (const p of projects) {
    parts.push(p.name, p.description ?? "");
  }

  return parts.filter(Boolean).join("\n");
}
