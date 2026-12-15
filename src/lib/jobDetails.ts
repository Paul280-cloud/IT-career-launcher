// Pulls application logistics out of a job posting's text: which documents it asks for,
// the closing date, and where to send the application. Purely rule-based and cautious:
// it reports what the text says (with the sentence it found it in) and never guesses.

export type RequiredDocument = { name: string; evidence: string };

export type ApplicationDetails = {
  documents: RequiredDocument[];
  closingDate: string | null;
  applyEmail: string | null;
};

const DOCUMENT_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "CV", re: /\b(curriculum vitae|cv|résumé|resume)\b/i },
  { name: "Cover letter", re: /\b(cover letter|motivation(al)? letter|letter of motivation)\b/i },
  { name: "Certified copy of ID", re: /\b(certified (copy|copies)[^.\n]{0,40}\b(id|identity)|(id|identity) (document|copy)|copy of (your |an? )?(id|identity))\b/i },
  { name: "Qualifications / certificates", re: /\b(certified (copy|copies)[^.\n]{0,40}(qualification|certificate)s?|copies of (your )?(qualification|certificate)s?|qualification certificates?|matric (certificate|results))\b/i },
  { name: "Academic record / transcript", re: /\b(academic (record|transcript)s?|transcripts?|statement of results)\b/i },
  { name: "References / referees", re: /\b(references|referees|reference letters?)\b/i },
  { name: "Portfolio / work samples", re: /\b(portfolio|work samples?|github (profile|link))\b/i },
  { name: "Proof of residence", re: /\bproof of (residence|address)\b/i },
  { name: "Driver's licence", re: /\bdriver'?s? licen[cs]e\b/i },
  { name: "Police clearance", re: /\b(police clearance|criminal record check)\b/i },
  { name: "SAQA verification", re: /\bsaqa\b/i },
];

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = `(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\.?,?\\s+\\d{4}|${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}|\\d{4}-\\d{2}-\\d{2})`;
const CLOSING = new RegExp(`(?:closing date|closes?(?: on)?|deadline|apply (?:by|before)|applications? (?:close|must be (?:received|submitted)(?: by| before)?)|no later than)[^\\n.]{0,40}?(${DATE})`, "i");

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function extractApplicationDetails(text: string): ApplicationDetails {
  const parts = sentences(text);
  const documents: RequiredDocument[] = [];
  for (const { name, re } of DOCUMENT_PATTERNS) {
    // Only count a document when the sentence is about sending or attaching things,
    // so "the CV of a successful candidate" or a bare "resume" in prose isn't counted.
    const hit = parts.find((s) => re.test(s) && /\b(attach|send|submit|include|provide|upload|email|forward|accompan|together with|along with|must|require|need|should|copy|copies|certified)/i.test(s));
    if (hit) documents.push({ name, evidence: hit.length > 220 ? `${hit.slice(0, 217)}…` : hit });
  }

  const closing = text.match(CLOSING);

  let applyEmail: string | null = null;
  for (const s of parts) {
    const m = s.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
    if (m && /\b(apply|application|send|submit|email|forward|cv)\b/i.test(s)) {
      applyEmail = m[0];
      break;
    }
  }

  return { documents, closingDate: closing ? closing[1] : null, applyEmail };
}

// A page that is the application form itself (field labels, "submit application"), not the
// job description. Flagged so the user can use the job's main page or paste the text.
export function looksLikeApplicationForm(text: string): boolean {
  const formMarkers = (text.match(/\b(submit application|add new (position|education|experience|reference)|upload (your )?(cv|resume)|attach(ment)? (a )?file|first name|last name|date of birth|choose file|save and continue)\b/gi) ?? []).length;
  const jobMarkers = (text.match(/\b(responsibilit|requirements?|qualifications?|you will|key duties|about the role|what you will do|experience in|skills)\w*/gi) ?? []).length;
  return formMarkers >= 2 && jobMarkers < 3;
}
