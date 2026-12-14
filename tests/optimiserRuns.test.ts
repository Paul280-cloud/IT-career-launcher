import { describe, expect, it } from "vitest";
import { compareSnapshots, snapshotOf, weaknessKey } from "../src/lib/optimiserRuns";
import type { OptimiserResult } from "../src/lib/optimiser";

const base: OptimiserResult = {
  scorecard: [{ name: "CV quality", score: 60, explanation: "" }, { name: "ATS readiness", score: null, explanation: "" }],
  ats: { score: 50, checks: [{ label: "Sensible length", pass: false, fix: "" }, { label: "Dates", pass: true, fix: "" }] },
  matchedSkills: [], mandatoryMissing: [], preferredMissing: [], shortlistReasons: [], actions: [], finalReview: [],
  rejectionRisks: ["Must-have skills not on your profile: Docker, AWS.", "No professional summary, so the first impression is weak."],
};

describe("optimiser runs", () => {
  it("keys a weakness by the text before the list", () => {
    expect(weaknessKey("Must-have skills not on your profile: Docker, AWS.")).toBe("Must-have skills not on your profile");
    expect(weaknessKey("No summary.")).toBe("No summary");
  });

  it("snapshots scores and weaknesses, including failed ATS checks", () => {
    const s = snapshotOf(base);
    expect(s.scores).toEqual({ "CV quality": 60, "ATS readiness": null });
    expect(s.weaknesses).toContain("ATS check failed (Sensible length)");
    expect(s.weaknesses).toHaveLength(3);
  });

  it("reports score changes and resolved, open and new weaknesses", () => {
    const before = snapshotOf(base);
    const after = snapshotOf({
      ...base,
      scorecard: [{ name: "CV quality", score: 80, explanation: "" }, { name: "ATS readiness", score: 90, explanation: "" }],
      ats: { score: 100, checks: [{ label: "Sensible length", pass: true, fix: "" }] },
      rejectionRisks: ["Must-have skills not on your profile: Docker.", "Some jobs have little or no description."],
    });
    const c = compareSnapshots(before, after);
    expect(c.scoreChanges.find((x) => x.name === "CV quality")).toEqual({ name: "CV quality", before: 60, after: 80, change: 20 });
    expect(c.scoreChanges.find((x) => x.name === "ATS readiness")!.change).toBeNull();
    expect(c.resolved).toContain("ATS check failed (Sensible length)");
    expect(c.resolved.some((w) => w.startsWith("No professional summary"))).toBe(true);
    expect(c.stillOpen).toEqual(["Must-have skills not on your profile"]);
    expect(c.newlyFound).toEqual(["Some jobs have little or no description"]);
  });
});

import { buildFirstImpression } from "../src/lib/firstImpression";
import type { CandidateProfileBundle } from "../src/lib/cvGenerator";

describe("buildFirstImpression", () => {
  const bundle = {
    profile: { target_role: "Junior Developer", summary: "", github_url: "https://github.com/x" },
    email: "a@b.co",
    education: [], certifications: [],
    work: [{ job_title: "Technician", employer: "Acme", description: "Built React dashboards", start_date: "2025-01-01" }],
    projects: [{ name: "SnapBooks", description: "React app" }],
    skills: [],
  } as unknown as CandidateProfileBundle;

  it("lists evidence-backed skills and open questions without inventing anything", () => {
    const r = buildFirstImpression({
      bundle,
      result: { ...base, mandatoryMissing: ["Docker"], ats: { score: 0, checks: [{ label: "x", pass: false, fix: "" }] } },
      matchedSkills: ["React", "Python"],
      review: null,
    });
    expect(r.headline).toContain("Junior Developer");
    expect(r.headline).toContain("Technician at Acme");
    expect(r.standsOut.join(" ")).toContain("React");
    expect(r.standsOut.join(" ")).not.toContain("Python");
    expect(r.raisesQuestions.join(" ")).toMatch(/No professional summary/);
    expect(r.raisesQuestions.join(" ")).toMatch(/Docker/);
    expect(r.raisesQuestions.join(" ")).toMatch(/fails 1 ATS check\b/);
  });
});
