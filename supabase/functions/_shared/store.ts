// Database helpers for the AI review function. Plain fetch calls to Supabase's REST
// API using the signed-in user's own token, so row-level security is always enforced
// and no service key is needed. No Deno-specific code, so the pure parts are tested.

export type Db = { url: string; apikey: string; token: string };

const headers = (db: Db, extra: Record<string, string> = {}) => ({
  apikey: db.apikey,
  Authorization: `Bearer ${db.token}`,
  "content-type": "application/json",
  ...extra,
});

// The platform has already verified the token's signature before the function runs.
// This only reads who it belongs to; row-level security re-checks it on every query.
export function userIdFromAuthHeader(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "");
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    return typeof payload.sub === "string" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}

// "0-0/5" or "*/0" -> 5 or 0
export function parseCount(contentRange: string | null): number | null {
  if (!contentRange) return null;
  const m = contentRange.match(/\/(\d+)$/);
  return m ? Number(m[1]) : null;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function countSince(db: Db, userId: string, sinceIso: string): Promise<number | null> {
  const url = `${db.url}/rest/v1/ai_reviews?select=id&profile_id=eq.${userId}&created_at=gte.${encodeURIComponent(sinceIso)}`;
  const res = await fetch(url, { method: "HEAD", headers: headers(db, { Prefer: "count=exact" }) });
  if (!res.ok) return null;
  return parseCount(res.headers.get("content-range"));
}

export async function findCached(
  db: Db, userId: string, jobId: string, hash: string
): Promise<{ review: unknown; createdAt: string } | null> {
  const url =
    `${db.url}/rest/v1/ai_reviews?select=review,created_at&profile_id=eq.${userId}` +
    `&job_id=eq.${jobId}&input_hash=eq.${hash}&order=created_at.desc&limit=1`;
  const res = await fetch(url, { headers: headers(db) });
  if (!res.ok) return null;
  const rows = await res.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  return row ? { review: row.review, createdAt: row.created_at } : null;
}

export async function saveReview(
  db: Db,
  row: { profile_id: string; job_id: string; input_hash: string; model: string; review: unknown; tokens_in: number | null; tokens_out: number | null }
): Promise<boolean> {
  const res = await fetch(`${db.url}/rest/v1/ai_reviews`, {
    method: "POST",
    headers: headers(db, { Prefer: "return=minimal" }),
    body: JSON.stringify(row),
  });
  return res.ok;
}
