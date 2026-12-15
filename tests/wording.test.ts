import { describe, expect, it } from "vitest";
import { introducedFacts, validateWording } from "../supabase/functions/_shared/wording";

const CANDIDATE =
  "Technical Support Technician at ND locksmith. Installed and maintained electronic security systems, providing on-site technical support and troubleshooting for business clients.\nBuilt a Supabase app with React and TypeScript for 4 users.";

describe("introducedFacts", () => {
  it("accepts rewording that only uses the candidate's own names and numbers", () => {
    expect(introducedFacts("Delivered on-site troubleshooting for business clients using React and Supabase for 4 users.", CANDIDATE)).toEqual([]);
  });
  it("flags tools and numbers that are not in the candidate's text", () => {
    const f = introducedFacts("Managed Active Directory and Azure for 200 users.", CANDIDATE);
    expect(f).toEqual(expect.arrayContaining(["Active", "Directory", "Azure", "200"]));
  });
  it("flags tech-shaped tokens such as Node.js and CI/CD", () => {
    expect(introducedFacts("Used Node.js and CI/CD pipelines.", CANDIDATE).length).toBeGreaterThan(0);
  });
});

describe("validateWording", () => {
  const good = {
    target: "experience",
    original: "providing on-site technical support and troubleshooting for business clients",
    suggested: "Delivered on-site technical troubleshooting and user support for business clients",
    why: "Uses the posting's wording.",
  };
  const run = (items: unknown[]) => validateWording(`Sure: ${JSON.stringify({ suggestions: items })}`, CANDIDATE)!;

  it("keeps a grounded suggestion", () => {
    const r = run([good]);
    expect(r.suggestions).toHaveLength(1);
    expect(r.dropped).toBe(0);
  });
  it("drops suggestions with an invented quote, new facts, no change or a bad target", () => {
    const r = run([
      { ...good, original: "managed a team of twelve engineers at Google" },
      { ...good, suggested: "Delivered Azure support for 50 clients" },
      { ...good, suggested: good.original },
      { ...good, target: "hobby" },
      good,
    ]);
    expect(r.suggestions).toHaveLength(1);
    expect(r.dropped).toBe(4);
  });
  it("drops a suggestion that only differs in punctuation, spacing or case", () => {
    const r = run([{ ...good, suggested: "  Providing on-site technical support and troubleshooting for business clients!  " }]);
    expect(r.suggestions).toHaveLength(0);
    expect(r.dropped).toBe(1);
  });
  it("returns null for unusable replies", () => {
    expect(validateWording("nothing here", CANDIDATE)).toBeNull();
    expect(validateWording("{bad", CANDIDATE)).toBeNull();
    expect(validateWording(JSON.stringify({ other: 1 }), CANDIDATE)).toBeNull();
  });
});

import { dropUnchanged, type WordingResponse } from "../src/lib/aiWording";

describe("dropUnchanged (client side)", () => {
  it("removes suggestions identical to the original and counts them as dropped", () => {
    const res: WordingResponse = {
      mode: "live",
      dropped: 1,
      suggestions: [
        { target: "experience", original: "Installed security systems.", suggested: "Installed security systems", why: "" },
        { target: "summary", original: "IT graduate.", suggested: "IT graduate seeking a role.", why: "" },
      ],
    };
    const out = dropUnchanged(res);
    expect(out.suggestions).toHaveLength(1);
    expect(out.suggestions[0].target).toBe("summary");
    expect(out.dropped).toBe(2);
  });
});
