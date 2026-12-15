// Logic behind the guided application screen: which documents are needed and ready, how the
// closing date stands, what still blocks approval, and the details the user will copy.
// Nothing here submits an application. The user approves and submits it themselves.

import type { RequiredDocument } from "./jobDetails";
import { AVAILABILITY_OPTIONS, WORK_AUTHORISATION_OPTIONS, optionLabel, type Profile } from "./profile";

export type ChecklistItem = {
  id: string;
  name: string;
  evidence: string | null;
  auto: boolean; // true when the app can tell by itself (CV, cover letter)
  ready: boolean;
  note: string;
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function buildDocumentChecklist(input: {
  documents: RequiredDocument[];
  hasCv: boolean;
  hasCoverLetter: boolean;
  ticked: Record<string, boolean>;
}): ChecklistItem[] {
  const { documents, hasCv, hasCoverLetter, ticked } = input;
  const items: ChecklistItem[] = [
    {
      id: "cv",
      name: "CV",
      evidence: documents.find((d) => d.name === "CV")?.evidence ?? null,
      auto: true,
      ready: hasCv,
      note: hasCv ? "A tailored CV exists for this job." : "Generate a tailored CV for this job first.",
    },
  ];
  const coverMention = documents.find((d) => d.name === "Cover letter");
  if (coverMention || hasCoverLetter) {
    items.push({
      id: "cover-letter",
      name: "Cover letter",
      evidence: coverMention?.evidence ?? null,
      auto: true,
      ready: hasCoverLetter,
      note: hasCoverLetter ? "A cover letter was generated with your tailored CV." : "Generate a tailored CV to get a cover letter.",
    });
  }
  for (const d of documents) {
    if (d.name === "CV" || d.name === "Cover letter") continue;
    const id = slug(d.name);
    items.push({
      id,
      name: d.name,
      evidence: d.evidence,
      auto: false,
      ready: ticked[id] === true,
      note: "Tick when you have it ready to attach.",
    });
  }
  return items;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

// Reads "2027-02-01", "30 January 2027" or "February 5, 2027". Returns null if unsure.
export function parseClosingDate(raw: string | null): Date | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/, "$1");
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = s.match(/^(\d{1,2})\s+([a-z]+)\.?,?\s+(\d{4})/);
  if (m) {
    const mi = MONTHS.indexOf(m[2].slice(0, 3));
    if (mi >= 0) return new Date(Date.UTC(+m[3], mi, +m[1]));
  }
  m = s.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) {
    const mi = MONTHS.indexOf(m[1].slice(0, 3));
    if (mi >= 0) return new Date(Date.UTC(+m[3], mi, +m[2]));
  }
  return null;
}

export type ClosingStatus = { state: "none" | "unclear" | "open" | "today" | "closed"; daysLeft: number | null; label: string };

export function closingStatus(raw: string | null, now: Date = new Date()): ClosingStatus {
  if (!raw) return { state: "none", daysLeft: null, label: "No closing date found in the posting. Check the employer's page." };
  const d = parseClosingDate(raw);
  if (!d) return { state: "unclear", daysLeft: null, label: `The posting says "${raw}". Check it on the employer's page.` };
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.round((d.getTime() - today) / 86_400_000);
  if (days < 0) return { state: "closed", daysLeft: days, label: `Closing date ${raw} has passed. Check whether applications are still open.` };
  if (days === 0) return { state: "today", daysLeft: 0, label: `Closes today (${raw}).` };
  return { state: "open", daysLeft: days, label: `Closes ${raw} (${days} day${days === 1 ? "" : "s"} left).` };
}

export const CONFIRMATIONS = [
  { id: "qualifications", text: "My qualifications, institutions and dates on the CV are accurate." },
  { id: "cover-letter", text: "I have read my cover letter and it fits this job." },
  { id: "answers", text: "Every answer I give will be true and in my own words." },
  { id: "manual", text: "I understand this app does not submit anything. I will submit on the employer's site myself." },
] as const;

// What still stops the user from approving. Empty means they can approve.
export function approvalBlockers(input: {
  items: ChecklistItem[];
  confirmed: Record<string, boolean>;
  closing: ClosingStatus;
}): string[] {
  const out: string[] = [];
  for (const it of input.items) if (!it.ready) out.push(`${it.name} isn't ready yet.`);
  for (const c of CONFIRMATIONS) if (input.confirmed[c.id] !== true) out.push(`Confirm: ${c.text}`);
  if (input.closing.state === "closed") out.push("The closing date has passed. Check that applications are still open, then continue.");
  return out;
}

export type CopyField = { label: string; value: string };

export function contactFields(profile: Profile, email: string): CopyField[] {
  const fields: CopyField[] = [
    { label: "Full name", value: profile.full_name },
    { label: "Email", value: email },
    { label: "Phone", value: profile.phone ?? "" },
    { label: "Location", value: profile.location ?? "" },
    { label: "LinkedIn", value: profile.linkedin_url ?? "" },
    { label: "GitHub", value: profile.github_url ?? "" },
    { label: "Portfolio", value: profile.portfolio_url ?? "" },
  ];
  const availability = optionLabel(AVAILABILITY_OPTIONS, profile.availability);
  if (availability) {
    fields.push({ label: "Availability", value: profile.availability === "from_date" && profile.available_from ? `${availability} (${profile.available_from})` : availability });
  }
  if (profile.work_authorisation && profile.work_authorisation !== "prefer_not_to_say") {
    const auth = optionLabel(WORK_AUTHORISATION_OPTIONS, profile.work_authorisation);
    if (auth) fields.push({ label: "Work authorisation", value: auth });
  }
  return fields.filter((f) => f.value.trim());
}

// Joins lines broken in the middle of a sentence (common when text is pasted from a PDF) while
// keeping real paragraph breaks (blank lines).
export function tidyLineBreaks(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/(?<!\n)\n(?!\n)/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

// A draft with "[Add something real here]" style notes still needs the user's own words.
export function hasUnfilledPlaceholder(text: string): boolean {
  return /\[[^\]\n]{3,}\]/.test(text);
}
