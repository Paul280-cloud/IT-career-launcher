// Turns the plain text of an uploaded CV into labelled sections and a few easy facts
// (contact links, skills). This is a heuristic: CVs are laid out in countless ways, so
// the import screen shows everything it found for the user to review, and only writes
// what they tick. It never invents anything that isn't in the text.

export type SectionKey =
  | "summary"
  | "education"
  | "experience"
  | "skills"
  | "projects"
  | "certifications"
  | "awards"
  | "references";

const HEADINGS: Array<[SectionKey, RegExp]> = [
  ["summary", /^(professional |career |personal )?(summary|profile|about me|objective|statement)$/],
  [
    "education",
    /^(education|education (&|and) certifications|tertiary qualifications|qualifications|academic background|academic qualifications)$/,
  ],
  ["experience", /^(professional experience|work experience|experience|employment history|work history|employment)$/],
  [
    "skills",
    /^(skills|technical skills|key skills|core skills|tools (&|and) technologies|technologies|skills (&|and) tools)$/,
  ],
  ["projects", /^(projects|personal projects|key projects|academic projects)$/],
  ["certifications", /^(certifications|certificates|courses|training|licen[cs]es)$/],
  ["awards", /^(awards|awards (&|and) hono(u)?rs|hono(u)?rs|achievements)$/],
  ["references", /^references$/],
];

export type ParsedCv = {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  linkedin: string | null;
  github: string | null;
  website: string | null;
  summary: string;
  skills: string[];
  sections: Record<SectionKey, string[]>;
  unsorted: string[];
};

function headingKey(line: string): SectionKey | null {
  const norm = line
    .trim()
    .toLowerCase()
    .replace(/[:\-–—]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!norm || norm.length > 40) return null;
  for (const [key, pattern] of HEADINGS) {
    if (pattern.test(norm)) return key;
  }
  return null;
}

const BULLET = /^[\s•·▪■◦●○*\-–—]+/;

export function splitSkills(lines: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of lines) {
    let line = raw.replace(BULLET, "").trim();
    // "Programming Languages: Python, Java" -> keep what follows the label
    const colon = line.indexOf(":");
    if (colon > 0 && colon <= 40) line = line.slice(colon + 1);
    for (const piece of line.split(/[,;|•·\n]/)) {
      const item = piece.replace(BULLET, "").replace(/[.]+$/, "").trim();
      if (!item || item.length > 40) continue;
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function firstMatch(text: string, pattern: RegExp): string | null {
  const m = text.match(pattern);
  return m ? m[0] : null;
}

function normaliseUrl(u: string): string {
  const trimmed = u.replace(/[.,;)]+$/, "");
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function parseCvText(text: string): ParsedCv {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l.trim() !== "");

  const sections: Record<SectionKey, string[]> = {
    summary: [],
    education: [],
    experience: [],
    skills: [],
    projects: [],
    certifications: [],
    awards: [],
    references: [],
  };
  const header: string[] = [];
  let current: SectionKey | null = null;

  for (const line of lines) {
    const key = headingKey(line);
    if (key) {
      current = key;
      continue;
    }
    if (current) sections[current].push(line.trim());
    else header.push(line.trim());
  }

  const whole = lines.join("\n");
  const headerText = header.join("\n");

  const email = firstMatch(whole, /[\w.+-]+@[\w-]+(\.[\w-]+)+/);
  const phoneRaw = firstMatch(headerText || whole, /\+?\d[\d\s().-]{7,}\d/);
  const phone = phoneRaw && phoneRaw.replace(/\D/g, "").length >= 9 ? phoneRaw.trim() : null;

  const linkedinRaw = firstMatch(whole, /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+\/?/i);
  const githubRaw = firstMatch(whole, /(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+\/?/i);
  const otherUrls = (headerText.match(/https?:\/\/[^\s|,;)]+/gi) ?? []).filter(
    (u) => !/linkedin\.com|github\.com/i.test(u)
  );

  const firstLine = header[0] ?? "";
  const looksLikeName =
    firstLine.length > 0 &&
    firstLine.length <= 50 &&
    firstLine.split(/\s+/).length <= 5 &&
    !/[\d@]/.test(firstLine);

  const used = new Set(Object.values(sections).flat());
  const unsorted = header.filter((l, i) => !(i === 0 && looksLikeName) && !used.has(l));

  return {
    fullName: looksLikeName ? firstLine : null,
    email,
    phone,
    linkedin: linkedinRaw ? normaliseUrl(linkedinRaw) : null,
    github: githubRaw ? normaliseUrl(githubRaw) : null,
    website: otherUrls[0] ? normaliseUrl(otherUrls[0]) : null,
    summary: sections.summary.join(" ").replace(/\s+/g, " ").trim(),
    skills: splitSkills(sections.skills),
    sections,
    unsorted,
  };
}
