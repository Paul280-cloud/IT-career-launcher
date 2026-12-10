import { describe, expect, it } from "vitest";
import { computeFitScore } from "../src/lib/fitScore";

describe("computeFitScore", () => {
  it("scores 100 when every mentioned skill is in the candidate's profile", () => {
    const result = computeFitScore(
      "Skills: React, TypeScript, Tailwind CSS, Git",
      "We need a developer skilled in React and TypeScript, with experience in Tailwind CSS and Git."
    );
    expect(result.score).toBe(100);
    expect(result.missingSkills).toHaveLength(0);
    expect(result.matchedSkills).toEqual(
      expect.arrayContaining(["react", "typescript", "tailwind css", "git"])
    );
  });

  it("scores 0 when none of the mentioned skills are in the candidate's profile", () => {
    const result = computeFitScore(
      "Skills: Microsoft Excel, customer support",
      "Looking for a Python and Django developer with AWS experience."
    );
    expect(result.score).toBe(0);
    expect(result.matchedSkills).toHaveLength(0);
    expect(result.missingSkills).toEqual(expect.arrayContaining(["python", "django", "aws"]));
  });

  it("scores partial overlap proportionally", () => {
    const result = computeFitScore(
      "Skills: React, Git",
      "Looking for someone with React, Node.js, and PostgreSQL experience."
    );
    expect(result.score).toBe(Math.round((1 / 3) * 100));
    expect(result.matchedSkills).toEqual(["react"]);
  });

  it("does not confuse java with javascript", () => {
    const result = computeFitScore("Skills: Java", "We need a JavaScript developer.");
    expect(result.matchedSkills).toHaveLength(0);
    expect(result.missingSkills).toEqual(["javascript"]);
  });

  it("falls back to a neutral score when no known skills are found in the job text", () => {
    const result = computeFitScore("Skills: React", "A great opportunity for a motivated person.");
    expect(result.score).toBe(50);
    expect(result.notes.some((n) => n.toLowerCase().includes("rough midpoint"))).toBe(true);
  });
});
