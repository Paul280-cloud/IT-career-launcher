import { describe, expect, it } from "vitest";
import { parseCvText, splitSkills } from "../src/lib/cvParse";

const SAMPLE = `Jane Candidate
jane@example.com | 082 123 4567 | Johannesburg
https://www.linkedin.com/in/jane-candidate/ | github.com/janec | https://jane.dev

PROFESSIONAL SUMMARY
IT graduate focused on web development.
Built two full-stack apps.

EDUCATION & CERTIFICATIONS
Diploma in IT - Rosebank College - 2024

TOOLS & TECHNOLOGIES
• Programming Languages: JavaScript, TypeScript, Python
• Frameworks: React, Node.js
• Git & GitHub

PROFESSIONAL EXPERIENCE
Junior Developer - Acme (2025 - Present)
Built dashboards.

PROJECTS
SnapBooks - invoicing app

References
Available on request.`;

describe("parseCvText", () => {
  const p = parseCvText(SAMPLE);

  it("finds the contact details", () => {
    expect(p.fullName).toBe("Jane Candidate");
    expect(p.email).toBe("jane@example.com");
    expect(p.phone).toBe("082 123 4567");
    expect(p.linkedin).toBe("https://www.linkedin.com/in/jane-candidate/");
    expect(p.github).toBe("https://github.com/janec");
    expect(p.website).toBe("https://jane.dev");
  });

  it("splits the text into sections by heading", () => {
    expect(p.summary).toBe("IT graduate focused on web development. Built two full-stack apps.");
    expect(p.sections.education).toEqual(["Diploma in IT - Rosebank College - 2024"]);
    expect(p.sections.experience).toHaveLength(2);
    expect(p.sections.projects).toEqual(["SnapBooks - invoicing app"]);
    expect(p.sections.references).toEqual(["Available on request."]);
  });

  it("pulls individual skills out of labelled bullet lines", () => {
    expect(p.skills).toEqual([
      "JavaScript", "TypeScript", "Python", "React", "Node.js", "Git & GitHub",
    ]);
  });

  it("does not treat a long first line as a name", () => {
    const q = parseCvText("Curriculum Vitae of a very long title that is not a name at all here\nSKILLS\nReact");
    expect(q.fullName).toBeNull();
  });

  it("returns empty results for text with no recognisable structure", () => {
    const q = parseCvText("just some words");
    expect(q.skills).toEqual([]);
    expect(q.email).toBeNull();
    expect(q.phone).toBeNull();
  });
});

describe("splitSkills", () => {
  it("drops duplicates, very long items and trailing full stops", () => {
    expect(splitSkills(["React, react, Vite.", "x".repeat(60)])).toEqual(["React", "Vite"]);
  });
});
