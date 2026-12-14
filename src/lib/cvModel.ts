// Format-neutral view of a tailored CV, built only from real profile data.
// The DOCX exporter renders this; keeping it pure makes it easy to test.

import type { CandidateProfileBundle, JobContext } from "./cvGenerator";
import { parseCvMarkdown } from "./cvPreview";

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

// ---- Markdown -> CvModel -------------------------------------------------------------
// Lets edits made to the CV text flow into the Word export. Understands the layout the
// generator writes (# name, role and contact lines, ## sections, ### entries). Text the
// user adds outside that layout is kept where it sits whenever it can be.


const plain = (parts: Array<{ text: string }>) => parts.map((p) => p.text).join("").trim();

// Splits "React, Supabase (Postgres, Auth, RLS), Git" at the commas that are NOT inside
// brackets, so a skill like "Supabase (Postgres, Auth, RLS)" stays in one piece.
export function splitOutsideParens(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    if (ch === "," && depth === 0) {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out.map((x) => x.trim()).filter(Boolean);
}

export function markdownToCvModel(md: string): CvModel {
  const blocks = parseCvMarkdown(md);
  const model: CvModel = {
    name: "Your Name", contactLines: [], targetRole: null, summary: null,
    education: [], certifications: [], skills: [], experience: [], projects: [],
  };
  let section = "header";
  let entry: { head: string; lines: string[] } | null = null;
  const entries: Array<{ section: string; head: string; lines: string[] }> = [];
  const summaryLines: string[] = [];

  const flush = () => {
    if (entry) entries.push({ section, ...entry });
    entry = null;
  };

  for (const b of blocks) {
    const text = plain(b.parts);
    if (b.kind === "h1") {
      model.name = text || model.name;
    } else if (b.kind === "h2") {
      flush();
      section = text.toLowerCase();
    } else if (b.kind === "h3") {
      flush();
      entry = { head: text, lines: [] };
    } else if (section === "header") {
      if (!model.targetRole && !/[@|]|https?:/i.test(text)) model.targetRole = text;
      else model.contactLines.push(text);
    } else if (section.startsWith("summary")) {
      summaryLines.push(text);
    } else if (section.startsWith("skill")) {
      for (const skill of splitOutsideParens(text)) {
        if (!model.skills.some((k) => k.toLowerCase() === skill.toLowerCase())) model.skills.push(skill);
      }
    } else if (section.startsWith("certification") && b.kind === "li") {
      model.certifications.push(text);
    } else if (entry) {
      (entry as { lines: string[] }).lines.push(text);
    } else if (section.startsWith("certification")) {
      model.certifications.push(text);
    }
  }
  flush();

  model.summary = summaryLines.join(" ").trim() || null;

  const HEAD = /^(.*?)\s+—\s+(.*?)\s*\(([^)]*)\)\s*$/;
  for (const e of entries) {
    const m = e.head.match(HEAD);
    if (e.section.startsWith("experience")) {
      model.experience.push({
        title: m ? m[1] : e.head,
        employer: m ? m[2] : "",
        dates: m ? m[3] : "",
        bullets: e.lines,
      });
    } else if (e.section.startsWith("education")) {
      model.education.push(m ? `${m[1]} — ${m[2]} — ${m[3]}` : e.head);
    } else if (e.section.startsWith("project")) {
      const links = e.lines.filter((l) => /^(repo|live):/i.test(l)).join(" | ");
      model.projects.push({
        name: e.head,
        description: e.lines.filter((l) => !/^(repo|live):/i.test(l)).join(" ") || null,
        links: links || null,
      });
    }
  }
  return model;
}
