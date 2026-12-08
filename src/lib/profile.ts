import { supabase } from "./supabase";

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
  created_at: string;
  updated_at: string;
};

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

export const upsertEducation = (row: Partial<Education> & { profile_id: string }) =>
  upsertRow("education", row);
export const upsertWorkExperience = (row: Partial<WorkExperience> & { profile_id: string }) =>
  upsertRow("work_experience", row);
export const upsertSkill = (row: Partial<Skill> & { profile_id: string }) =>
  upsertRow("skills", row);
export const upsertCertification = (row: Partial<Certification> & { profile_id: string }) =>
  upsertRow("certifications", row);
export const upsertProject = (row: Partial<CandidateProject> & { profile_id: string }) =>
  upsertRow("projects", row);

async function deleteRow(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}

export const deleteEducation = (id: string) => deleteRow("education", id);
export const deleteWorkExperience = (id: string) => deleteRow("work_experience", id);
export const deleteSkill = (id: string) => deleteRow("skills", id);
export const deleteCertification = (id: string) => deleteRow("certifications", id);
export const deleteProject = (id: string) => deleteRow("projects", id);
