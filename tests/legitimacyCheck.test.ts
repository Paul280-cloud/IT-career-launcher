import { describe, expect, it } from "vitest";
import { checkLegitimacy } from "../src/lib/legitimacyCheck";

describe("checkLegitimacy", () => {
  it("flags a posting that asks for an upfront fee as red", () => {
    const result = checkLegitimacy(
      "Great opportunity! A small registration fee of R500 is required before you start.",
      "Acme Corp",
      "https://acmecorp.com/careers/123"
    );
    expect(result.rating).toBe("red");
    expect(result.reasons.some((r) => r.toLowerCase().includes("fee"))).toBe(true);
  });

  it("flags WhatsApp-only contact as red", () => {
    const result = checkLegitimacy(
      "To apply, contact us on WhatsApp only at 082 123 4567.",
      "Acme Corp",
      "https://acmecorp.com"
    );
    expect(result.rating).toBe("red");
  });

  it("rates a posting with a free email domain and no website as amber", () => {
    const result = checkLegitimacy(
      "We are hiring a junior developer. Email your CV to hr.acme@gmail.com to apply.",
      "Acme Corp",
      ""
    );
    expect(result.rating).toBe("amber");
  });

  it("rates a clean, well-specified posting as green", () => {
    const result = checkLegitimacy(
      "Acme Corp is hiring a Junior Software Developer. Apply via our careers page. " +
        "Contact recruiting@acmecorp.com for questions. Full interview process, no fees.",
      "Acme Corp",
      "https://acmecorp.com/careers/123"
    );
    expect(result.rating).toBe("green");
  });

  it("flags a missing company name as at least amber", () => {
    const result = checkLegitimacy(
      "We are hiring a junior developer with a clear process. Visit https://example.com.",
      "",
      "https://example.com"
    );
    expect(result.rating).not.toBe("green");
  });
});

import { domainMatchesCompany, extractEmailDomains, hostOf } from "../src/lib/legitimacyCheck";

describe("employer checks", () => {
  it("matches a company name to its domain, ignoring suffixes", () => {
    expect(domainMatchesCompany("acmecorp.com", "Acme Corp (Pty) Ltd")).toBe(true);
    expect(domainMatchesCompany("quickhire.co.za", "Acme Corp")).toBe(false);
  });
  it("extracts email domains and hosts", () => {
    expect(extractEmailDomains("mail hr@Acme.com and x@gmail.com")).toEqual(["acme.com", "gmail.com"]);
    expect(hostOf("https://www.acme.com/jobs/1")).toBe("acme.com");
    expect(hostOf("not a url")).toBeNull();
  });
  it("flags a contact email domain that doesn't match the company as amber", () => {
    const r = checkLegitimacy(
      "Junior developer wanted. Send your CV to jobs@fastplacements.net for details. Full interview process.",
      "Acme Corp",
      "https://acmecorp.com/careers"
    );
    expect(r.rating).toBe("amber");
    expect(r.reasons.some((x) => x.includes("fastplacements.net"))).toBe(true);
  });
  it("flags shortened and chat-app source links", () => {
    expect(checkLegitimacy("Developer role at Acme Corp.", "Acme Corp", "https://bit.ly/abc").rating).toBe("amber");
    expect(checkLegitimacy("Developer role at Acme Corp.", "Acme Corp", "https://wa.me/27821234567").rating).toBe("amber");
  });
  it("flags advance-fee wording and gift cards as red", () => {
    expect(checkLegitimacy("You must pay for your own training before starting.", "Acme", "https://acme.com").rating).toBe("red");
    expect(checkLegitimacy("Buy gift cards for onboarding.", "Acme", "https://acme.com").rating).toBe("red");
  });
  it("notes matching domains as a good sign without overstating", () => {
    const r = checkLegitimacy("Acme Corp is hiring. Email recruiting@acmecorp.com. No fees.", "Acme Corp", "https://acmecorp.com/c");
    expect(r.rating).toBe("green");
    expect(r.reasons.some((x) => x.includes("matches the company name"))).toBe(true);
  });
});
