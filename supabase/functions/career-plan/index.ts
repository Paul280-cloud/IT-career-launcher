// POST { job_id, skills: [{ skill, jobCount }], refresh? } -> { mode, plan, cached?, remaining? } | { error, code }
// Arranges the user's top missing skills into a 4-week plan, using only the checked resource
// list. Shares the daily AI limit (rows in ai_reviews with an input_hash starting "plan:").
// job_id is any one of the user's saved jobs: the table needs one, the plan is not about it.
import { getProvider } from "../_shared/ai.ts";
import { corsHeadersFor, jsonResponse } from "../_shared/cors.ts";
import { LEARNING_RESOURCES, resourcesFor } from "../_shared/learningResources.ts";
import { buildPlanPrompt, MAX_PLAN_SKILLS, PLAN_PROMPT_VERSION, PLAN_RETRY_NOTE, PLAN_SYSTEM_PROMPT, validatePlan, type AllowedMap, type PlanResult } from "../_shared/plan.ts";
import { DEFAULT_DAILY_LIMIT, type AiErrorCode } from "../_shared/review.ts";
import { countSince, findCached, saveReview, sha256Hex, userIdFromAuthHeader, type Db } from "../_shared/store.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<AiErrorCode, number> = {
  invalid_input: 400, rate_limited: 429, ai_unavailable: 502, bad_output: 502, storage_unavailable: 503,
};

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  const fail = (code: AiErrorCode, error: string) => jsonResponse({ error, code }, STATUS[code], cors);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST.", code: "invalid_input" }, 405, cors);

  let body: { job_id?: unknown; skills?: unknown; refresh?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("invalid_input", "Invalid request.");
  }
  const jobId = typeof body.job_id === "string" ? body.job_id : "";
  if (!UUID.test(jobId)) return fail("invalid_input", "Missing job.");
  if (!Array.isArray(body.skills) || body.skills.length === 0) return fail("invalid_input", "Choose at least one skill.");

  const skills: Array<{ skill: string; jobCount: number }> = [];
  for (const s of body.skills.slice(0, MAX_PLAN_SKILLS)) {
    const o = s as { skill?: unknown; jobCount?: unknown };
    const skill = typeof o.skill === "string" ? o.skill.trim().toLowerCase().slice(0, 60) : "";
    if (!skill || skills.some((x) => x.skill === skill)) continue;
    skills.push({ skill, jobCount: typeof o.jobCount === "number" && o.jobCount > 0 ? Math.min(999, Math.round(o.jobCount)) : 1 });
  }
  if (skills.length === 0) return fail("invalid_input", "Choose at least one skill.");
  const refresh = body.refresh === true;

  const provider = getProvider();
  if (!provider) return jsonResponse({ mode: "mock", plan: null, message: "The AI plan isn't switched on yet." }, 200, cors);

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

  const allowed: AllowedMap = new Map(skills.map((s) => [s.skill, resourcesFor(s.skill).map((r) => r.id)]));
  const titles = new Map(LEARNING_RESOURCES.map((r) => [r.id, r.title]));
  const hash = "plan:" + (await sha256Hex(`${PLAN_PROMPT_VERSION}\n${skills.map((s) => `${s.skill}:${s.jobCount}`).sort().join("|")}`));

  if (!refresh) {
    const cached = await findCached(db, userId, jobId, hash);
    const c = cached?.review as PlanResult | undefined;
    if (c && Array.isArray(c.weeks)) {
      return jsonResponse({ mode: "live", plan: c, cached: true, remaining: Math.max(0, limit - used) }, 200, cors);
    }
  }
  if (used >= limit) return fail("rate_limited", `You've used your ${limit} AI requests for today. Try again tomorrow.`);

  const prompt = buildPlanPrompt(skills, allowed, titles);
  let result: PlanResult | null = null;
  let tokensIn: number | null = null;
  let tokensOut: number | null = null;
  let reachedAi = false;

  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try {
      const out = await provider.complete(PLAN_SYSTEM_PROMPT, attempt === 0 ? prompt : prompt + PLAN_RETRY_NOTE);
      reachedAi = true;
      tokensIn = (tokensIn ?? 0) + (out.tokensIn ?? 0);
      tokensOut = (tokensOut ?? 0) + (out.tokensOut ?? 0);
      result = out.truncated ? null : validatePlan(out.text, allowed);
      if (!result) console.error("AI plan reply rejected", { attempt, truncated: out.truncated, replyChars: out.text.length });
    } catch (err) {
      console.error("AI provider error:", err instanceof Error ? err.message : "unknown");
      if (attempt === 1 || !reachedAi) return fail("ai_unavailable", "The AI service is unavailable right now. Please try again in a moment.");
    }
  }
  if (!result) return fail("bad_output", "The AI reply couldn't be used. Please try again.");

  const saved = await saveReview(db, {
    profile_id: userId, job_id: jobId, input_hash: hash, model: provider.model, review: result, tokens_in: tokensIn, tokens_out: tokensOut,
  });
  if (!saved) console.error("Could not save AI plan.");

  return jsonResponse({ mode: "live", plan: result, cached: false, remaining: Math.max(0, limit - used - 1) }, 200, cors);
});
