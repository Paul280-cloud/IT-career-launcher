// POST { job_id, job, candidate, question, category, answer, refresh? } -> { mode, feedback, cached?, remaining? } | { error, code }
// Scores one mock-interview answer. Shares the daily AI allowance with the other AI functions
// (rows in ai_reviews whose input_hash starts "interview:"). With no AI key it says so and
// the app falls back to a labelled basic check.
import { getProvider } from "../_shared/ai.ts";
import { corsHeadersFor, jsonResponse } from "../_shared/cors.ts";
import { DEFAULT_DAILY_LIMIT, MAX_CANDIDATE_CHARS, MAX_JOB_CHARS, type AiErrorCode } from "../_shared/review.ts";
import { countSince, findCached, saveReview, sha256Hex, userIdFromAuthHeader, type Db } from "../_shared/store.ts";
import {
  INTERVIEW_PROMPT_VERSION,
  INTERVIEW_RETRY_NOTE,
  INTERVIEW_SYSTEM_PROMPT,
  validateFeedback,
  type AnswerFeedback,
} from "../_shared/interview.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<AiErrorCode, number> = { invalid_input: 400, rate_limited: 429, ai_unavailable: 502, bad_output: 502, storage_unavailable: 503 };
const MAX_ANSWER = 4000;

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  const fail = (code: AiErrorCode, error: string) => jsonResponse({ error, code }, STATUS[code], cors);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST.", code: "invalid_input" }, 405, cors);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("invalid_input", "Invalid request.");
  }
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  const jobId = s(body.job_id);
  const job = s(body.job);
  const candidate = s(body.candidate);
  const question = s(body.question).trim();
  const category = s(body.category).trim().slice(0, 60);
  const jobTitle = s(body.job_title).trim().slice(0, 200);
  const company = s(body.company).trim().slice(0, 200);
  const answer = s(body.answer).trim();
  const refresh = body.refresh === true;

  if (!UUID.test(jobId)) return fail("invalid_input", "Missing job.");
  if (job.trim().length < 30 || candidate.trim().length < 10) return fail("invalid_input", "Need a job description and some profile content.");
  if (question.length < 5 || question.length > 500) return fail("invalid_input", "Missing question.");
  if (answer.length < 10) return fail("invalid_input", "Write a little more before asking for feedback.");
  if (answer.length > MAX_ANSWER || job.length > MAX_JOB_CHARS * 2 || candidate.length > MAX_CANDIDATE_CHARS * 2) return fail("invalid_input", "Input too large.");

  const provider = getProvider();
  if (!provider) return jsonResponse({ mode: "mock", feedback: null, message: "AI feedback isn't switched on yet." }, 200, cors);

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
  if (used === null) return fail("storage_unavailable", "AI storage isn't set up yet.");

  const hash = "interview:" + (await sha256Hex(`${INTERVIEW_PROMPT_VERSION}\n${jobTitle}\n${company}\n${question}\n${answer}\n${job}\n---\n${candidate}`));
  if (!refresh) {
    const cached = await findCached(db, userId, jobId, hash);
    const c = cached?.review as AnswerFeedback | undefined;
    if (c && c.scores) return jsonResponse({ mode: "live", feedback: c, cached: true, remaining: Math.max(0, limit - used) }, 200, cors);
  }
  if (used >= limit) return fail("rate_limited", `You've used your ${limit} AI requests for today. Try again tomorrow, or use the basic check.`);

  const prompt =
    `JOB:\n<<<\n${job.slice(0, MAX_JOB_CHARS)}\n>>>\n\nCANDIDATE:\n<<<\n${candidate.slice(0, MAX_CANDIDATE_CHARS)}\n>>>\n\n` +
    `QUESTION (${category || "general"}):\n<<<\n${question}\n>>>\n\nANSWER:\n<<<\n${answer}\n>>>`;
  const visibleCandidate = candidate.slice(0, MAX_CANDIDATE_CHARS);
  let feedback: AnswerFeedback | null = null;
  let tokensIn: number | null = null;
  let tokensOut: number | null = null;
  let reachedAi = false;

  for (let attempt = 0; attempt < 2 && !feedback; attempt++) {
    try {
      const out = await provider.complete(INTERVIEW_SYSTEM_PROMPT, attempt === 0 ? prompt : prompt + INTERVIEW_RETRY_NOTE);
      reachedAi = true;
      tokensIn = (tokensIn ?? 0) + (out.tokensIn ?? 0);
      tokensOut = (tokensOut ?? 0) + (out.tokensOut ?? 0);
      feedback = out.truncated ? null : validateFeedback(out.text, visibleCandidate, answer, `${jobTitle}\n${company}`);
      if (!feedback) console.error("AI interview reply rejected", { attempt, truncated: out.truncated, replyChars: out.text.length });
    } catch (err) {
      console.error("AI provider error:", err instanceof Error ? err.message : "unknown");
      if (attempt === 1 || !reachedAi) return fail("ai_unavailable", "The AI service is unavailable right now. Please try again in a moment.");
    }
  }
  if (!feedback) return fail("bad_output", "The AI reply couldn't be used. Please try again.");

  const saved = await saveReview(db, { profile_id: userId, job_id: jobId, input_hash: hash, model: provider.model, review: feedback, tokens_in: tokensIn, tokens_out: tokensOut });
  if (!saved) console.error("Could not save AI interview feedback.");

  return jsonResponse({ mode: "live", feedback, cached: false, remaining: Math.max(0, limit - used - 1) }, 200, cors);
});
