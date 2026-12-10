// Replicates the user's "CV-Template-ATS" Word template layout exactly, built
// directly from the candidate's profile data (not the markdown generator) so the
// section structure, order, and styling match the template:
//
//   Full Name                                     (centered, bold, large)
//   Phone | Email | LinkedIn | GitHub | Site | City (centered, small)
//   ───────────────────────────────────────────── (double rule)
//            Target Role                           (centered, italic, teal)
//   Summary paragraph                               (left, plain)
//   EDUCATION & CERTIFICATIONS
//     Tertiary Qualifications
//       Qualification — Institution — Year
//     Certifications
//       Name — Issuer/Year
//   TOOLS & TECHNOLOGIES
//     • skill, skill, skill
//   PROFESSIONAL EXPERIENCE
//     Employer | Location                                      Start – End
//     Job Title
//     description line(s), one bullet per line the candidate entered
//   PROJECTS  (not in the original template, but added since the candidate's
//              real project history has nowhere else to go — flagged so it can
//              be removed if an exact 1:1 section match is wanted instead)
//     Project Name — description
//   References
//     Available on request.  (the template leaves this as a fill-in-the-blank
//              placeholder; we never fabricate reference names/contacts)
//
// Nothing here invents content — every line comes directly from the profile.

import { jsPDF } from "jspdf";
import type { CandidateProfileBundle, JobContext } from "./cvGenerator";

const MARGIN = 25; // mm, matching the template's standard Word margins
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const TEAL = { r: 0x30, g: 0x84, b: 0x9b };

function yearOf(date: string | null): string {
  return date ? date.slice(0, 4) : "?";
}

function dateRange(start: string | null, end: string | null, isCurrent: boolean): string {
  return `${yearOf(start)} – ${isCurrent ? "Present" : yearOf(end)}`;
}

