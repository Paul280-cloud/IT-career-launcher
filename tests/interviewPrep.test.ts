import { describe, expect, it } from "vitest";
import { buildInterviewPrep, findEvidence } from "../src/lib/interviewPrep";

describe("findEvidence", () => {
  it("returns only profile lines that mention the skill", () => {
    const items = ["Project Shop: built with React", "Intern at Acme: Excel reports"];
    expect(findEvidence("react", items)).toEqual(["Project Shop: built with React"]);
    expect(findEvidence("docker", items)).toEqual([]);
  });
});

describe("buildInterviewPrep", () => {
  const qs = buildInterviewPrep({
    jobTitle: "Junior Dev",
    companyName: "Acme",
    matchedSkills: ["react", "sql"],
    missingSkills: ["azure"],
    profileItems: ["Project Shop: built with React"],
  });
  it("covers opening, skill, honesty and closing questions", () => {
    const cats = qs.map((q) => q.category);
    expect(cats).toContain("Opening");
    expect(cats).toContain("Skill you have");
    expect(cats).toContain("Skill to be honest about");
    expect(cats).toContain("Closing");
  });
  it("attaches evidence only where the profile has it", () => {
    const react = qs.find((q) => q.question.includes("react"))!;
    const sql = qs.find((q) => q.question.includes("sql"))!;
    expect(react.evidence).toHaveLength(1);
    expect(sql.evidence).toHaveLength(0);
  });
  it("never suggests claiming a missing skill", () => {
    const azure = qs.find((q) => q.question.includes("azure"))!;
    expect(azure.tip).toMatch(/don't claim it/);
  });
});
