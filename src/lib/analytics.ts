// Conversion analytics from the applications the user has recorded. Real data only: nothing
// is estimated or filled in. The interview conversion rate is interview invitations divided by
// submitted applications, times 100. Small samples are flagged, and a range is shown, because a
// percentage from a handful of applications says very little.

export type AnalyticsApp = {
  status: "saved" | "applied" | "interviewing" | "offer" | "rejected" | "withdrawn";
  reached_interview: boolean;
  applied_at: string | null;
  cv_id: string | null;
  first_response_at?: string | null;
  response_outcome?: "interview" | "offer" | "rejected" | "no_reply" | null;
  category: string;
};

// Submitted means it was really sent: status beyond "saved", but a withdrawn application only
// counts if it has an applied date (otherwise it was withdrawn before sending).
export function isSubmitted(a: Pick<AnalyticsApp, "status" | "applied_at">): boolean {
  if (a.status === "saved") return false;
  if (a.status === "withdrawn") return !!a.applied_at;
  return true;
}

export function isInvited(a: Pick<AnalyticsApp, "status" | "reached_interview">): boolean {
  return a.reached_interview || a.status === "interviewing" || a.status === "offer";
}

export const MIN_SAMPLE = 10;

// 95% Wilson score interval, as whole percentages.
export function wilson(k: number, n: number): { low: number; high: number } | null {
  if (n === 0) return null;
  const z = 1.96;
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { low: Math.max(0, Math.round((centre - margin) * 100)), high: Math.min(100, Math.round((centre + margin) * 100)) };
}

export type Conversion = {
  submitted: number;
  invited: number;
  rate: number | null;
  range: { low: number; high: number } | null;
  enoughData: boolean;
};

export function conversion(apps: AnalyticsApp[]): Conversion {
  const sent = apps.filter(isSubmitted);
  const invited = sent.filter(isInvited).length;
  return {
    submitted: sent.length,
    invited,
    rate: sent.length === 0 ? null : Math.round((invited / sent.length) * 100),
    range: wilson(invited, sent.length),
    enoughData: sent.length >= MIN_SAMPLE,
  };
}

export type RateRow = { label: string; submitted: number; invited: number; rate: number | null };

function groupRates(apps: AnalyticsApp[], keyOf: (a: AnalyticsApp) => string | null): RateRow[] {
  const map = new Map<string, { submitted: number; invited: number }>();
  for (const a of apps.filter(isSubmitted)) {
    const key = keyOf(a);
    if (key === null) continue;
    const row = map.get(key) ?? { submitted: 0, invited: 0 };
    row.submitted += 1;
    if (isInvited(a)) row.invited += 1;
    map.set(key, row);
  }
  return [...map.entries()].map(([label, r]) => ({ label, ...r, rate: Math.round((r.invited / r.submitted) * 100) }));
}

// By the month the application was sent. Applications with no applied date can't be placed.
export function byMonth(apps: AnalyticsApp[]): RateRow[] {
  return groupRates(apps, (a) => (a.applied_at ? a.applied_at.slice(0, 7) : null)).sort((x, y) => x.label.localeCompare(y.label));
}

export function byCategory(apps: AnalyticsApp[]): RateRow[] {
  return groupRates(apps, (a) => a.category).sort((x, y) => y.submitted - x.submitted || x.label.localeCompare(y.label));
}

export function byCv(apps: AnalyticsApp[], cvLabel: (id: string) => string): RateRow[] {
  return groupRates(apps, (a) => (a.cv_id ? cvLabel(a.cv_id) : "No CV recorded")).sort((x, y) => y.submitted - x.submitted || x.label.localeCompare(y.label));
}

export type ResponseStats = {
  submitted: number;
  responded: number;
  responseRate: number | null;
  noReply: number;
  medianDays: number | null;
  daysSample: number;
};

function daysBetween(from: string, to: string): number | null {
  const a = Date.parse(from);
  const b = Date.parse(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  const d = Math.round((b - a) / 86_400_000);
  return d >= 0 ? d : null;
}

export function responseStats(apps: AnalyticsApp[]): ResponseStats {
  const sent = apps.filter(isSubmitted);
  const responded = sent.filter(
    (a) => (a.response_outcome && a.response_outcome !== "no_reply") || a.status === "interviewing" || a.status === "offer" || a.status === "rejected"
  );
  const days = sent
    .map((a) => (a.applied_at && a.first_response_at ? daysBetween(a.applied_at, a.first_response_at) : null))
    .filter((d): d is number => d !== null)
    .sort((x, y) => x - y);
  const mid = Math.floor(days.length / 2);
  const medianDays = days.length === 0 ? null : days.length % 2 ? days[mid] : Math.round((days[mid - 1] + days[mid]) / 2);
  return {
    submitted: sent.length,
    responded: responded.length,
    responseRate: sent.length === 0 ? null : Math.round((responded.length / sent.length) * 100),
    noReply: sent.filter((a) => a.response_outcome === "no_reply").length,
    medianDays,
    daysSample: days.length,
  };
}
