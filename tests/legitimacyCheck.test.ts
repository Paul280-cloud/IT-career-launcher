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
