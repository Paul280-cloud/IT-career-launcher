// Word (.docx) export of the tailored CV, same section order as the PDF template.
import {
  AlignmentType,
  BorderStyle,
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import type { CvModel } from "./cvModel";

const FONT = "Calibri";
const RIGHT_TAB = 9026; // A4 with 1" margins, in twips

function heading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "000000", space: 1 } },
    children: [new TextRun({ text, bold: true, size: 24, font: FONT })],
  });
}

const plain = (text: string, opts: { bold?: boolean; italics?: boolean } = {}) =>
  new Paragraph({ children: [new TextRun({ text, size: 20, font: FONT, ...opts })] });

const bullet = (text: string) =>
  new Paragraph({
    numbering: { reference: "cv-bullets", level: 0 },
    children: [new TextRun({ text, size: 20, font: FONT })],
  });

export function buildCvDocument(m: CvModel): Document {
  const c: Paragraph[] = [];

  c.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: m.name, bold: true, size: 40, font: FONT })],
    })
  );
  for (const line of m.contactLines) {
    c.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: line, size: 19, font: FONT })],
      })
    );
  }
  c.push(
    new Paragraph({
      spacing: { after: 120 },
      border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: "000000", space: 1 } },
      children: [],
    })
  );
  if (m.targetRole) {
    c.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 120 },
        children: [new TextRun({ text: m.targetRole, italics: true, size: 28, color: "30849B", font: FONT })],
      })
    );
  }
  if (m.summary) c.push(plain(m.summary));

  if (m.education.length || m.certifications.length) {
    c.push(heading("EDUCATION & CERTIFICATIONS"));
    if (m.education.length) {
      c.push(plain("Tertiary Qualifications", { bold: true }));
      m.education.forEach((e) => c.push(plain(e, { italics: true })));
    }
    if (m.certifications.length) {
      c.push(plain("Certifications", { bold: true }));
      m.certifications.forEach((e) => c.push(plain(e, { italics: true })));
    }
  }

  if (m.skills.length) {
    c.push(heading("TOOLS & TECHNOLOGIES"));
    m.skills.forEach((s) => c.push(bullet(s)));
  }

  if (m.experience.length) {
    c.push(heading("PROFESSIONAL EXPERIENCE"));
    for (const w of m.experience) {
      c.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: RIGHT_TAB }],
          children: [
            new TextRun({ text: w.employer, bold: true, size: 21, font: FONT }),
            new TextRun({ text: `\t${w.dates}`, size: 19, font: FONT }),
          ],
        })
      );
      c.push(plain(w.title, { bold: true, italics: true }));
      w.bullets.forEach((b) => c.push(bullet(b)));
    }
  }

  if (m.projects.length) {
    c.push(heading("PROJECTS"));
    for (const p of m.projects) {
      c.push(plain(p.name, { bold: true }));
      if (p.description) c.push(plain(p.description));
      if (p.links) c.push(plain(p.links));
    }
  }

  c.push(heading("References"));
  c.push(plain("Available on request."));

  return new Document({
    creator: m.name,
    title: `${m.name} — CV`,
    numbering: {
      config: [
        {
          reference: "cv-bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 540, hanging: 270 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, right: 1440, bottom: 1134, left: 1440 },
          },
        },
        children: c,
      },
    ],
  });
}

export async function cvDocxBlob(m: CvModel): Promise<Blob> {
  return Packer.toBlob(buildCvDocument(m));
}
