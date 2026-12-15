import { supabase } from "./supabase";
import { AiReviewError, friendlyAiError, type AiErrorCode } from "./aiReview";

export type WordingSuggestion = {
  target: "summary" | "experience" | "project";
  original: string;
  suggested: string;
  why: string;
};

export type WordingResponse = {
  mode: "live" | "mock";
  suggestions: WordingSuggestion[];
  dropped: number;
  cached?: boolean;
  remaining?: number;
  message?: string;
};

export function isWordingResponse(v: unknown): v is WordingResponse {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (o.mode === "live" || o.mode === "mock") && Array.isArray(o.suggestions);
}

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Second line of defence: never show a "suggestion" that says the same as the original.
export function dropUnchanged(res: WordingResponse): WordingResponse {
  const kept = res.suggestions.filter((s) => norm(s.suggested) !== norm(s.original));
  return { ...res, suggestions: kept, dropped: res.dropped + (res.suggestions.length - kept.length) };
}

export async function requestWordingSuggestions(input: {
  jobId: string;
  job: string;
  candidate: string;
  refresh?: boolean;
}): Promise<WordingResponse> {
  const { data, error } = await supabase.functions.invoke("improve-wording", {
    body: { job_id: input.jobId, job: input.job, candidate: input.candidate, refresh: input.refresh === true },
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
  if (!isWordingResponse(data)) throw new AiReviewError("The wording service sent an unexpected reply.", "unknown");
  return dropUnchanged(data);
}
