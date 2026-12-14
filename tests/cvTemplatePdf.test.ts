import { describe, expect, it } from "vitest";
import { buildAtsTemplatePdf } from "../src/lib/cvTemplatePdf";
import { markdownToCvModel } from "../src/lib/cvModel";

const MD = `# Jane Candidate
Junior Developer
j@x.com | 082 123 4567 | Johannesburg
https://github.com/j

## Summary
Final-year IT student.

## Skills
**React**, Git

## Experience
### Intern — Acme (2024 – 2025)
Built dashboards for the support team.

## Education
### Diploma in IT — Rosebank College (2022 – 2024)

## Projects
### SnapBooks
Invoicing app.
`;

function pdfText(md: string): string {
  const buf = buildAtsTemplatePdf(markdownToCvModel(md)).output("arraybuffer");
  return new TextDecoder("latin1").decode(buf);
}

describe("template PDF is built from the saved CV text", () => {
  it("contains the CV's own content", () => {
    const t = pdfText(MD);
    expect(t).toContain("Jane Candidate");
    expect(t).toContain("Final-year IT student.");
    expect(t).toContain("Built dashboards for the support team.");
    expect(t).toContain("SnapBooks");
  });
  it("reflects edits made to the CV text", () => {
    const t = pdfText(MD.replace("Final-year IT student.", "Graduate with a Diploma in IT Management."));
    expect(t).toContain("Graduate with a Diploma in IT Management.");
    expect(t).not.toContain("Final-year IT student.");
  });
  it("shows a skill you added and drops one you removed", () => {
    const t = pdfText(MD.replace("**React**, Git", "TypeScript, Git"));
    expect(t).toContain("TypeScript");
    expect(t).not.toContain("React");
  });
});
