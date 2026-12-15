import { supabase } from "./supabase";
import type { AnswerFeedback } from "./mockInterview";

export type InterviewSession = { id: string; profile_id: string; job_id: string; started_at: string; completed_at: string | null };
export type InterviewAnswer = {
  id: string; session_id: string; position: number; category: string; question: string; answer: string;
  scored_by: "ai" | "basic"; feedback: AnswerFeedback | { basic: unknown } | null; created_at: string;
};

export async function createSession(profileId: string, jobId: string): Promise<InterviewSession> {
  const { data, error } = await supabase.from("interview_sessions").insert({ profile_id: profileId, job_id: jobId }).select().single();
  if (error) throw error;
  return data as InterviewSession;
}

export async function saveAnswer(row: {
  session_id: string; profile_id: string; position: number; category: string; question: string; answer: string;
  scored_by: "ai" | "basic"; feedback: unknown;
}): Promise<void> {
  const { error } = await supabase.from("interview_answers").insert(row);
  if (error) throw error;
}

export async function completeSession(sessionId: string): Promise<void> {
  const { error } = await supabase.from("interview_sessions").update({ completed_at: new Date().toISOString() }).eq("id", sessionId);
  if (error) throw error;
}

export async function listSessionsWithAnswers(jobId: string): Promise<Array<InterviewSession & { interview_answers: InterviewAnswer[] }>> {
  const { data, error } = await supabase
    .from("interview_sessions")
    .select("*, interview_answers(*)")
    .eq("job_id", jobId)
    .order("started_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data ?? []) as Array<InterviewSession & { interview_answers: InterviewAnswer[] }>;
}
