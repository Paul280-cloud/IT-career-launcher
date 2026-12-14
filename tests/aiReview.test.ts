import { describe, expect, it } from "vitest";
import { evidenceIsReal, validateReview } from "../supabase/functions/_shared/review";
import { parseCount, userIdFromAuthHeader } from "../supabase/functions/_shared/store";
import { friendlyAiError, isReview, isReviewResponse } from "../src/lib/aiReview";

const CANDIDATE =
  "Built an invoicing app with React and TypeScript.\nDiploma in Information Technology Management\nLed the tech workstream for a 4-person team";

const base = {
  summary: "Decent junior fit.",
  entry_level: { accepts_entry_level: true, note: "Graduates welcome." },
  essential: [
    { requirement: "React", status: "demonstrated", evidence: "invoicing app with React", note: "" },
    { requirement: "Azure", status: "not_shown", evidence: null, note: "Nothing about cloud." },
  ],
  preferred: [{ requirement: "Docker", status: "not_shown", evidence: null, note: "" }],
  transferable: [{ skill: "Leadership", evidence: "Led the tech workstream for a 4-person team", why_it_matters: "Teamwork." }],
  missing_qualifications: [{ qualification: "CompTIA A+", suggestion: "Study for it." }],
  rejection_reasons: [
    { reason: "No cloud experience", severity: "low" },
    { reason: "No certificate", severity: "high" },
  ],
  improvements: [
    { action: "Learn Azure basics", why: "Common requirement.", priority: 3 },
    { action: "Add graduation year", why: "Employers verify.", priority: 1 },
  ],
  notes: "",
};

describe("evidenceIsReal", () => {
  it("accepts exact quotes and tolerates punctuation and case", () => {
    expect(evidenceIsReal("Invoicing app, with REACT", CANDIDATE)).toBe(true);
  });
  it("accepts quotes joined by an ellipsis when every part appears", () => {
    expect(evidenceIsReal("Built an invoicing app ... Diploma in Information Technology", CANDIDATE)).toBe(true);
  });
  it("rejects invented, empty and too-short quotes", () => {
    expect(evidenceIsReal("ran Kubernetes clusters", CANDIDATE)).toBe(false);
    expect(evidenceIsReal("", CANDIDATE)).toBe(false);
    expect(evidenceIsReal("IT", CANDIDATE)).toBe(false);
  });
});

