import { describe, expect, it } from "vitest";
import { resolveInitialTheme } from "../src/lib/theme";

describe("resolveInitialTheme", () => {
  it("uses a saved choice over the system setting", () => {
    expect(resolveInitialTheme("light", true)).toBe("light");
    expect(resolveInitialTheme("dark", false)).toBe("dark");
  });
  it("falls back to the system setting, ignoring junk values", () => {
    expect(resolveInitialTheme(null, true)).toBe("dark");
    expect(resolveInitialTheme("purple", false)).toBe("light");
  });
});
