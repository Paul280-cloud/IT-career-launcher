import { supabase } from "./supabase";
import { AiReviewError, friendlyAiError, type AiErrorCode } from "./aiReview";
import type { PlanResult } from "../../supabase/functions/_shared/plan";

export type { PlanResult, PlanWeek, PlanTask } from "../../supabase/functions/_shared/plan";

export type PlanResponse = { mode: "live" | "mock"; plan: PlanResult | null; cached?: boolean; remaining?: number; message?: string };

export function isPlanResponse(v: unknown): v is PlanResponse {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return o.mode === "live" || o.mode === "mock";
}

export async function requestCareerPlan(input: {
  jobId: string;
  skills: Array<{ skill: string; jobCount: number }>;
  refresh?: boolean;
}): Promise<PlanResponse> {
  const { data, error } = await supabase.functions.invoke("career-plan", {
    body: { job_id: input.jobId, skills: input.skills, refresh: input.refresh === true },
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
  if (!isPlanResponse(data)) throw new AiReviewError("The plan service sent an unexpected reply.", "unknown");
  return data;
}