describe("validateReview", () => {
  it("builds a structured review and sorts improvements and rejection reasons", () => {
    const r = validateReview(`Here you go: ${JSON.stringify(base)}`, CANDIDATE)!;
    expect(r.essential[0].status).toBe("demonstrated");
    expect(r.essential[1].evidence).toBeNull();
    expect(r.preferred).toHaveLength(1);
    expect(r.transferable).toHaveLength(1);
    expect(r.entryLevel.acceptsEntryLevel).toBe(true);
    expect(r.improvements.map((i) => i.priority)).toEqual([1, 3]);
    expect(r.rejectionReasons.map((x) => x.severity)).toEqual(["high", "low"]);
  });

  it("downgrades a 'demonstrated' requirement whose quote isn't in the profile", () => {
    const bad = { ...base, essential: [{ requirement: "Kubernetes", status: "demonstrated", evidence: "ran Kubernetes clusters", note: "" }] };
    const r = validateReview(JSON.stringify(bad), CANDIDATE)!;
    expect(r.essential[0].status).toBe("not_shown");
    expect(r.essential[0].evidence).toBeNull();
    expect(r.essential[0].note).toMatch(/couldn't find a matching quote/);
  });

  it("drops transferable skills with invented evidence", () => {
    const bad = { ...base, transferable: [{ skill: "Cloud", evidence: "managed AWS accounts", why_it_matters: "x" }] };
    expect(validateReview(JSON.stringify(bad), CANDIDATE)!.transferable).toEqual([]);
  });

  it("repairs unknown statuses, severities and priorities", () => {
    const odd = {
      ...base,
      essential: [{ requirement: "SQL", status: "maybe", evidence: "x", note: "" }],
      rejection_reasons: [{ reason: "Unclear", severity: "huge" }],
      improvements: [{ action: "Do it", why: "", priority: 9 }],
    };
    const r = validateReview(JSON.stringify(odd), CANDIDATE)!;
    expect(r.essential[0].status).toBe("not_shown");
    expect(r.rejectionReasons[0].severity).toBe("medium");
    expect(r.improvements[0].priority).toBe(2);
  });

  it("returns null for unusable replies", () => {
    expect(validateReview("no json here", CANDIDATE)).toBeNull();
    expect(validateReview("{bad json}", CANDIDATE)).toBeNull();
    expect(validateReview(JSON.stringify({ essential: [] }), CANDIDATE)).toBeNull();
  });

  it("treats a missing entry-level answer as unknown", () => {
    const r = validateReview(JSON.stringify({ ...base, entry_level: {} }), CANDIDATE)!;
    expect(r.entryLevel.acceptsEntryLevel).toBeNull();
  });
});

describe("store helpers", () => {
  it("parses PostgREST content-range counts", () => {
    expect(parseCount("0-0/5")).toBe(5);
    expect(parseCount("*/0")).toBe(0);
    expect(parseCount(null)).toBeNull();
    expect(parseCount("garbage")).toBeNull();
  });
  it("reads the user id from a JWT and rejects junk", () => {
    const payload = btoa(JSON.stringify({ sub: "user-123" })).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
    expect(userIdFromAuthHeader(`Bearer aaa.${payload}.sig`)).toBe("user-123");
    expect(userIdFromAuthHeader("Bearer not-a-jwt")).toBeNull();
    expect(userIdFromAuthHeader(null)).toBeNull();
  });
});

describe("client helpers", () => {
  it("gives a plain-language message for each error code", () => {
    expect(friendlyAiError("rate_limited", "Used up for today.")).toBe("Used up for today.");
    expect(friendlyAiError("ai_unavailable")).toMatch(/try again/i);
    expect(friendlyAiError("bad_output")).toMatch(/try again/i);
    expect(friendlyAiError("storage_unavailable")).toMatch(/database/i);
    expect(friendlyAiError(undefined)).toMatch(/connection/i);
  });
  it("recognises valid reviews and responses, rejects junk", () => {
    const review = validateReview(JSON.stringify(base), CANDIDATE)!;
    expect(isReview(review)).toBe(true);
    expect(isReview({ summary: "x" })).toBe(false);
    expect(isReviewResponse({ mode: "mock", review: null })).toBe(true);
    expect(isReviewResponse({ mode: "live", review })).toBe(true);
    expect(isReviewResponse({ mode: "live", review: { summary: "x" } })).toBe(false);
    expect(isReviewResponse(null)).toBe(false);
  });
});

describe("v3 fields: keywords, fit, qualification status", () => {
  const JOB = "We need React and TypeScript. Docker is a plus. Based in Johannesburg, hybrid.";
  const v3 = {
    ...base,
    keywords: [
      { term: "React", kind: "essential" },
      { term: "react", kind: "preferred" },
      { term: "Kubernetes", kind: "essential" },
      { term: "Docker", kind: "preferred" },
    ],
    fit: {
      location: { job_value: "Johannesburg", status: "fits", note: "Same city." },
      work_arrangement: { job_value: "hybrid", status: "weird", note: "" },
    },
    missing_qualifications: [{ qualification: "CompTIA A+", status: "in_progress", suggestion: "" }, { qualification: "BSc", suggestion: "" }],
  };

  it("keeps only keywords that appear in the job text, without duplicates", () => {
    const r = validateReview(JSON.stringify(v3), CANDIDATE, JOB)!;
    expect(r.keywords.map((k) => k.term)).toEqual(["React", "Docker"]);
    expect(r.keywords[1].kind).toBe("preferred");
  });

  it("parses fit, defaulting unknown or missing values to unknown", () => {
    const r = validateReview(JSON.stringify(v3), CANDIDATE, JOB)!;
    expect(r.fit.location.status).toBe("fits");
    expect(r.fit.workArrangement.status).toBe("unknown");
    expect(r.fit.seniority.status).toBe("unknown");
  });

  it("reads qualification status, defaulting to missing", () => {
    const r = validateReview(JSON.stringify(v3), CANDIDATE, JOB)!;
    expect(r.missingQualifications.map((m) => m.status)).toEqual(["in_progress", "missing"]);
  });
});