export function buildAtsTemplatePdf(bundle: CandidateProfileBundle, job: JobContext | null): jsPDF {
  const { profile, email, education, work, skills, certifications, projects } = bundle;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = MARGIN;

  function ensureSpace(nextLineHeight: number) {
    if (y + nextLineHeight > PAGE_HEIGHT - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  }

  function wrapAndWrite(text: string, x: number, maxWidth: number, lineHeight: number, align: "left" | "center" = "left") {
    const wrapped = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of wrapped) {
      ensureSpace(lineHeight);
      if (align === "center") {
        doc.text(line, PAGE_WIDTH / 2, y, { align: "center" });
      } else {
        doc.text(line, x, y);
      }
      y += lineHeight;
    }
  }

  function horizontalRule(thickness = 0.4) {
    ensureSpace(3);
    doc.setLineWidth(thickness);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    y += 3;
  }

  function sectionHeader(title: string) {
    y += 3;
    ensureSpace(8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text(title, MARGIN, y);
    y += 2;
    horizontalRule();
    y += 2;
  }

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  wrapAndWrite(profile.full_name || "Your Name", MARGIN, CONTENT_WIDTH, 7, "center");

  const contactLine = [email, profile.phone, profile.location].filter(Boolean).join(" | ");
  const linkLine = [profile.linkedin_url, profile.github_url, profile.portfolio_url]
    .filter(Boolean)
    .join(" | ");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  if (contactLine) wrapAndWrite(contactLine, MARGIN, CONTENT_WIDTH, 4.5, "center");
  if (linkLine) wrapAndWrite(linkLine, MARGIN, CONTENT_WIDTH, 4.5, "center");

  y += 1;
  horizontalRule(0.9);
  horizontalRule(0.4);
  y += 2;

  if (profile.target_role) {
    doc.setFont("times", "italic");
    doc.setFontSize(14);
    doc.setTextColor(TEAL.r, TEAL.g, TEAL.b);
    wrapAndWrite(profile.target_role, MARGIN, CONTENT_WIDTH, 6, "center");
    doc.setTextColor(0, 0, 0);
    y += 2;
  }

  if (profile.summary) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    wrapAndWrite(profile.summary, MARGIN, CONTENT_WIDTH, 4.5);
    y += 2;
  }

  // Education & Certifications
  if (education.length > 0 || certifications.length > 0) {
    sectionHeader("EDUCATION & CERTIFICATIONS");

    if (education.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite("Tertiary Qualifications", MARGIN, CONTENT_WIDTH, 5);
      y += 1;
      for (const e of education) {
        doc.setFont("times", "italic");
        doc.setFontSize(10);
        const line = `${e.qualification || "Qualification"} — ${e.institution || "Institution"} — ${dateRange(e.start_date, e.end_date, e.is_current)}`;
        wrapAndWrite(line, MARGIN, CONTENT_WIDTH, 4.5);
      }
      y += 2;
    }

    if (certifications.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite("Certifications", MARGIN, CONTENT_WIDTH, 5);
      y += 1;
      for (const c of certifications) {
        doc.setFont("times", "italic");
        doc.setFontSize(10);
        const line = `${c.name} ${c.issuer ? `— ${c.issuer}` : ""}${c.issue_date ? ` — ${yearOf(c.issue_date)}` : ""}`;
        wrapAndWrite(line, MARGIN, CONTENT_WIDTH, 4.5);
      }
      y += 1;
    }
  }

  // Tools & Technologies
  if (skills.length > 0) {
    sectionHeader("TOOLS & TECHNOLOGIES");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    const matched = job?.matchedSkills ?? [];
    const sorted = [...skills].sort((a, b) => {
      const aMatch = matched.some((m) => a.name.toLowerCase().includes(m)) ? 0 : 1;
      const bMatch = matched.some((m) => b.name.toLowerCase().includes(m)) ? 0 : 1;
      return aMatch - bMatch;
    });
    for (const s of sorted) {
      wrapAndWrite(`•  ${s.name}`, MARGIN, CONTENT_WIDTH - 5, 4.8);
    }
    y += 2;
  }

  // Professional Experience
  if (work.length > 0) {
    sectionHeader("PROFESSIONAL EXPERIENCE");
    const sortedWork = [...work].sort((a, b) => {
      if (a.is_current !== b.is_current) return a.is_current ? -1 : 1;
      return (b.end_date ?? b.start_date ?? "").localeCompare(a.end_date ?? a.start_date ?? "");
    });

    for (const w of sortedWork) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.text(w.employer || "Employer", MARGIN, y);
      const dates = dateRange(w.start_date, w.end_date, w.is_current);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(dates, PAGE_WIDTH - MARGIN, y, { align: "right" });
      y += 5;

      doc.setFont("helvetica", "bolditalic");
      doc.setFontSize(10);
      wrapAndWrite(w.job_title || "Role", MARGIN, CONTENT_WIDTH, 4.8);

      if (w.description) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        const descLines = w.description.split("\n").map((l) => l.trim()).filter(Boolean);
        for (const line of descLines) {
          wrapAndWrite(`•  ${line}`, MARGIN, CONTENT_WIDTH - 5, 4.5);
        }
      }
      y += 2;
    }
  }

  // Projects — real content with no home in the original template's sections,
  // added as its own section in the same visual style. Tell the candidate this
  // was added so they can ask for it removed if they want a literal 1:1 match.
  if (projects.length > 0) {
    sectionHeader("PROJECTS");
    for (const p of projects) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite(p.name || "Project", MARGIN, CONTENT_WIDTH, 4.8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      if (p.description) wrapAndWrite(p.description, MARGIN, CONTENT_WIDTH, 4.5);
      const links = [p.repo_url, p.live_url].filter(Boolean).join(" | ");
      if (links) wrapAndWrite(links, MARGIN, CONTENT_WIDTH, 4.5);
      y += 1;
    }
  }

  // References — the template leaves this as a fill-in placeholder; we never
  // invent reference names or contact details.
  sectionHeader("References");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  wrapAndWrite("Available on request.", MARGIN, CONTENT_WIDTH, 4.5);

  return doc;
}

export function downloadAtsTemplatePdf(
  bundle: CandidateProfileBundle,
  job: JobContext | null,
  filename: string
): void {
  const doc = buildAtsTemplatePdf(bundle, job);
  doc.save(filename);
}
