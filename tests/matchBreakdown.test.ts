import { describe, expect, it } from "vitest";
import { computeMatchBreakdown } from "../src/lib/matchBreakdown";
import { withDefaults, type Review } from "../src/lib/aiReview";

const unknown = { jobValue: null, status: "unknown" as const, note: "" };
const req = (status: "demonstrated" | "partial" | "not_shown") => ({ requirement: "x", status, evidence: null, note: "" });

function review(over: Partial<Review> = {}): Review {
  return {
    summary: "s",
    entryLevel: { acceptsEntryLevel: true, note: "" },
    essential: [req("demonstrated"), req("partial"), req("not_shown"), req("demonstrated")],
    preferred: [],
    transferable: [],
    missingQualifications: [],
    rejectionReasons: [],
    improvements: [],
    notes: "",
    keywords: [],
    fit: { location: unknown, workArrangement: unknown, seniority: unknown },
    ...over,
  };
}

describe("computeMatchBreakdown", () => {
  it("scores requirements with partial worth half and explains the counts", () => {
    const b = computeMatchBreakdown(review());
    const e = b.criteria.find((c) => c.key === "essential")!;
    expect(e.score).toBe(63); // (2 + 0.5) / 4
    expect(e.explanation).toMatch(/2 shown, 1 partly shown, 1 not shown/);
  });

  it("leaves out criteria with no information and re-weights the rest", () => {
    const b = computeMatchBreakdown(review());
    expect(b.usedWeight).toBe(55);
    expect(b.overall).toBe(63);
    expect(b.criteria.find((c) => c.key === "preferred")!.score).toBeNull();
  });

  it("includes logistics and qualifications when present", () => {
    const b = computeMatchBreakdown(
      review({
        essential: [req("demonstrated")],
        missingQualifications: [{ qualification: "A+", status: "in_progress", suggestion: "" }],
        fit: {
          location: { jobValue: "JHB", status: "fits", note: "" },
          workArrangement: { jobValue: "onsite", status: "mismatch", note: "" },
          seniority: unknown,
        },
      })
    );
    expect(b.usedWeight).toBe(55 + 20 + 5 + 5);
    // (55*100 + 20*70 + 5*100 + 5*0) / 85
    expect(b.overall).toBe(Math.round((5500 + 1400 + 500) / 85));
  });

  it("returns no overall when nothing can be scored", () => {
    expect(computeMatchBreakdown(review({ essential: [] })).overall).toBeNull();
  });

  it("withDefaults fills fields missing from older saved reviews", () => {
    const old = { ...review(), keywords: undefined, fit: undefined, missingQualifications: [{ qualification: "A", suggestion: "" }] } as unknown as Review;
    const r = withDefaults(old);
    expect(r.keywords).toEqual([]);
    expect(r.fit.location.status).toBe("unknown");
    expect(r.missingQualifications[0].status).toBe("missing");
  });
});

import { applyReviewToScorecard } from "../src/lib/optimiserReview";

describe("applyReviewToScorecard", () => {
  const card = [
    { name: "Overall job match", score: null, explanation: "old" },
    { name: "Technical skill alignment", score: null, explanation: "old" },
    { name: "CV quality", score: 80, explanation: "keep" },
  ];
  it("fills the two match scores from the AI review and leaves the rest alone", () => {
    const out = applyReviewToScorecard(card, review());
    expect(out[0].score).toBe(63);
    expect(out[1].score).toBe(63);
    expect(out[2]).toEqual(card[2]);
  });
  it("returns the scorecard unchanged without a review", () => {
    expect(applyReviewToScorecard(card, null)).toBe(card);
  });
});
