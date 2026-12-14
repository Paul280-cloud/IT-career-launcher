import { describe, expect, it } from "vitest";
import { compareCvs } from "../src/lib/cvCompare";

describe("compareCvs", () => {
  const original = "Built apps with React and SQL.\nTechnical support at a shop.";
  const tailored = "Skills: React, TypeScript, Docker\nSupport technician";
  const r = compareCvs(original, tailored, ["React", "SQL", "Docker", "Kubernetes", "react", " "]);

  it("splits keywords into gained, lost and missing in both", () => {
    expect(r.added).toEqual(["Docker"]);
    expect(r.lost).toEqual(["SQL"]);
    expect(r.missingInBoth).toEqual(["Kubernetes"]);
  });
  it("dedupes keywords ignoring blanks and counts coverage", () => {
    expect(r.keywords).toHaveLength(4);
    expect(r.originalCount).toBe(2);
    expect(r.tailoredCount).toBe(2);
  });
  it("counts words", () => {
    expect(r.originalWords).toBe(11);
    expect(r.tailoredWords).toBe(6);
  });
  it("handles empty text", () => {
    const e = compareCvs("", "", ["React"]);
    expect(e.originalWords).toBe(0);
    expect(e.missingInBoth).toEqual(["React"]);
  });
});
