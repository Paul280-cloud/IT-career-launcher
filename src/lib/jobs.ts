import { supabase } from "./supabase";
import { checkLegitimacy, type LegitimacyRating } from "./legitimacyCheck";
import { computeFitScore } from "./fitScore";
import { getCandidateCorpus } from "./profile";

export type Job = {
  id: string;
  profile_id: string;
  source_url: string | null;
  title: string;
  company_name: string;
  raw_description: string;
  legitimacy_rating: LegitimacyRating | null;
  legitimacy_reasons: string[];
  legitimacy_checked_at: string | null;
  fit_score: number | null;
  fit_score_matched_skills: string[];
  fit_score_missing_skills: string[];
  fit_score_notes: string[];
  fit_score_checked_at: string | null;
  category: string | null;
  created_at: string;
};

export async function listJobs(profileId: string): Promise<Job[]> {
  const { data, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Job[];
}

export async function getJob(jobId: string): Promise<Job | null> {
  const { data, error } = await supabase.from("jobs").select("*").eq("id", jobId).maybeSingle();
  if (error) throw error;
  return data as Job | null;
}

// Saves the user's own category for a job, or clears it (null) to go back to the automatic guess.
export async function updateJobCategory(jobId: string, category: string | null): Promise<void> {
  const { error } = await supabase.from("jobs").update({ category }).eq("id", jobId);
  if (error) throw error;
}

export async function deleteJob(jobId: string): Promise<void> {
  const { error } = await supabase.from("jobs").delete().eq("id", jobId);
  if (error) throw error;
}

export async function createJobWithLegitimacyCheck(input: {
  profileId: string;
  title: string;
  companyName: string;
  sourceUrl: string;
  rawDescription: string;
}): Promise<Job> {
  const result = checkLegitimacy(input.rawDescription, input.companyName, input.sourceUrl);

  const { data, error } = await supabase
    .from("jobs")
    .insert({
      profile_id: input.profileId,
      source_url: input.sourceUrl || null,
      title: input.title,
      company_name: input.companyName,
      raw_description: input.rawDescription,
      legitimacy_rating: result.rating,
      legitimacy_reasons: result.reasons,
      legitimacy_checked_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) throw error;
  return data as Job;
}

export async function calculateFitScore(job: Job): Promise<Job> {
  const candidateCorpus = await getCandidateCorpus(job.profile_id);
  const result = computeFitScore(candidateCorpus, job.raw_description);

  const { data, error } = await supabase
    .from("jobs")
    .update({
      fit_score: result.score,
      fit_score_matched_skills: result.matchedSkills,
      fit_score_missing_skills: result.missingSkills,
      fit_score_notes: result.notes,
      fit_score_checked_at: new Date().toISOString(),
    })
    .eq("id", job.id)
    .select()
    .single();

  if (error) throw error;
  return data as Job;
}

export async function recheckLegitimacy(job: Job): Promise<Job> {
  const result = checkLegitimacy(job.raw_description, job.company_name, job.source_url);

  const { data, error } = await supabase
    .from("jobs")
    .update({
      legitimacy_rating: result.rating,
      legitimacy_reasons: result.reasons,
      legitimacy_checked_at: new Date().toISOString(),
    })
    .eq("id", job.id)
    .select()
    .single();

  if (error) throw error;
  return data as Job;
}
