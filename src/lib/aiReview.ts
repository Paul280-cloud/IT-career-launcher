import { supabase } from "./supabase";
import type { ReviewResponse } from "../../supabase/functions/_shared/review";

export type { Review, ReviewResponse } from "../../supabase/functions/_shared/review";

// Checks a server reply has the shape the UI relies on.
export function isReviewResponse(v: unknown): v is ReviewResponse {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  if (r.mode !== "mock" && r.mode !== "live") return false;
  if (r.review === null) return true;
  const rev = r.review as Record<string, unknown> | undefined;
  return !!rev && typeof rev.summary === "string" && Array.isArray(rev.strengths) && Array.isArray(rev.gaps);
}

export async function requestRecruiterReview(job: string, candidate: string): Promise<ReviewResponse> {
  const { data, error } = await supabase.functions.invoke("recruiter-review", {
    body: { job, candidate },
  });
  if (error) {
    throw new Error(
      "Couldn't reach the AI review service. If this is your first time, the server function may not be deployed yet."
    );
  }
  if (!isReviewResponse(data)) throw new Error("The AI review service sent an unexpected reply.");
  return data;
}
