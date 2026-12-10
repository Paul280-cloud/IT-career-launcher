// POST { job: string, candidate: string } -> ReviewResponse
// Requires a signed-in user (Supabase verifies the JWT before this runs).
// Runs in mock mode until AI_PROVIDER and the provider's key are set as secrets.
import { getProvider } from "../_shared/ai.ts";
import { corsHeaders, json } from "../_shared/cors.ts";
import {
  buildUserPrompt,
  MAX_CANDIDATE_CHARS,
  MAX_JOB_CHARS,
  SYSTEM_PROMPT,
  validateReview,
  type ReviewResponse,
} from "../_shared/review.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  let body: { job?: unknown; candidate?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const job = typeof body.job === "string" ? body.job : "";
  const candidate = typeof body.candidate === "string" ? body.candidate : "";
  if (job.trim().length < 30 || candidate.trim().length < 10) {
    return json({ error: "Need a job description and some profile content." }, 400);
  }
  if (job.length > MAX_JOB_CHARS * 2 || candidate.length > MAX_CANDIDATE_CHARS * 2) {
    return json({ error: "Input too large." }, 413);
  }

  const provider = getProvider();
  if (!provider) {
    const res: ReviewResponse = {
      mode: "mock",
      review: null,
      message: "AI review isn't switched on yet. The keyword fit score above still works.",
    };
    return json(res);
  }

  try {
    const raw = await provider.complete(SYSTEM_PROMPT, buildUserPrompt(job, candidate));
    const review = validateReview(raw, candidate.slice(0, MAX_CANDIDATE_CHARS));
    if (!review) return json({ error: "The AI reply couldn't be used. Please try again." }, 502);
    const res: ReviewResponse = { mode: "live", review };
    return json(res);
  } catch {
    return json({ error: "The AI service is unavailable right now. Please try again later." }, 502);
  }
});
