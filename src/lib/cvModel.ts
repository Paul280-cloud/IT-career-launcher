// Format-neutral view of a tailored CV, built only from real profile data.
// The DOCX exporter renders this; keeping it pure makes it easy to test.

import type { CandidateProfileBundle, JobContext } from "./cvGenerator";

export type CvModel = {
  name: string;
  contactLines: string[];
  targetRole: string | null;
  summary: string | null;
  education: string[];
  certifications: string[];
  skills: string[];
  experience: Array<{ employer: string; dates: string; title: string; bullets: string[] }>;
  projects: Array<{ name: string; description: string | null; links: string | null }>;
};

const year = (d: string | null) => (d ? d.slice(0, 4) : "?");
const range = (s: string | null, e: string | null, cur: boolean) =>
  `${year(s)} – ${cur ? "Present" : year(e)}`;

export function buildCvModel(bundle: CandidateProfileBundle, job: JobContext | null): CvModel {
  const { profile, email, education, work, skills, certifications, projects } = bundle;
  const matched = (job?.matchedSkills ?? []).map((m) => m.toLowerCase());
  const rank = (name: string) => (matched.some((m) => name.toLowerCase().includes(m)) ? 0 : 1);

  const contact = [email, profile.phone, profile.location].filter(Boolean).join(" | ");
  const links = [profile.linkedin_url, profile.github_url, profile.portfolio_url]
    .filter(Boolean)
    .join(" | ");

  return {
    name: profile.full_name || "Your Name",
    contactLines: [contact, links].filter(Boolean),
    targetRole: profile.target_role || null,
    summary: profile.summary || null,
    education: education.map(
      (e) =>
        `${e.qualification || "Qualification"} — ${e.institution || "Institution"} — ${range(e.start_date, e.end_date, e.is_current)}`
    ),
    certifications: certifications.map(
      (c) => `${c.name}${c.issuer ? ` — ${c.issuer}` : ""}${c.issue_date ? ` — ${year(c.issue_date)}` : ""}`
    ),
    skills: [...skills].sort((a, b) => rank(a.name) - rank(b.name)).map((s) => s.name),
    experience: [...work]
      .sort((a, b) => {
        if (a.is_current !== b.is_current) return a.is_current ? -1 : 1;
        return (b.end_date ?? b.start_date ?? "").localeCompare(a.end_date ?? a.start_date ?? "");
      })
      .map((w) => ({
        employer: w.employer || "Employer",
        dates: range(w.start_date, w.end_date, w.is_current),
        title: w.job_title || "Role",
        bullets: (w.description ?? "").split("\n").map((l) => l.trim()).filter(Boolean),
      })),
    projects: projects.map((p) => ({
      name: p.name || "Project",
      description: p.description || null,
      links: [p.repo_url, p.live_url].filter(Boolean).join(" | ") || null,
    })),
  };
}
