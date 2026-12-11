import { describe, expect, it } from "vitest";
import { AVAILABILITY_OPTIONS, optionLabel, WORK_AUTHORISATION_OPTIONS } from "../src/lib/profile";

describe("optionLabel", () => {
  it("returns the readable label for a stored value", () => {
    expect(optionLabel(AVAILABILITY_OPTIONS, "immediately")).toBe("Available immediately");
    expect(optionLabel(WORK_AUTHORISATION_OPTIONS, "sa_citizen")).toBe("South African citizen");
  });
  it("returns null for unset or unknown values", () => {
    expect(optionLabel(AVAILABILITY_OPTIONS, null)).toBeNull();
    expect(optionLabel(AVAILABILITY_OPTIONS, "")).toBeNull();
    expect(optionLabel(AVAILABILITY_OPTIONS, "nope")).toBeNull();
  });
});
