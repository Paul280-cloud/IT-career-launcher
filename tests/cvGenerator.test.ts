import { describe, expect, it } from "vitest";
import { generateTailoredCv, type CandidateProfileBundle } from "../src/lib/cvGenerator";
import type { Profile } from "../src/lib/profile";

function makeBundle(overrides: Partial<CandidateProfileBundle> = {}): CandidateProfileBundle {
  const profile: Profile = {
    id: "p1",
    full_name: "Jane Candidate",
    phone: "082 000 0000",
    location: "Johannesburg",
    linkedin_url: "https://linkedin.com/in/jane",
    github_url: "https://github.com/jane",
    portfolio_url: "https://jane.dev",
    summary: "A junior developer who ships real projects.",
    target_role: "Junior Software Developer",
    availability: null, available_from: null, work_arrangement: null, preferred_locations: null, work_authorisation: null,
    created_at: "",
    updated_at: "",
  };

  return {
    profile,
    email: "jane@example.com",
    education: [],
    work: [],
    skills: [],
    certifications: [],
    projects: [],
    ...overrides,
  };
}

describe("generateTailoredCv", () => {
  it("never invents a skill that isn't on the profile", () => {
    const bundle = makeBundle({
      skills: [{ id: "s1", profile_id: "p1", name: "React", category: null, proficiency: null }],
    });
    const { cv } = generateTailoredCv(bundle, {
      title: "Backend Developer",
      companyName: "Acme",
      matchedSkills: ["python", "django"],
      missingSkills: ["python", "django"],
    });
    expect(cv).not.toContain("Python");
    expect(cv).not.toContain("Django");
    expect(cv).toContain("React");
  });

  it("bolds a skill that matches the job", () => {
    const bundle = makeBundle({
      skills: [
        { id: "s1", profile_id: "p1", name: "React", category: null, proficiency: null },
        { id: "s2", profile_id: "p1", name: "Excel", category: null, proficiency: null },
      ],
    });
    const { cv } = generateTailoredCv(bundle, {
      title: "Frontend Developer",
      companyName: "Acme",
      matchedSkills: ["react"],
      missingSkills: [],
    });
    expect(cv).toContain("**React**");
    expect(cv).toContain("Excel");
    expect(cv).not.toContain("**Excel**");
  });

  it("puts the current job first in experience ordering", () => {
    const bundle = makeBundle({
      work: [
        {
          id: "w1",
          profile_id: "p1",
          employer: "Old Co",
          job_title: "Intern",
          start_date: "2020-01-01",
          end_date: "2021-01-01",
          is_current: false,
          description: "Did intern things.",
        },
        {
          id: "w2",
          profile_id: "p1",
          employer: "New Co",
          job_title: "Developer",
          start_date: "2022-01-01",
          end_date: null,
          is_current: true,
          description: "Builds the product.",
        },
      ],
    });
    const { cv } = generateTailoredCv(bundle, {
      title: "Developer",
      companyName: "Acme",
      matchedSkills: [],
      missingSkills: [],
    });
    expect(cv.indexOf("New Co")).toBeLessThan(cv.indexOf("Old Co"));
  });

  it("references real matched skills and real experience in the cover letter, never fabricated ones", () => {
    const bundle = makeBundle({
      skills: [{ id: "s1", profile_id: "p1", name: "React", category: null, proficiency: null }],
      work: [
        {
          id: "w1",
          profile_id: "p1",
          employer: "Acme",
          job_title: "Junior Developer",
          start_date: "2022-01-01",
          end_date: null,
          is_current: true,
          description: "I built the SiteLeads lead pipeline.",
        },
      ],
    });
    const { coverLetter } = generateTailoredCv(bundle, {
      title: "Frontend Developer",
      companyName: "Acme Corp",
      matchedSkills: ["react"],
      missingSkills: [],
    });
    expect(coverLetter).toContain("React");
    expect(coverLetter).toContain("SiteLeads lead pipeline");
    expect(coverLetter).toContain("Acme Corp");
  });
});
