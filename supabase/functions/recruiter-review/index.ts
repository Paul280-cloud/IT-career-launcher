// POST { job_id, job, candidate, refresh? } -> ReviewResponse | { error, code }
// Requires a signed-in user (Supabase verifies the JWT before this runs).
// Flow: validate input -> check daily limit -> return a saved review if the inputs are
// unchanged (free) -> otherwise ask the AI, validate the answer, save it, return it.
// With no AI key set it reports that AI isn't switched on and does nothing else.
import { getProvider } from "../_shared/ai.ts";
import { corsHeadersFor, jsonResponse } from "../_shared/cors.ts";
import {
  buildUserPrompt,
  DEFAULT_DAILY_LIMIT,
  MAX_CANDIDATE_CHARS,
  MAX_JOB_CHARS,
  PROMPT_VERSION,
  RETRY_NOTE,
  SYSTEM_PROMPT,
  validateReview,
  type AiErrorCode,
  type Review,
  type ReviewResponse,
} from "../_shared/review.ts";
import { countSince, findCached, saveReview, sha256Hex, userIdFromAuthHeader, type Db } from "../_shared/store.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<AiErrorCode, number> = {
  invalid_input: 400,
  rate_limited: 429,
  ai_unavailable: 502,
  bad_output: 502,
  storage_unavailable: 503,
};

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  const fail = (code: AiErrorCode, error: string) => jsonResponse({ error, code }, STATUS[code], cors);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST.", code: "invalid_input" }, 405, cors);

  let body: { job_id?: unknown; job?: unknown; candidate?: unknown; refresh?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("invalid_input", "Invalid request.");
  }
  const jobId = typeof body.job_id === "string" ? body.job_id : "";
  const job = typeof body.job === "string" ? body.job : "";
  const candidate = typeof body.candidate === "string" ? body.candidate : "";
  const refresh = body.refresh === true;
  if (!UUID.test(jobId)) return fail("invalid_input", "Missing job.");
  if (job.trim().length < 30 || candidate.trim().length < 10) {
    return fail("invalid_input", "Need a job description and some profile content.");
  }
  if (job.length > MAX_JOB_CHARS * 2 || candidate.length > MAX_CANDIDATE_CHARS * 2) {
    return fail("invalid_input", "Input too large.");
  }

  const provider = getProvider();
  if (!provider) {
    const res: ReviewResponse = {
      mode: "mock",
      review: null,
      message: "AI review isn't switched on yet. The keyword fit score above still works.",
    };
    return jsonResponse(res, 200, cors);
  }

  const authHeader = req.headers.get("authorization");
  const userId = userIdFromAuthHeader(authHeader);
  const token = (authHeader ?? "").replace(/^Bearer\s+/i, "");
  const apikey = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  if (!userId || !token || !apikey || !url) return fail("storage_unavailable", "The server isn't set up correctly.");
  const db: Db = { url, apikey, token };

  const limit = Number(Deno.env.get("AI_DAILY_LIMIT")) || DEFAULT_DAILY_LIMIT;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const used = await countSince(db, userId, since);
  if (used === null) {
    return fail("storage_unavailable", "AI review storage isn't set up yet. Run the latest database migration.");
  }

  const hash = await sha256Hex(`${PROMPT_VERSION}\n${job}\n---\n${candidate}`);

  if (!refresh) {
    const cached = await findCached(db, userId, jobId, hash);
    if (cached) {
      const res: ReviewResponse = {
        mode: "live",
        review: cached.review as ReviewResponse["review"],
        cached: true,
        createdAt: cached.createdAt,
        remaining: Math.max(0, limit - used),
      };
      return jsonResponse(res, 200, cors);
    }
  }

  if (used >= limit) {
    return fail("rate_limited", `You've used your ${limit} AI reviews for today. Try again tomorrow.`);
  }

  const prompt = buildUserPrompt(job, candidate);
  const visibleCandidate = candidate.slice(0, MAX_CANDIDATE_CHARS);
  let review: Review | null = null;
  let tokensIn: number | null = null;
  let tokensOut: number | null = null;
  let reachedAi = false;

  // One automatic retry if the reply can't be used (cut off, or not valid JSON).
  for (let attempt = 0; attempt < 2 && !review; attempt++) {
    try {
      const out = await provider.complete(SYSTEM_PROMPT, attempt === 0 ? prompt : prompt + RETRY_NOTE);
      reachedAi = true;
      tokensIn = (tokensIn ?? 0) + (out.tokensIn ?? 0);
      tokensOut = (tokensOut ?? 0) + (out.tokensOut ?? 0);
      review = out.truncated ? null : validateReview(out.text, visibleCandidate, job.slice(0, MAX_JOB_CHARS));
      if (!review) {
        // Diagnostic only: no profile or job text is logged.
        console.error("AI reply rejected", {
          attempt,
          truncated: out.truncated,
          replyChars: out.text.length,
          tokensOut: out.tokensOut,
          startsWithBrace: out.text.trimStart().startsWith("{"),
        });
      }
    } catch (err) {
      console.error("AI provider error:", err instanceof Error ? err.message : "unknown");
      if (attempt === 1 || !reachedAi) {
        return fail("ai_unavailable", "The AI service is unavailable right now. Please try again in a moment.");
      }
    }
  }
  if (!review) return fail("bad_output", "The AI reply couldn't be used. Please try again.");

  const saved = await saveReview(db, {
    profile_id: userId,
    job_id: jobId,
    input_hash: hash,
    model: provider.model,
    review,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
  });
  if (!saved) console.error("Could not save AI review (check the ai_reviews migration and policies).");

  const res: ReviewResponse = {
    mode: "live",
    review,
    cached: false,
    createdAt: new Date().toISOString(),
    remaining: Math.max(0, limit - used - 1),
  };
  return jsonResponse(res, 200, cors);
});
