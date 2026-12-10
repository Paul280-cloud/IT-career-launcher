import { describe, expect, it } from "vitest";
import { validateReview } from "../supabase/functions/_shared/review";
import { isReviewResponse } from "../src/lib/aiReview";

const CANDIDATE = "Built an invoicing app with React and TypeScript.\nDiploma in IT";

describe("validateReview", () => {
  it("keeps strengths whose evidence is quoted from the candidate", () => {
    const raw = JSON.stringify({
      summary: "Decent junior fit.",
      strengths: [{ point: "React", evidence: "invoicing app with React" }],
      gaps: [{ point: "Azure", suggestion: "Do the AZ-900 course" }],
      notes: "",
    });
    const r = validateReview(`Here you go: ${raw}`, CANDIDATE);
    expect(r?.strengths).toHaveLength(1);
    expect(r?.gaps).toHaveLength(1);
  });

  it("drops strengths with invented evidence", () => {
    const raw = JSON.stringify({
      summary: "x",
      strengths: [{ point: "Kubernetes", evidence: "ran Kubernetes clusters" }],
      gaps: [],
    });
    expect(validateReview(raw, CANDIDATE)?.strengths).toEqual([]);
  });

  it("returns null for unusable replies", () => {
    expect(validateReview("no json here", CANDIDATE)).toBeNull();
    expect(validateReview("{bad json}", CANDIDATE)).toBeNull();
    expect(validateReview(JSON.stringify({ strengths: [] }), CANDIDATE)).toBeNull();
  });
});

describe("isReviewResponse", () => {
  it("accepts mock and live shapes, rejects junk", () => {
    expect(isReviewResponse({ mode: "mock", review: null })).toBe(true);
    expect(isReviewResponse({ mode: "live", review: { summary: "s", strengths: [], gaps: [], notes: "" } })).toBe(true);
    expect(isReviewResponse({ mode: "other", review: null })).toBe(false);
    expect(isReviewResponse(null)).toBe(false);
  });
});
