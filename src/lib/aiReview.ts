import { supabase } from "./supabase";
import type { AiErrorCode, Review, ReviewResponse } from "../../supabase/functions/_shared/review";

export type { AiErrorCode, FitStatus, Keyword, Requirement, Review, ReviewResponse } from "../../supabase/functions/_shared/review";

// An error with a message that is safe and clear to show the user.
export class AiReviewError extends Error {
  code: AiErrorCode | "network" | "unknown";
  constructor(message: string, code: AiErrorCode | "network" | "unknown") {
    super(message);
    this.code = code;
  }
}

export function friendlyAiError(code: string | undefined, serverMessage?: string): string {
  switch (code) {
    case "rate_limited":
      return serverMessage || "You've used today's AI reviews. Try again tomorrow.";
    case "ai_unavailable":
      return "The AI service is busy or unavailable right now. Please try again in a moment.";
    case "bad_output":
      return "The AI gave an answer we couldn't use. Please try again.";
    case "storage_unavailable":
      return "AI reviews aren't fully set up yet (the database update may be missing).";
    case "invalid_input":
      return serverMessage || "This job or your profile doesn't have enough text to review yet.";
    default:
      return "Couldn't reach the AI review service. Check your connection and try again.";
  }
}

const isArr = (v: unknown) => Array.isArray(v);

// Checks stored or received data has the shape the UI relies on.
export function isReview(v: unknown): v is Review {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.summary === "string" &&
    isArr(r.essential) && isArr(r.preferred) && isArr(r.transferable) &&
    isArr(r.missingQualifications) && isArr(r.rejectionReasons) && isArr(r.improvements) &&
    !!r.entryLevel && typeof r.entryLevel === "object"
  );
}

// Reviews saved before the keyword and fit fields existed lack them; fill in safe defaults.
export function withDefaults(r: Review): Review {
  const unknown = { jobValue: null, status: "unknown" as const, note: "" };
  return {
    ...r,
    keywords: Array.isArray(r.keywords) ? r.keywords : [],
    fit: {
      location: r.fit?.location ?? unknown,
      workArrangement: r.fit?.workArrangement ?? unknown,
      seniority: r.fit?.seniority ?? unknown,
    },
    missingQualifications: r.missingQualifications.map((m) => ({ ...m, status: m.status ?? "missing" })),
  };
}

export function isReviewResponse(v: unknown): v is ReviewResponse {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  if (r.mode !== "mock" && r.mode !== "live") return false;
  if (r.review === null) return true;
  return isReview(r.review);
}

export async function requestRecruiterReview(input: {
  jobId: string;
  job: string;
  candidate: string;
  refresh?: boolean;
}): Promise<ReviewResponse> {
  const { data, error } = await supabase.functions.invoke("recruiter-review", {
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
  if (!isReviewResponse(data)) throw new AiReviewError("The AI review service sent an unexpected reply.", "unknown");
  return data.review ? { ...data, review: withDefaults(data.review) } : data;
}

// The newest saved review for each of the user's jobs, in one query (no AI calls).
export async function listStoredReviews(profileId: string): Promise<Map<string, Review>> {
  const { data, error } = await supabase
    .from("ai_reviews")
    .select("job_id, review, created_at")
    .eq("profile_id", profileId)
    .not("input_hash", "like", "rewrite:%")
    .not("input_hash", "like", "interview:%")
    .not("input_hash", "like", "plan:%")
    .order("created_at", { ascending: false });
  const out = new Map<string, Review>();
  if (error || !data) return out;
  for (const row of data as Array<{ job_id: string; review: unknown }>) {
    if (!out.has(row.job_id) && isReview(row.review)) out.set(row.job_id, withDefaults(row.review));
  }
  return out;
}

// The most recent saved review for a job, so it shows without another (paid) call.
export async function getStoredReview(jobId: string): Promise<{ review: Review; createdAt: string } | null> {
  const { data, error } = await supabase
    .from("ai_reviews")
    .select("review, created_at")
    .eq("job_id", jobId)
    .not("input_hash", "like", "rewrite:%")
    .not("input_hash", "like", "interview:%")
    .not("input_hash", "like", "plan:%")
    .order("created_at", { ascending: false })
    .limit(1);
  if (error || !data || data.length === 0) return null;
  const row = data[0] as { review: unknown; created_at: string };
  return isReview(row.review) ? { review: withDefaults(row.review), createdAt: row.created_at } : null;
}
