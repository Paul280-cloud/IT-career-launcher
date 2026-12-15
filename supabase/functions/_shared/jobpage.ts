// Reading a public job page safely and pulling out the job's text. Pure functions only (no
// Deno APIs) so they are unit tested; the network part lives in fetch-job-page/index.ts.
//
// Safety rules enforced here: http(s) only, standard ports only, no credentials in the URL,
// no IP addresses or internal host names, no login-gated sites, and no private/internal
// IP ranges. The page's text is treated as data only.

export type UrlCheck = { ok: true; url: URL } | { ok: false; code: "invalid_url" | "not_allowed"; message: string };

// Sites that require you to be signed in (or forbid automated reading). We never try to read them.
const LOGIN_GATED = ["linkedin.com", "facebook.com", "instagram.com", "x.com", "twitter.com"];

export function validateJobUrl(raw: string): UrlCheck {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, code: "invalid_url", message: "That doesn't look like a web address." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, code: "invalid_url", message: "Only http and https links can be read." };
  }
  if (url.username || url.password) {
    return { ok: false, code: "invalid_url", message: "Links containing a username or password aren't allowed." };
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    return { ok: false, code: "not_allowed", message: "That link uses an unusual port, so it can't be read." };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const isIpLiteral = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[");
  if (isIpLiteral) {
    return { ok: false, code: "not_allowed", message: "Links to numeric addresses can't be read. Use the job's normal web address." };
  }
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|lan|home|corp)$/.test(host)) {
    return { ok: false, code: "not_allowed", message: "That address isn't a public website." };
  }
  if (LOGIN_GATED.some((d) => host === d || host.endsWith("." + d))) {
    return {
      ok: false,
      code: "not_allowed",
      message: "That site needs you to be signed in, so it can't be read here. Open the job in your browser and paste the text instead.",
    };
  }
  return { ok: true, url };
}

function ipv4Parts(ip: string): number[] | null {
  const m = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const p = m.slice(1).map(Number);
  return p.every((n) => n >= 0 && n <= 255) ? p : null;
}

// True only for addresses on the public internet.
export function isPublicIp(ip: string): boolean {
  const v4 = ipv4Parts(ip);
  if (v4) {
    const [a, b, c] = v4;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
    if (a === 192 && b === 168) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    if (a === 198 && b === 51 && c === 100) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    if (a >= 224) return false;
    return true;
  }
  const s = ip.toLowerCase();
  if (!s.includes(":")) return false;
  const mapped = s.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped) return isPublicIp(mapped[1]);
  if (s === "::" || s === "::1" || s.startsWith("::")) return false;
  const first = parseInt(s.split(":")[0] || "0", 16);
  if (Number.isNaN(first)) return false;
  if (first >= 0xfc00 && first <= 0xfdff) return false; // unique local
  if (first >= 0xfe80 && first <= 0xfebf) return false; // link local
  if (first >= 0xff00) return false; // multicast
  if (s.startsWith("2001:db8")) return false; // documentation
  if (s.startsWith("64:ff9b")) return false; // NAT64
  return true;
}

const BLOCK_MARKERS = [
  "captcha",
  "verify you are human",
  "are you a robot",
  "enable javascript and cookies",
  "access denied",
  "checking your browser",
  "unusual traffic",
  "please sign in",
  "log in to continue",
  "sign in to continue",
];

export function looksBlocked(status: number, pageText: string): boolean {
  if (status === 401 || status === 403 || status === 429) return true;
  const t = pageText.toLowerCase();
  return t.length < 1500 && BLOCK_MARKERS.some((m) => t.includes(m));
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", bull: "•" };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}
function safeChar(code: number): string {
  try {
    return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
  } catch {
    return "";
  }
}

// HTML -> readable text with line breaks kept at block boundaries.
export function htmlToText(html: string): string {
  let h = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|head|nav|footer|iframe)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/?(br|p|div|section|article|h[1-6]|tr|ul|ol|table|dd|dt)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  h = decodeEntities(h);
  return h
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter((l, i, a) => l || (a[i - 1] ?? "") !== "")
    .join("\n")
    .trim();
}

export type JobPage = {
  title: string;
  company: string;
  location: string;
  closing: string;
  description: string;
  source: "json-ld" | "page";
};

const MAX_DESCRIPTION = 12000;

function asArray<T>(v: T | T[] | undefined | null): T[] {
  return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];
}

function findJobPosting(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findJobPosting(n);
      if (f) return f;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  const types = asArray(o["@type"] as string | string[] | undefined);
  if (types.includes("JobPosting")) return o;
  return findJobPosting(o["@graph"]);
}

const text = (v: unknown): string => (typeof v === "string" ? decodeEntities(v).trim() : "");

function locationOf(posting: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const loc of asArray(posting.jobLocation as unknown)) {
    const addr = (loc as { address?: Record<string, unknown> })?.address;
    if (!addr || typeof addr !== "object") continue;
    const bits = [text(addr.addressLocality), text(addr.addressRegion), text(addr.addressCountry)].filter(Boolean);
    if (bits.length) parts.push(bits.join(", "));
  }
  return [...new Set(parts)].join("; ");
}

export function extractJobPage(html: string): JobPage {
  // 1. Structured data many job sites publish for search engines.
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const posting = findJobPosting(JSON.parse(m[1].trim()));
      if (!posting) continue;
      const org = posting.hiringOrganization;
      const company = typeof org === "string" ? text(org) : text((org as { name?: unknown } | undefined)?.name);
      const description = htmlToText(text(posting.description)).slice(0, MAX_DESCRIPTION);
      const title = text(posting.title) || text(posting.name);
      if (title && description.length > 80) {
        return {
          title,
          company,
          location: locationOf(posting),
          closing: text(posting.validThrough),
          description,
          source: "json-ld",
        };
      }
    } catch {
      /* not valid JSON: try the next block */
    }
  }

  // 2. Fall back to the visible page text.
  const meta = (name: string) => {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${name}["']`, "i");
    const m = html.match(re);
    return decodeEntities((m?.[1] ?? m?.[2] ?? "").trim());
  };
  const titleTag = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim());
  const title = (meta("og:title") || titleTag).slice(0, 200);
  const company = meta("og:site_name").slice(0, 120);
  const bodyHtml = html.match(/<body[\s\S]*<\/body>/i)?.[0] ?? html;
  const main = bodyHtml.match(/<(main|article)\b[\s\S]*?<\/\1>/i)?.[0] ?? bodyHtml;
  return {
    title,
    company,
    location: "",
    closing: "",
    description: htmlToText(main).slice(0, MAX_DESCRIPTION),
    source: "page",
  };
}
