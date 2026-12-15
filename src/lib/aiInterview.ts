import { supabase } from "./supabase";
import { AiReviewError, friendlyAiError, type AiErrorCode } from "./aiReview";
import type { AnswerFeedback } from "./mockInterview";

export type FeedbackResponse = {
  mode: "live" | "mock";
  feedback: AnswerFeedback | null;
  cached?: boolean;
  remaining?: number;
  message?: string;
};

export function isFeedbackResponse(v: unknown): v is FeedbackResponse {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (o.mode !== "live" && o.mode !== "mock") return false;
  if (o.mode === "mock") return true;
  const f = o.feedback as { scores?: unknown; strengths?: unknown; improvements?: unknown } | null;
  return !!f && typeof f === "object" && !!f.scores && Array.isArray(f.strengths) && Array.isArray(f.improvements);
}

export async function requestAnswerFeedback(input: {
  jobId: string; job: string; jobTitle?: string; company?: string; candidate: string; question: string; category: string; answer: string; refresh?: boolean;
}): Promise<FeedbackResponse> {
  const { data, error } = await supabase.functions.invoke("score-interview-answer", {
    body: { job_id: input.jobId, job: input.job, job_title: input.jobTitle ?? "", company: input.company ?? "", candidate: input.candidate, question: input.question, category: input.category, answer: input.answer, refresh: input.refresh === true },
  });
  if (error) {
    let code: string | undefined;
    let message: string | undefined;
    const ctx = (error as { context?: unknown }).context;
    if (typeof Response !== "undefined" && ctx instanceof Response) {
      try {
        const body = await ctx.clone().json();
        code = typeof body?.code === "string" ? body.code : undefined;
        message = typeof body?.error === "string" ? body.error : undefined;
      } catch {
        /* no readable body */
      }
    }
    throw new AiReviewError(friendlyAiError(code, message), (code as AiErrorCode) ?? "network");
  }
  if (!isFeedbackResponse(data)) throw new AiReviewError("The feedback service sent an unexpected reply.", "unknown");
  return data;
}
