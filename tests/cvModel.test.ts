import { describe, expect, it } from "vitest";
import { buildCvModel } from "../src/lib/cvModel";
import { detectCvFileKind } from "../src/lib/cvImport";
import type { CandidateProfileBundle } from "../src/lib/cvGenerator";

const bundle = {
  profile: {
    id: "u", full_name: "Jane C", phone: "082", location: "JHB", linkedin_url: null,
    github_url: "https://github.com/j", portfolio_url: null, summary: "Grad.", target_role: "Dev", availability: null, available_from: null, work_arrangement: null, preferred_locations: null, work_authorisation: null,
    created_at: "", updated_at: "",
  },
  email: "j@x.com",
  education: [{ id: "1", profile_id: "u", institution: "RC", qualification: "Dip IT", field_of_study: null, start_date: "2022-01-01", end_date: "2024-12-01", is_current: false, notes: null }],
  work: [
    { id: "a", profile_id: "u", employer: "Old", job_title: "Intern", start_date: "2020-01-01", end_date: "2021-01-01", is_current: false, description: "x\n\n y " },
    { id: "b", profile_id: "u", employer: "New", job_title: "Dev", start_date: "2025-01-01", end_date: null, is_current: true, description: null },
  ],
  skills: [
    { id: "s1", profile_id: "u", name: "Excel", category: null, proficiency: null },
    { id: "s2", profile_id: "u", name: "React", category: null, proficiency: null },
  ],
  certifications: [],
  projects: [],
} as CandidateProfileBundle;

describe("buildCvModel", () => {
  const m = buildCvModel(bundle, { title: "t", companyName: "c", matchedSkills: ["react"], missingSkills: [] });
  it("puts matched skills first and keeps only real ones", () => {
    expect(m.skills).toEqual(["React", "Excel"]);
  });
  it("orders current job first and splits bullets", () => {
    expect(m.experience[0].employer).toBe("New");
    expect(m.experience[0].dates).toBe("2025 – Present");
    expect(m.experience[1].bullets).toEqual(["x", "y"]);
  });
  it("formats contact and education lines", () => {
    expect(m.contactLines[0]).toBe("j@x.com | 082 | JHB");
    expect(m.education[0]).toBe("Dip IT — RC — 2022 – 2024");
  });
});

describe("detectCvFileKind", () => {
  it("accepts pdf and docx, rejects others", () => {
    expect(detectCvFileKind("cv.PDF", "")).toBe("pdf");
    expect(detectCvFileKind("cv.docx", "")).toBe("docx");
    expect(detectCvFileKind("cv.doc", "application/msword")).toBeNull();
  });
});

import { markdownToCvModel, splitOutsideParens } from "../src/lib/cvModel";
import { generateTailoredCv } from "../src/lib/cvGenerator";

describe("markdownToCvModel", () => {
  const md = generateTailoredCv(bundle, { title: "Dev", companyName: "Acme", matchedSkills: ["react"], missingSkills: [] }).cv;
  const m = markdownToCvModel(md);
  it("reads the generator's own output back into a model", () => {
    expect(m.name).toBe("Jane C");
    expect(m.targetRole).toBe("Dev");
    expect(m.contactLines[0]).toContain("j@x.com");
    expect(m.summary).toBe("Grad.");
    expect(m.skills).toEqual(["React", "Excel"]);
    expect(m.experience[0].employer).toBe("New");
    expect(m.education[0]).toContain("Dip IT");
  });
  it("carries user edits into the model", () => {
    const edited = markdownToCvModel(md.replace("Grad.", "Final-year IT student."));
    expect(edited.summary).toBe("Final-year IT student.");
  });
});

describe("skills containing commas", () => {
  it("keeps 'Supabase (Postgres, Auth, RLS)' in one piece", () => {
    expect(splitOutsideParens("React, Supabase (Postgres, Auth, RLS), Git")).toEqual([
      "React",
      "Supabase (Postgres, Auth, RLS)",
      "Git",
    ]);
  });
  it("reads such skills back from CV text and removes exact duplicates", () => {
    const m = markdownToCvModel("# A\n## Skills\n**React**, Supabase (Postgres, Auth, RLS), HTML & CSS, html & css, Git");
    expect(m.skills).toEqual(["React", "Supabase (Postgres, Auth, RLS)", "HTML & CSS", "Git"]);
  });
  it("copes with unbalanced brackets", () => {
    expect(splitOutsideParens("a), b, c")).toEqual(["a)", "b", "c"]);
  });
});
