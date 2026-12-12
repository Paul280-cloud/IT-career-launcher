import { supabase } from "./supabase";
import { generateTailoredCv, type CandidateProfileBundle, type JobContext } from "./cvGenerator";
import { getJob, type Job } from "./jobs";
import { computeFitScore } from "./fitScore";
import {
  getProfile,
  listCertifications,
  listEducation,
  listProjects,
  listSkills,
  listWorkExperience,
} from "./profile";

export type TailoredCv = {
  id: string;
  profile_id: string;
  job_id: string;
  cv_content: string;
  cover_letter_content: string;
  generated_at: string;
  fit_score: number | null;
  fit_matched_skills: string[];
  fit_missing_skills: string[];
  fit_scored_at: string | null;
};

export type TailoredCvWithJob = TailoredCv & {
  jobs: { title: string; company_name: string } | null;
};

export type Verdict = { label: string; advice: string; tone: "green" | "amber" | "red" };

// Plain-language "should I apply?" read of a CV's score.
export function verdictFor(score: number, requiredSkillCount: number): Verdict {
  // Too few recognisable skills in the posting to say anything meaningful.
  if (requiredSkillCount < 3) {
    return {
      label: "Not enough to judge from keywords alone",
      advice: `Only ${requiredSkillCount} skill${requiredSkillCount === 1 ? "" : "s"} from the checker's list appeared in this posting, so the score isn't reliable. Read the posting yourself and compare it to your CV.`,
      tone: "amber",
    };
  }
  if (score >= 70) {
    return {
      label: "Strong match — you're qualified to apply",
      advice: "This CV covers most of what the posting asks for.",
      tone: "green",
    };
  }
  if (score >= 40) {
    return {
      label: "Partial match — worth applying if you can address the gaps",
      advice: "Consider learning or adding evidence for the missing skills below.",
      tone: "amber",
    };
  }
  return {
    label: "Weak match — probably not ready to apply yet",
    advice: "Most of the posting's skills aren't shown on this CV.",
    tone: "red",
  };
}

// Scores the tailored CV's own text against the job description and saves it.
export async function scoreCv(cv: TailoredCv): Promise<TailoredCv> {
  const job = await getJob(cv.job_id);
  if (!job) throw new Error("The job for this CV could not be found.");

  const result = computeFitScore(cv.cv_content, job.raw_description);

  const { data, error } = await supabase
    .from("tailored_cvs")
    .update({
      fit_score: result.score,
      fit_matched_skills: result.matchedSkills,
      fit_missing_skills: result.missingSkills,
      fit_scored_at: new Date().toISOString(),
    })
    .eq("id", cv.id)
    .select()
    .single();

  if (error) throw error;
  return data as TailoredCv;
}

// Saves edits to a tailored CV and/or its cover letter, then re-scores the CV text so the
// score on the page matches what was saved.
export async function updateCvTexts(
  cv: TailoredCv,
  changes: { cv_content?: string; cover_letter_content?: string }
): Promise<TailoredCv> {
  const { data, error } = await supabase
    .from("tailored_cvs")
    .update(changes)
    .eq("id", cv.id)
    .select()
    .single();
  if (error) throw error;
  const saved = data as TailoredCv;
  return changes.cv_content !== undefined ? scoreCv(saved) : saved;
}

export async function generateAndSaveCv(
  profileId: string,
  email: string,
  job: Job
): Promise<TailoredCv> {
  const [profile, education, work, skills, certifications, projects] = await Promise.all([
    getProfile(profileId),
    listEducation(profileId),
    listWorkExperience(profileId),
    listSkills(profileId),
    listCertifications(profileId),
    listProjects(profileId),
  ]);

  if (!profile) {
    throw new Error("Your profile hasn't been set up yet — fill in the Profile page first.");
  }

  const { cv, coverLetter } = generateTailoredCv(
    { profile, email, education, work, skills, certifications, projects },
    {
      title: job.title,
      companyName: job.company_name,
      matchedSkills: job.fit_score_matched_skills,
      missingSkills: job.fit_score_missing_skills,
    }
  );

  const score = computeFitScore(cv, job.raw_description);

  const { data, error } = await supabase
    .from("tailored_cvs")
    .insert({
      profile_id: profileId,
      job_id: job.id,
      cv_content: cv,
      cover_letter_content: coverLetter,
      fit_score: score.score,
      fit_matched_skills: score.matchedSkills,
      fit_missing_skills: score.missingSkills,
      fit_scored_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data as TailoredCv;
}

export async function listCvs(profileId: string): Promise<TailoredCvWithJob[]> {
  const { data, error } = await supabase
    .from("tailored_cvs")
    .select("*, jobs(title, company_name)")
    .eq("profile_id", profileId)
    .order("generated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as TailoredCvWithJob[];
}

export async function getCv(cvId: string): Promise<TailoredCvWithJob | null> {
  const { data, error } = await supabase
    .from("tailored_cvs")
    .select("*, jobs(title, company_name)")
    .eq("id", cvId)
    .maybeSingle();
  if (error) throw error;
  return data as TailoredCvWithJob | null;
}

export async function deleteCv(cvId: string): Promise<void> {
  const { error } = await supabase.from("tailored_cvs").delete().eq("id", cvId);
  if (error) throw error;
}

// Rebuilds the full profile bundle + job context behind a saved tailored CV, for
// generating the exact-template PDF (which needs structured data, not the
// markdown snapshot).
export async function getTemplateDataForCv(
  cv: TailoredCv,
  email: string
): Promise<{ bundle: CandidateProfileBundle; jobContext: JobContext | null }> {
  const [profile, education, work, skills, certifications, projects, job] = await Promise.all([
    getProfile(cv.profile_id),
    listEducation(cv.profile_id),
    listWorkExperience(cv.profile_id),
    listSkills(cv.profile_id),
    listCertifications(cv.profile_id),
    listProjects(cv.profile_id),
    getJob(cv.job_id),
  ]);

  if (!profile) {
    throw new Error("Your profile could not be found.");
  }

  const bundle: CandidateProfileBundle = {
    profile,
    email,
    education,
    work,
    skills,
    certifications,
    projects,
  };

  const jobContext: JobContext | null = job
    ? {
        title: job.title,
        companyName: job.company_name,
        matchedSkills: job.fit_score_matched_skills,
        missingSkills: job.fit_score_missing_skills,
      }
    : null;

  return { bundle, jobContext };
}
