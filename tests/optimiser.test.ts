import { describe, expect, it } from "vitest";
import { classifyRequirements, optimise, requiredQualification } from "../src/lib/optimiser";
import type { CandidateProfileBundle } from "../src/lib/cvGenerator";

const profile = {
  id: "u", full_name: "Jane", phone: "082", location: "JHB", linkedin_url: null, github_url: "https://github.com/j",
  portfolio_url: null, summary: "Grad developer.", target_role: "Junior Developer", availability: "immediately",
  available_from: null, work_arrangement: null, preferred_locations: null, work_authorisation: "sa_citizen",
  created_at: "", updated_at: "",
};
const bundle = (over: Partial<CandidateProfileBundle> = {}): CandidateProfileBundle => ({
  profile, email: "j@x.com",
  education: [{ id: "e", profile_id: "u", institution: "RC", qualification: "Diploma in IT", field_of_study: null, start_date: "2022-01-01", end_date: "2024-12-01", is_current: false, notes: null }],
  work: [], skills: ["React", "TypeScript", "Git", "SQL", "HTML"].map((n, i) => ({ id: `s${i}`, profile_id: "u", name: n, category: null, proficiency: null })),
  certifications: [],
  projects: [{ id: "p", profile_id: "u", name: "Shop", description: "Built a React shop used by 50 customers", repo_url: null, live_url: null }],
  ...over,
});
const JOB = "Junior developer. Requirements: React, TypeScript, Azure and a degree. Docker is an advantage. Attach certified copies.";
const run = (b = bundle(), cv: { jobId: string; content: string; coverLetter: string } | null = null) =>
  optimise({ bundle: b, job: { id: "j1", title: "Junior developer", companyName: "Acme", text: JOB }, cv });

describe("classifyRequirements", () => {
  it("treats 'advantage' wording as preferred and the rest as mandatory", () => {
    const r = classifyRequirements(JOB, ["azure", "docker"]);
    expect(r.mandatory).toEqual(["azure"]);
    expect(r.preferred).toEqual(["docker"]);
  });
});

describe("requiredQualification", () => {
  it("detects the stated level", () => {
    expect(requiredQualification("Must have a BSc degree")).toBe("degree");
    expect(requiredQualification("National Diploma in IT")).toBe("diploma");
    expect(requiredQualification("Self-taught welcome")).toBeNull();
  });
});

describe("optimise", () => {
  it("scores qualification below 100 when a diploma meets a degree requirement", () => {
    const q = run().scorecard.find((s) => s.name === "Qualification alignment")!;
    expect(q.score).toBe(50);
  });
  it("gives students partial credit instead of disqualifying them", () => {
    const b = bundle({ education: [{ id: "e", profile_id: "u", institution: "RC", qualification: "BSc IT", field_of_study: null, start_date: "2024-01-01", end_date: null, is_current: true, notes: null }] });
    expect(run(b).scorecard.find((s) => s.name === "Qualification alignment")!.score).toBe(70);
  });
  it("lists missing must-have skills as a rejection risk and top-priority action", () => {
    const r = run();
    expect(r.mandatoryMissing).toContain("azure");
    expect(r.rejectionRisks.some((x) => x.includes("azure"))).toBe(true);
    expect(r.actions[0].priority).toBe(1);
  });
  it("credits skills backed by a project and flags listed-only skills", () => {
    const r = run();
    expect(r.shortlistReasons.some((x) => x.includes("react"))).toBe(true);
    expect(r.rejectionRisks.some((x) => x.includes("typescript"))).toBe(true);
  });
  it("fails the CV check when no tailored CV exists", () => {
    const r = run();
    expect(r.finalReview[0].status).toBe("fail");
    expect(r.ats.checks).toHaveLength(0);
    expect(r.scorecard.find((s) => s.name === "ATS readiness")!.score).toBeNull();
  });
  it("runs ATS checks and a relevant cover letter passes the review", () => {
    const content = "# Jane\n## Summary\n" + "word ".repeat(200) + "\n## Skills\nReact, TypeScript\n## Projects\nShop\n## Education\nDiploma";
    const r = run(bundle(), { jobId: "j1", content, coverLetter: "Dear Acme team" });
    expect(r.ats.checks.length).toBeGreaterThan(0);
    expect(r.finalReview[0].status).toBe("ok");
    expect(r.finalReview.find((x) => x.label === "Cover letter is relevant")!.status).toBe("ok");
  });
  it("flags dates in the wrong order and document hints", () => {
    const b = bundle({ work: [{ id: "w", profile_id: "u", employer: "Old", job_title: "Intern", start_date: "2024-05-01", end_date: "2023-01-01", is_current: false, description: "x" }] });
    const r = run(b);
    expect(r.finalReview.find((x) => x.label === "No obvious inconsistencies")!.status).toBe("fail");
    expect(r.finalReview.find((x) => x.label === "Required documents")!.status).toBe("warn");
  });
  it("never claims a probability", () => {
    expect(JSON.stringify(run()).toLowerCase()).not.toContain("probability");
  });
});

describe("sparse postings", () => {
  it("does not claim 'no missing skills' when too few skills were detected", () => {
    const r = optimise({
      bundle: bundle(),
      job: { id: "j1", title: "Intern", companyName: "Acme", text: "IT internship for students. Apply now." },
      cv: null,
    });
    const t = r.scorecard.find((s) => s.name === "Technical skill alignment")!;
    expect(t.score).toBeNull();
    expect(t.explanation).toMatch(/too few/i);
  });
});
