// Turns the markdown produced by cvGenerator.ts into a plain, single-column PDF
// built for ATS (applicant tracking system) parsing: one text column, a standard
// font, no tables, no multi-column layout, no images or graphics, and bold used
// only for section headings (which ATS parsers handle fine) — never for layout
// tricks that confuse text extraction.

import { jsPDF } from "jspdf";

const MARGIN = 18; // mm
const PAGE_WIDTH = 210; // A4 mm
const PAGE_HEIGHT = 297; // A4 mm
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

type LineStyle = {
  size: number;
  weight: "normal" | "bold";
  spacingBefore: number;
  spacingAfter: number;
};

const STYLES: Record<"name" | "section" | "subheading" | "body" | "blank", LineStyle> = {
  name: { size: 16, weight: "bold", spacingBefore: 0, spacingAfter: 2 },
  section: { size: 12, weight: "bold", spacingBefore: 4, spacingAfter: 2 },
  subheading: { size: 10.5, weight: "bold", spacingBefore: 2, spacingAfter: 1 },
  body: { size: 10, weight: "normal", spacingBefore: 0, spacingAfter: 1 },
  blank: { size: 10, weight: "normal", spacingBefore: 0, spacingAfter: 2 },
};

function classifyLine(line: string): keyof typeof STYLES {
  if (line.startsWith("# ")) return "name";
  if (line.startsWith("## ")) return "section";
  if (line.startsWith("### ")) return "subheading";
  if (line.trim() === "") return "blank";
  return "body";
}

function stripMarkdown(line: string): string {
  return line
    .replace(/^#{1,3}\s+/, "")
    .replace(/\*\*/g, "")
    .trim();
}

export function buildAtsPdf(markdownContent: string): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "normal");

  let y = MARGIN;
  const lines = markdownContent.split("\n");

  for (const rawLine of lines) {
    const kind = classifyLine(rawLine);
    const style = STYLES[kind];

    if (kind === "blank") {
      y += style.spacingAfter;
      continue;
    }

    const text = stripMarkdown(rawLine);
    if (!text) continue;

    doc.setFont("helvetica", style.weight);
    doc.setFontSize(style.size);

    const wrapped = doc.splitTextToSize(text, CONTENT_WIDTH) as string[];
    y += style.spacingBefore;

    for (const wrappedLine of wrapped) {
      if (y > PAGE_HEIGHT - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
      doc.text(wrappedLine, MARGIN, y);
      y += style.size / 2.2; // line height roughly proportional to font size, in mm
    }

    y += style.spacingAfter;
  }

  return doc;
}

export function downloadAtsPdf(markdownContent: string, filename: string): void {
  const doc = buildAtsPdf(markdownContent);
  doc.save(filename);
}
