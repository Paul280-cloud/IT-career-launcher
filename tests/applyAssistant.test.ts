import { describe, expect, it } from "vitest";
import { approvalBlockers, buildDocumentChecklist, closingStatus, CONFIRMATIONS, contactFields, parseClosingDate } from "../src/lib/applyAssistant";
import type { Profile } from "../src/lib/profile";

const docs = [
  { name: "CV", evidence: "Attach a CV." },
  { name: "Certified copy of ID", evidence: "Attach a certified copy of your ID." },
  { name: "Academic record / transcript", evidence: "…" },
];

describe("buildDocumentChecklist", () => {
  it("always lists the CV, marks it ready only if a tailored CV exists, and lists posted documents", () => {
    const a = buildDocumentChecklist({ documents: docs, hasCv: false, hasCoverLetter: false, ticked: {} });
    expect(a.map((i) => i.id)).toEqual(["cv", "certified-copy-of-id", "academic-record-transcript"]);
    expect(a[0].ready).toBe(false);
    const b = buildDocumentChecklist({ documents: docs, hasCv: true, hasCoverLetter: true, ticked: { "certified-copy-of-id": true } });
    expect(b.find((i) => i.id === "cv")!.ready).toBe(true);
    expect(b.find((i) => i.id === "cover-letter")!.ready).toBe(true);
    expect(b.find((i) => i.id === "certified-copy-of-id")!.ready).toBe(true);
    expect(b.find((i) => i.id === "academic-record-transcript")!.ready).toBe(false);
  });
  it("only lists a cover letter when the posting mentions it or one exists", () => {
    expect(buildDocumentChecklist({ documents: [], hasCv: true, hasCoverLetter: false, ticked: {} }).map((i) => i.id)).toEqual(["cv"]);
    const m = buildDocumentChecklist({ documents: [{ name: "Cover letter", evidence: "x" }], hasCv: true, hasCoverLetter: false, ticked: {} });
    expect(m.find((i) => i.id === "cover-letter")!.ready).toBe(false);
  });
});

describe("closing dates", () => {
  it("parses ISO, day-month-year and month-day-year", () => {
    expect(parseClosingDate("2027-02-01")!.toISOString().slice(0, 10)).toBe("2027-02-01");
    expect(parseClosingDate("30 January 2027")!.toISOString().slice(0, 10)).toBe("2027-01-30");
    expect(parseClosingDate("31st Dec 2026")!.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(parseClosingDate("February 5, 2027")!.toISOString().slice(0, 10)).toBe("2027-02-05");
    expect(parseClosingDate("sometime soon")).toBeNull();
    expect(parseClosingDate(null)).toBeNull();
  });
  it("says whether the posting is open, closing today, closed or unclear", () => {
    const now = new Date("2026-12-15T10:00:00Z");
    expect(closingStatus("31 December 2026", now)).toMatchObject({ state: "open", daysLeft: 16 });
    expect(closingStatus("15 December 2026", now).state).toBe("today");
    expect(closingStatus("1 December 2026", now).state).toBe("closed");
    expect(closingStatus("soon", now).state).toBe("unclear");
    expect(closingStatus(null, now).state).toBe("none");
  });
});

describe("approvalBlockers", () => {
  const items = buildDocumentChecklist({ documents: docs, hasCv: true, hasCoverLetter: false, ticked: {} });
  const allConfirmed = Object.fromEntries(CONFIRMATIONS.map((c) => [c.id, true]));
  const open = closingStatus("31 December 2026", new Date("2026-12-15T00:00:00Z"));

  it("blocks until documents are ready and every statement is confirmed", () => {
    const b = approvalBlockers({ items, confirmed: {}, closing: open });
    expect(b.some((x) => x.includes("Certified copy of ID"))).toBe(true);
    expect(b.filter((x) => x.startsWith("Confirm:"))).toHaveLength(CONFIRMATIONS.length);
  });
  it("allows approval when everything is ready, confirmed and open", () => {
    const ready = buildDocumentChecklist({ documents: docs, hasCv: true, hasCoverLetter: false, ticked: { "certified-copy-of-id": true, "academic-record-transcript": true } });
    expect(approvalBlockers({ items: ready, confirmed: allConfirmed, closing: open })).toEqual([]);
  });
  it("warns when the closing date has passed", () => {
    const ready = buildDocumentChecklist({ documents: [], hasCv: true, hasCoverLetter: false, ticked: {} });
    const closed = closingStatus("1 December 2026", new Date("2026-12-15T00:00:00Z"));
    expect(approvalBlockers({ items: ready, confirmed: allConfirmed, closing: closed })[0]).toMatch(/closing date has passed/i);
  });
});

describe("contactFields", () => {
  const profile = { full_name: "A B", phone: "0791234567", location: "JHB", linkedin_url: null, github_url: "https://github.com/x", portfolio_url: "", availability: "from_date", available_from: "2027-02-01", work_authorisation: "prefer_not_to_say" } as unknown as Profile;
  it("lists only filled fields and leaves out work authorisation when not shared", () => {
    const f = contactFields(profile, "a@b.co");
    expect(f.map((x) => x.label)).toEqual(["Full name", "Email", "Phone", "Location", "GitHub", "Availability"]);
    expect(f.find((x) => x.label === "Availability")!.value).toContain("2027-02-01");
  });
});

import { hasUnfilledPlaceholder, tidyLineBreaks } from "../src/lib/applyAssistant";

describe("tidyLineBreaks", () => {
  it("joins mid-sentence breaks but keeps paragraphs", () => {
    expect(tidyLineBreaks("Specialising in React, TypeScript, Node.js and\nSupabase. Built two apps.\n\nSecond paragraph.")).toBe(
      "Specialising in React, TypeScript, Node.js and Supabase. Built two apps.\n\nSecond paragraph."
    );
  });
  it("handles Windows line endings and trailing spaces", () => {
    expect(tidyLineBreaks("a  \r\nb")).toBe("a b");
  });
});

describe("hasUnfilledPlaceholder", () => {
  it("detects bracketed to-do notes and ignores normal text", () => {
    expect(hasUnfilledPlaceholder("I like it. [Add a personal strength, with a real example.]")).toBe(true);
    expect(hasUnfilledPlaceholder("Skills: React, Node.js and SQL.")).toBe(false);
    expect(hasUnfilledPlaceholder("[x]")).toBe(false);
  });
});
