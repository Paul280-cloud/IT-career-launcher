import { describe, expect, it } from "vitest";
import { draftAnswers } from "../src/lib/applicationAnswers";
import type { Profile } from "../src/lib/profile";

const base: Profile = {
  id: "u", full_name: "Jane", phone: null, location: null, linkedin_url: null, github_url: null,
  portfolio_url: null, summary: "IT grad.", target_role: "Junior Developer",
  availability: null, available_from: null, work_arrangement: null, preferred_locations: null,
  work_authorisation: null, created_at: "", updated_at: "",
};
const input = (p: Partial<Profile>) => ({
  profile: { ...base, ...p },
  jobTitle: "Dev", companyName: "Acme", matchedSkills: ["react"], projectNames: ["Shop"], latestRole: null,
});
const get = (id: string, p: Partial<Profile> = {}) => draftAnswers(input(p)).find((a) => a.id === id)!;

describe("draftAnswers", () => {
  it("leaves facts empty when the preference isn't set", () => {
    expect(get("availability").draft).toBe("");
    expect(get("authorisation").draft).toBe("");
    expect(get("location").draft).toBe("");
  });
  it("fills facts only from set preferences", () => {
    expect(get("availability", { availability: "from_date", available_from: "2027-02-01" }).draft).toContain("2027-02-01");
    expect(get("authorisation", { work_authorisation: "sa_citizen" }).draft).toBe("South African citizen.");
    expect(get("location", { work_arrangement: "hybrid", preferred_locations: "Joburg" }).draft).toContain("Hybrid");
  });
  it("never answers work authorisation when the user prefers not to say", () => {
    const a = get("authorisation", { work_authorisation: "prefer_not_to_say" });
    expect(a.draft).toBe("");
    expect(a.note).toMatch(/yourself/);
  });
  it("never drafts a salary", () => {
    const s = get("salary");
    expect(s.kind).toBe("yours_alone");
    expect(s.draft).toBe("");
  });
  it("builds starting points only from real profile data and flags them", () => {
    const s = get("strengths");
    expect(s.kind).toBe("starting_point");
    expect(s.draft).toContain("react");
    expect(s.draft).toContain("Shop");
    expect(s.draft).toContain("[");
  });
});
