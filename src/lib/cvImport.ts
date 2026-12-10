// Reads text out of an uploaded CV entirely in the browser; the file is never uploaded.
export const MAX_CV_BYTES = 5 * 1024 * 1024;

export type CvFileKind = "pdf" | "docx";

export function detectCvFileKind(name: string, type: string): CvFileKind | null {
  const n = name.toLowerCase();
  if (type === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    n.endsWith(".docx")
  )
    return "docx";
  return null;
}

async function pdfText(buf: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    // Group text items into lines by their vertical position.
    const lines: string[] = [];
    let lastY: number | null = null;
    let line = "";
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5] as number;
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line.trim());
        line = "";
      }
      line += (line && !line.endsWith(" ") ? " " : "") + item.str;
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    pages.push(lines.join("\n"));
  }
  return pages.join("\n");
}

async function docxText(buf: ArrayBuffer): Promise<string> {
  const mammoth = await import("mammoth");
  return (await mammoth.extractRawText({ arrayBuffer: buf })).value;
}

export async function extractTextFromFile(file: File): Promise<string> {
  const kind = detectCvFileKind(file.name, file.type);
  if (!kind) throw new Error("Please choose a PDF or Word (.docx) file.");
  if (file.size > MAX_CV_BYTES) throw new Error("That file is over 5 MB — please choose a smaller one.");
  const buf = await file.arrayBuffer();
  const text = kind === "pdf" ? await pdfText(buf) : await docxText(buf);
  if (text.trim().length < 20) {
    throw new Error(
      "We couldn't read any text from that file. Scanned or image-only CVs aren't supported — try a text-based PDF or a .docx."
    );
  }
  return text;
}
