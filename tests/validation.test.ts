import { describe, expect, it } from "vitest";
import {
  isDuplicateName,
  validateDateOrder,
  validateRequired,
  validateUrl,
} from "../src/lib/validation";
import { errorMessage } from "../src/lib/errors";

describe("validateUrl", () => {
  it("accepts empty and valid https URLs", () => {
    expect(() => validateUrl("", "X")).not.toThrow();
    expect(() => validateUrl(null, "X")).not.toThrow();
    expect(() => validateUrl("https://github.com/Paul280-cloud", "X")).not.toThrow();
  });
  it("rejects text that is not a URL", () => {
    expect(() => validateUrl("github.com/me", "GitHub URL")).toThrow(/GitHub URL/);
  });
  it("rejects non-web schemes", () => {
    expect(() => validateUrl("javascript:alert(1)", "X")).toThrow();
    expect(() => validateUrl("ftp://example.com", "X")).toThrow();
  });
});

describe("validateDateOrder", () => {
  it("rejects an end date before the start date", () => {
    expect(() => validateDateOrder("2024-05-01", "2023-01-01", false)).toThrow(/end date/i);
  });
  it("allows ordered dates, open-ended and current entries", () => {
    expect(() => validateDateOrder("2023-01-01", "2024-01-01", false)).not.toThrow();
    expect(() => validateDateOrder("2023-01-01", null, false)).not.toThrow();
    expect(() => validateDateOrder("2024-05-01", "2023-01-01", true)).not.toThrow();
  });
});

describe("validateRequired", () => {
  it("rejects blank values", () => {
    expect(() => validateRequired("   ", "Employer")).toThrow(/Employer/);
    expect(() => validateRequired("Acme", "Employer")).not.toThrow();
  });
});

describe("isDuplicateName", () => {
  it("matches case-insensitively and ignores surrounding space", () => {
    expect(isDuplicateName(["HTML & CSS", "React"], " html & css ")).toBe(true);
    expect(isDuplicateName(["React"], "Vue")).toBe(false);
  });
});

describe("errorMessage", () => {
  it("explains network failures plainly", () => {
    expect(errorMessage(new TypeError("Failed to fetch"), "x")).toMatch(/internet connection/);
  });
  it("passes through other messages and uses the fallback otherwise", () => {
    expect(errorMessage({ message: "Nope" }, "x")).toBe("Nope");
    expect(errorMessage(undefined, "fallback")).toBe("fallback");
  });
});
