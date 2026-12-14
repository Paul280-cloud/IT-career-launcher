// Replicates the user's "CV-Template-ATS" Word template layout. It is drawn from a
// CvModel built from the SAVED CV TEXT (see markdownToCvModel), so it always matches what
// the preview, the Word file and the other downloads show, including any edits.
//
//   Full Name                                     (centered, bold, large)
//   Contact lines                                  (centered, small)
//   ───────────────────────────────────────────── (double rule)
//            Target Role                           (centered, italic, teal)
//   Summary paragraph
//   EDUCATION & CERTIFICATIONS / TOOLS & TECHNOLOGIES / PROFESSIONAL EXPERIENCE /
//   PROJECTS / References ("Available on request." - reference details are never invented)

import { jsPDF } from "jspdf";
import type { CvModel } from "./cvModel";

const MARGIN = 25; // mm, matching the template's standard Word margins
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const TEAL = { r: 0x30, g: 0x84, b: 0x9b };

export function buildAtsTemplatePdf(model: CvModel): jsPDF {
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
  wrapAndWrite(model.name || "Your Name", MARGIN, CONTENT_WIDTH, 7, "center");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (const line of model.contactLines) wrapAndWrite(line, MARGIN, CONTENT_WIDTH, 4.5, "center");

  y += 1;
  horizontalRule(0.9);
  horizontalRule(0.4);
  y += 2;

  if (model.targetRole) {
    doc.setFont("times", "italic");
    doc.setFontSize(14);
    doc.setTextColor(TEAL.r, TEAL.g, TEAL.b);
    wrapAndWrite(model.targetRole, MARGIN, CONTENT_WIDTH, 6, "center");
    doc.setTextColor(0, 0, 0);
    y += 2;
  }

  if (model.summary) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    wrapAndWrite(model.summary, MARGIN, CONTENT_WIDTH, 4.5);
    y += 2;
  }

  // Education & Certifications
  if (model.education.length > 0 || model.certifications.length > 0) {
    sectionHeader("EDUCATION & CERTIFICATIONS");

    if (model.education.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite("Tertiary Qualifications", MARGIN, CONTENT_WIDTH, 5);
      y += 1;
      for (const line of model.education) {
        doc.setFont("times", "italic");
        doc.setFontSize(10);
        wrapAndWrite(line, MARGIN, CONTENT_WIDTH, 4.5);
      }
      y += 2;
    }

    if (model.certifications.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite("Certifications", MARGIN, CONTENT_WIDTH, 5);
      y += 1;
      for (const line of model.certifications) {
        doc.setFont("times", "italic");
        doc.setFontSize(10);
        wrapAndWrite(line, MARGIN, CONTENT_WIDTH, 4.5);
      }
      y += 1;
    }
  }

  // Tools & Technologies
  if (model.skills.length > 0) {
    sectionHeader("TOOLS & TECHNOLOGIES");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    for (const skill of model.skills) {
      wrapAndWrite(`•  ${skill}`, MARGIN, CONTENT_WIDTH - 5, 4.8);
    }
    y += 2;
  }

  // Professional Experience
  if (model.experience.length > 0) {
    sectionHeader("PROFESSIONAL EXPERIENCE");
    for (const w of model.experience) {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.text(w.employer || "Employer", MARGIN, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      if (w.dates) doc.text(w.dates, PAGE_WIDTH - MARGIN, y, { align: "right" });
      y += 5;

      doc.setFont("helvetica", "bolditalic");
      doc.setFontSize(10);
      wrapAndWrite(w.title || "Role", MARGIN, CONTENT_WIDTH, 4.8);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      for (const line of w.bullets) {
        wrapAndWrite(`•  ${line.replace(/^[-•*]\s*/, "")}`, MARGIN, CONTENT_WIDTH - 5, 4.5);
      }
      y += 2;
    }
  }

  // Projects: real content with no home in the original template's sections, added as its
  // own section in the same style.
  if (model.projects.length > 0) {
    sectionHeader("PROJECTS");
    for (const p of model.projects) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      wrapAndWrite(p.name || "Project", MARGIN, CONTENT_WIDTH, 4.8);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      if (p.description) wrapAndWrite(p.description, MARGIN, CONTENT_WIDTH, 4.5);
      if (p.links) wrapAndWrite(p.links, MARGIN, CONTENT_WIDTH, 4.5);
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

export function downloadAtsTemplatePdf(model: CvModel, filename: string): void {
  buildAtsTemplatePdf(model).save(filename);
}
