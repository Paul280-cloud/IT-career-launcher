// POST { url } -> { title, company, location, closing, description, source, finalUrl } | { error, code }
// Reads ONE public job page that the signed-in user gave us, and returns its text.
// Safety: public http(s) pages only (no private/internal addresses, odd ports, credentials or
// login-gated sites), at most 3 redirects with every hop re-checked, 8 second timeout,
// 1.5 MB size cap, HTML only. It never signs in, solves CAPTCHAs or works around blocks:
// if a page can't be read it says so and the user pastes the text instead.
import { corsHeadersFor, jsonResponse } from "../_shared/cors.ts";
import { extractJobPage, isPublicIp, looksBlocked, htmlToText, validateJobUrl } from "../_shared/jobpage.ts";

type Code = "invalid_url" | "not_allowed" | "unreachable" | "blocked" | "unreadable";
const STATUS: Record<Code, number> = { invalid_url: 400, not_allowed: 400, unreachable: 502, blocked: 422, unreadable: 422 };
const PASTE = " Open the job in your browser and paste the text instead.";

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;
const UA = "ITCareerLauncher/1.0 (reads one job page you asked for; contact: app owner)";

async function resolvesToPublicOnly(host: string): Promise<boolean | null> {
  const ips: string[] = [];
  for (const type of ["A", "AAAA"] as const) {
    try {
      ips.push(...(await Deno.resolveDns(host, type)));
    } catch {
      /* no records of this type */
    }
  }
  if (ips.length === 0) return null;
  return ips.every(isPublicIp);
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
  }
  try {
    await reader.cancel();
  } catch {
    /* already closed */
  }
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    all.set(c, off);
    off += c.length;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(all);
}

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  const fail = (code: Code, error: string) => jsonResponse({ error, code }, STATUS[code], cors);

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST.", code: "invalid_url" }, 405, cors);

  let raw = "";
  try {
    const body = await req.json();
    raw = typeof body?.url === "string" ? body.url : "";
  } catch {
    return fail("invalid_url", "Invalid request.");
  }
  if (raw.length > 2000) return fail("invalid_url", "That link is too long.");

  let current = raw;
  let res: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const check = validateJobUrl(current);
    if (!check.ok) return fail(check.code, check.message);

    const publicOnly = await resolvesToPublicOnly(check.url.hostname);
    if (publicOnly === null) return fail("unreachable", "Couldn't find that website. Check the link.");
    if (!publicOnly) return fail("not_allowed", "That address isn't a public website.");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      res = await fetch(check.url, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
      });
    } catch {
      clearTimeout(timer);
      return fail("unreachable", "The website didn't answer in time, or couldn't be reached.");
    }
    clearTimeout(timer);

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      try {
        current = new URL(location, check.url).toString();
      } catch {
        return fail("unreachable", "The website sent a broken redirect.");
      }
      try {
        await res.body?.cancel();
      } catch {
        /* ignore */
      }
      res = null;
      continue;
    }
    break;
  }
  if (!res) return fail("unreachable", "The link redirects too many times.");

  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  if (res.ok && !type.includes("text/html") && !type.includes("application/xhtml")) {
    return fail("unreadable", "That link isn't a web page we can read (for example a PDF or file)." + PASTE);
  }
  const html = await readCapped(res);

  if (looksBlocked(res.status, htmlToText(html))) {
    return fail("blocked", "That site asks you to sign in or prove you're human, so it can't be read here." + PASTE);
  }
  if (!res.ok) return fail("unreachable", `The website answered with an error (${res.status}).`);

  const page = extractJobPage(html);
  if (page.description.length < 200) {
    return fail("unreadable", "The page loaded but has little readable text (it may load its content with scripts)." + PASTE);
  }
  return jsonResponse({ ...page, finalUrl: current }, 200, cors);
});
