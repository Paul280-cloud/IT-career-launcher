import { describe, expect, it } from "vitest";
import { extractApplicationDetails } from "../src/lib/jobDetails";

const POSTING = `IT Internship Programme
Candidates must attach a detailed CV, a certified copy of their ID and their academic record.
Please send your application to careers@sng.example.com quoting reference IT-2027.
Closing date: 30 January 2027.
A good CV tells a story.`;

describe("extractApplicationDetails", () => {
  const d = extractApplicationDetails(POSTING);
  it("finds required documents with the sentence they came from", () => {
    const names = d.documents.map((x) => x.name);
    expect(names).toEqual(expect.arrayContaining(["CV", "Certified copy of ID", "Academic record / transcript"]));
    expect(d.documents.find((x) => x.name === "CV")!.evidence).toMatch(/must attach/);
  });
  it("does not invent documents that are not mentioned", () => {
    const names = d.documents.map((x) => x.name);
    expect(names).not.toContain("Police clearance");
    expect(names).not.toContain("Portfolio / work samples");
    // "quoting reference IT-2027" is a reference number, not a request for references.
    expect(names).not.toContain("References / referees");
  });
  it("finds the closing date in several formats", () => {
    expect(d.closingDate).toBe("30 January 2027");
    expect(extractApplicationDetails("Applications close on 2027-02-01.").closingDate).toBe("2027-02-01");
    expect(extractApplicationDetails("Deadline: February 5, 2027").closingDate).toBe("February 5, 2027");
  });
  it("finds the apply email only when the sentence is about applying", () => {
    expect(d.applyEmail).toBe("careers@sng.example.com");
    expect(extractApplicationDetails("Questions? Contact info@x.example.com.").applyEmail).toBeNull();
  });
  it("returns empty results for text with nothing to find", () => {
    expect(extractApplicationDetails("We are a friendly team.")).toEqual({ documents: [], closingDate: null, applyEmail: null });
  });
});

import { looksLikeApplicationForm } from "../src/lib/jobDetails";

describe("looksLikeApplicationForm", () => {
  it("flags a page made of form labels", () => {
    expect(looksLikeApplicationForm("ADD NEW POSITION\nEducation\nADD NEW EDUCATION\nCover Letter\nSUBMIT APPLICATION")).toBe(true);
  });
  it("does not flag a real job description, even one that mentions applying", () => {
    const text = "About the role. You will support users. Responsibilities include troubleshooting. Requirements: a diploma. Skills in networking. Submit application by email.";
    expect(looksLikeApplicationForm(text)).toBe(false);
  });
});
