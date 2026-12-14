import { describe, expect, it } from "vitest";
import { planKeywords } from "../src/lib/keywordPlan";
import { buildAiCandidateText } from "../src/lib/profile";
import { generateTailoredCv, type CandidateProfileBundle } from "../src/lib/cvGenerator";

describe("planKeywords", () => {
  const out = planKeywords({
    keywords: [
      { term: "Docker", kind: "preferred" },
      { term: "React", kind: "essential" },
      { term: "TypeScript", kind: "essential" },
      { term: "Kubernetes", kind: "essential" },
    ],
    cvText: "Skills: React",
    skills: ["React", "TypeScript"],
    evidenceItems: ["Intern Acme built a Docker based deployment"],
  });
  const by = (t: string) => out.find((k) => k.term === t)!;

  it("classifies each keyword by where it really is", () => {
    expect(by("React").state).toBe("on_cv");
    expect(by("TypeScript").state).toBe("add_to_skills");
    expect(by("Docker").state).toBe("add_to_experience");
    expect(by("Docker").snippet).toMatch(/Docker/);
    expect(by("Kubernetes").state).toBe("not_on_profile");
    expect(by("Kubernetes").advice).toMatch(/if you have not, learn it/i);
  });

  it("finds related wording on the profile without claiming it is missing", () => {
    const r = planKeywords({
      keywords: [{ term: "technical troubleshooting", kind: "essential" }, { term: "Kubernetes orchestration", kind: "essential" }],
      cvText: "",
      skills: [],
      evidenceItems: ["Technician: diagnosed technical faults and performed on-site troubleshooting"],
    });
    expect(r.find((k) => k.term === "technical troubleshooting")!.state).toBe("related_on_profile");
    expect(r.find((k) => k.term === "Kubernetes orchestration")!.state).toBe("not_on_profile");
  });

  it("accepts a two-thirds word match for longer keywords", () => {
    const r = planKeywords({
      keywords: [{ term: "analytical and problem-solving skills", kind: "essential" }],
      cvText: "", skills: [],
      evidenceItems: ["Strong problem solving when diagnosing faults"],
    });
    expect(r[0].state).toBe("related_on_profile");
  });

  it("lists essential keywords before preferred ones", () => {
    expect(out[out.length - 1].kind).toBe("preferred");
  });
});

describe("buildAiCandidateText", () => {
  it("appends location and preferences, omitting 'prefer not to say' work authorisation", () => {
    const profile = { location: "Pretoria", work_authorisation: "prefer_not_to_say" } as never;
    const t = buildAiCandidateText(profile, "Skills: React");
    expect(t).toContain("Skills: React");
    expect(t).toContain("Location: Pretoria");
    expect(t).not.toMatch(/authorisation/i);
  });
  it("returns the corpus unchanged with no profile", () => {
    expect(buildAiCandidateText(null, "abc")).toBe("abc");
  });
});

describe("generateTailoredCv skills", () => {
  it("lists a skill once even if the profile has it twice", () => {
    const bundle = {
      profile: { full_name: "A B", professional_summary: "x" },
      email: "a@b.co",
      education: [], work: [], certifications: [], projects: [],
      skills: [{ name: "HTML & CSS" }, { name: "html & css" }, { name: "React" }],
    } as unknown as CandidateProfileBundle;
    const { cv } = generateTailoredCv(bundle, { title: "Dev", companyName: "Co", matchedSkills: [], missingSkills: [] });
    expect(cv.toLowerCase().split("html & css").length - 1).toBe(1);
  });
});
