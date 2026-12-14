// Interview Chance Optimiser (rule-based). Looks at one job, the candidate's profile and
// their tailored CV the way a recruiter would at first screening, and says what could get
// them shortlisted, what could get them rejected, and what to fix first.
//
// Every number here is a transparent checklist score, NOT a probability of getting an
// interview. Nothing is invented: findings point at things actually on the profile/CV.

import { computeFitScore, termAppearsIn } from "./fitScore";
import { findEvidence } from "./interviewPrep";
import type { CandidateProfileBundle } from "./cvGenerator";

export type ScoreItem = { name: string; score: number | null; explanation: string };
export type AtsCheck = { label: string; pass: boolean; fix: string };
export type Action = { priority: 1 | 2 | 3; action: string; why: string };
export type ReviewItem = { label: string; status: "ok" | "warn" | "fail"; detail: string };

export type OptimiserResult = {
  scorecard: ScoreItem[];
  ats: { score: number; checks: AtsCheck[] };
  matchedSkills: string[];
  mandatoryMissing: string[];
  preferredMissing: string[];
  shortlistReasons: string[];
  rejectionRisks: string[];
  actions: Action[];
  finalReview: ReviewItem[];
};

export type OptimiserInput = {
  bundle: CandidateProfileBundle;
  job: { id: string; title: string; companyName: string; text: string };
  cv: { jobId: string; content: string; coverLetter: string } | null;
};

const PREFERRED = /prefer|advantag|nice to have|bonus|\bplus\b|desirable|beneficial|an asset/i;

// Splits job skills that the candidate lacks into "must have" and "nice to have" using the
// wording of the sentence each skill appears in. Defaults to mandatory when unclear.
export function classifyRequirements(jobText: string, missing: string[]): { mandatory: string[]; preferred: string[] } {
  const lines = jobText.split(/\r?\n|(?<=[.;])\s+/);
  const mandatory: string[] = [];
  const preferred: string[] = [];
  for (const skill of missing) {
    const hits = lines.filter((l) => termAppearsIn(skill, l));
    const allPreferred = hits.length > 0 && hits.every((l) => PREFERRED.test(l));
    (allPreferred ? preferred : mandatory).push(skill);
  }
  return { mandatory, preferred };
}

type QualLevel = "degree" | "diploma" | "certificate" | "matric" | null;

export function requiredQualification(jobText: string): QualLevel {
  if (/\b(bachelor'?s?|b\.?sc|b\.?tech|degree|nqf\s*7)\b/i.test(jobText)) return "degree";
  if (/\b(national diploma|diploma|nqf\s*6)\b/i.test(jobText)) return "diploma";
  if (/\b(certificate|certification|comptia|ccna|a\+)\b/i.test(jobText)) return "certificate";
  if (/\b(matric|grade 12|senior certificate)\b/i.test(jobText)) return "matric";
  return null;
}

function candidateLevel(b: CandidateProfileBundle): { level: number; studying: boolean } {
  let level = 0;
  let studying = false;
  for (const e of b.education) {
    const q = `${e.qualification} ${e.field_of_study ?? ""}`.toLowerCase();
    let l = 1;
    if (/degree|bachelor|b\.?sc|b\.?tech|honours|master|phd/.test(q)) l = 4;
    else if (/diploma/.test(q)) l = 3;
    else if (/certificate|certification/.test(q)) l = 2;
    if (e.is_current) studying = true;
    else level = Math.max(level, l);
    if (e.is_current) level = Math.max(level, 0);
  }
  if (b.certifications.length > 0) level = Math.max(level, 2);
  return { level, studying };
}

const NEEDED: Record<Exclude<QualLevel, null>, number> = { degree: 4, diploma: 3, certificate: 2, matric: 1 };

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

export function optimise(input: OptimiserInput): OptimiserResult {
  const { bundle: b, job, cv } = input;
  const p = b.profile;
  const corpus = [
    p.target_role, p.summary,
    ...b.education.flatMap((e) => [e.qualification, e.institution, e.field_of_study, e.notes]),
    ...b.work.flatMap((w) => [w.job_title, w.employer, w.description]),
    ...b.skills.map((s) => s.name),
    ...b.certifications.flatMap((c) => [c.name, c.issuer]),
    ...b.projects.flatMap((x) => [x.name, x.description]),
  ].filter(Boolean).join("\n");

  const fit = computeFitScore(corpus, job.text);
  const detected = fit.matchedSkills.length + fit.missingSkills.length;
  const { mandatory, preferred } = classifyRequirements(job.text, fit.missingSkills);

  // Evidence: which matched skills show up in actual work or project text, not just the skills list.
  const evidenceItems = [
    ...b.work.map((w) => `${w.job_title} ${w.employer} ${w.description ?? ""}`),
    ...b.projects.map((x) => `${x.name} ${x.description ?? ""}`),
  ];
  const withEvidence = fit.matchedSkills.filter((s) => findEvidence(s, evidenceItems, 1).length > 0);
  const noEvidence = fit.matchedSkills.filter((s) => !withEvidence.includes(s));

  // ---- qualification alignment ----
  const need = requiredQualification(job.text);
  const have = candidateLevel(b);
  let qualScore: number | null;
  let qualExplain: string;
  if (!need) {
    qualScore = null;
    qualExplain = "The posting doesn't state a clear qualification requirement.";
  } else if (have.level >= NEEDED[need]) {
    qualScore = 100;
    qualExplain = `The posting asks for a ${need}; your profile shows one at that level or higher.`;
  } else if (have.studying) {
    qualScore = 70;
    qualExplain = `The posting asks for a ${need}. You're still studying, which many employers accept for junior roles. Say your expected completion date.`;
  } else if (have.level > 0) {
    qualScore = 50;
    qualExplain = `The posting asks for a ${need}; your highest listed qualification is lower. Strong projects and experience can offset this.`;
  } else {
    qualScore = 0;
    qualExplain = `The posting asks for a ${need} and no qualification is on your profile.`;
  }

  // ---- ATS readiness (checks the tailored CV text) ----
  const text = cv?.content ?? "";
  const headings = (name: string) => new RegExp(`^#{1,3}\\s*${name}`, "im").test(text);
  const words = wordCount(text);
  const skillCounts = fit.matchedSkills.map((s) => (text.match(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi")) ?? []).length);
  const stuffed = skillCounts.some((n) => n > 6);
  const covered = fit.matchedSkills.filter((s) => termAppearsIn(s, text));
  const checks: AtsCheck[] = cv
    ? [
        { label: "Standard section headings (Summary, Skills, Experience, Education)", pass: ["Summary", "Skills", "Education"].every(headings) && (headings("Experience") || headings("Projects")), fix: "Fill in the missing profile sections (summary, skills, education, and experience or projects), then generate the CV again." },
        { label: "Email and phone number present", pass: !!b.email && !!p.phone, fix: "Add your phone number to your profile." },
        { label: "Job keywords from your real skills appear in the CV", pass: fit.matchedSkills.length === 0 ? false : covered.length === fit.matchedSkills.length, fix: "Regenerate the CV after updating your profile so matched skills are included." },
        { label: "No keyword stuffing", pass: !stuffed, fix: "A skill appears many times. Keep it to where it's genuinely relevant." },
        { label: "Dates on experience and education", pass: b.work.every((w) => w.start_date) && b.education.every((e) => e.start_date || e.end_date), fix: "Add start and end dates to every job and qualification." },
        { label: "Sensible length (about 150 to 900 words)", pass: words >= 150 && words <= 900, fix: words < 150 ? "Add more detail: projects, achievements, what you did." : "Trim to what's relevant to this job." },
        { label: "Plain, single-column text layout", pass: true, fix: "" },
      ]
    : [];
  const atsScore = checks.length ? Math.round((checks.filter((c) => c.pass).length / checks.length) * 100) : 0;

  // ---- CV quality ----
  const hasAchievements = b.work.some((w) => /\d/.test(w.description ?? "")) || b.projects.some((x) => /\d/.test(x.description ?? ""));
  const qualityParts = [
    !!p.summary?.trim(),
    b.skills.length >= 5,
    b.work.length > 0 || b.projects.length > 0,
    hasAchievements,
    !!p.target_role?.trim(),
  ];
  const cvQuality = Math.round((qualityParts.filter(Boolean).length / qualityParts.length) * 100);

  // ---- completeness ----
  const completeParts: Array<[boolean, string]> = [
    [!!b.email && !!p.phone, "contact details"],
    [!!p.location, "location"],
    [!!(p.linkedin_url || p.github_url || p.portfolio_url), "a profile link"],
    [!!cv, "a tailored CV"],
    [!!cv?.coverLetter, "a cover letter"],
    [!!p.availability, "availability"],
    [!!p.work_authorisation, "work authorisation"],
  ];
  const missingComplete = completeParts.filter(([ok]) => !ok).map(([, n]) => n);
  const completeness = Math.round((completeParts.filter(([ok]) => ok).length / completeParts.length) * 100);

  // ---- experience relevance ----
  const expScore = fit.matchedSkills.length === 0 ? null : Math.round((withEvidence.length / fit.matchedSkills.length) * 100);

  const scorecard: ScoreItem[] = [
    { name: "Overall job match", score: detected >= 3 ? fit.score : null, explanation: detected >= 3 ? `${fit.matchedSkills.length} of ${detected} skills named in the posting are on your profile.` : "Too few recognisable skills in the posting to score reliably." },
    { name: "CV quality", score: cvQuality, explanation: "Has a summary, 5+ skills, experience or projects, measurable results, and a target role." },
    { name: "ATS readiness", score: cv ? atsScore : null, explanation: cv ? "Share of ATS checks your tailored CV passes (see below)." : "Generate a tailored CV for this job to check this." },
    { name: "Technical skill alignment", score: detected >= 3 ? Math.round((fit.matchedSkills.length / detected) * 100) : null, explanation: detected < 3 ? "Too few recognisable skills in the posting to judge alignment." : mandatory.length ? `Missing must-have skills: ${mandatory.slice(0, 4).join(", ")}.` : "No must-have skills from the posting are missing." },
    { name: "Experience relevance", score: expScore, explanation: expScore === null ? "No matching skills to look for in your work or projects." : `${withEvidence.length} of ${fit.matchedSkills.length} matching skills are backed by a job or project, not just the skills list.` },
    { name: "Qualification alignment", score: qualScore, explanation: qualExplain },
    { name: "Application completeness", score: completeness, explanation: missingComplete.length ? `Still missing: ${missingComplete.join(", ")}.` : "Everything we check is in place." },
  ];

  // ---- shortlisting analysis ----
  const shortlistReasons: string[] = [];
  if (withEvidence.length) shortlistReasons.push(`Backed by real work or projects: ${withEvidence.slice(0, 5).join(", ")}.`);
  if (qualScore !== null && qualScore >= 70) shortlistReasons.push("Your qualification matches or is on track for what the posting asks.");
  if (b.projects.length) shortlistReasons.push(`You have ${b.projects.length} project${b.projects.length === 1 ? "" : "s"} showing practical ability, which counts for junior roles.`);
  if (b.work.length) shortlistReasons.push("You have work experience on the CV, including transferable skills.");
  if (p.github_url || p.portfolio_url) shortlistReasons.push("You link to your code or portfolio, so a recruiter can check your work.");

  const rejectionRisks: string[] = [];
  if (mandatory.length) rejectionRisks.push(`Must-have skills not on your profile: ${mandatory.slice(0, 5).join(", ")}.`);
  if (noEvidence.length) rejectionRisks.push(`Skills listed but not shown in any job or project: ${noEvidence.slice(0, 5).join(", ")}. A recruiter may doubt them.`);
  if (qualScore !== null && qualScore < 70) rejectionRisks.push(qualExplain);
  if (!p.summary?.trim()) rejectionRisks.push("No professional summary, so the first impression is weak.");
  if (!hasAchievements && (b.work.length || b.projects.length)) rejectionRisks.push("No measurable results in your experience or projects (numbers, users, time saved), so achievements read as unclear.");
  if (b.work.some((w) => (w.description ?? "").trim().length < 40)) rejectionRisks.push("Some jobs have little or no description.");
  if (!b.work.length && !b.projects.length) rejectionRisks.push("No work experience or projects listed, so there's no evidence of practical ability.");

  // ---- action plan ----
  const actions: Action[] = [];
  if (mandatory.length) actions.push({ priority: 1, action: `Close the gap on ${mandatory.slice(0, 3).join(", ")}: learn it and build a small project, then add it to your profile once it's true.`, why: "Missing must-have skills are the most common reason for rejection at first screening." });
  for (const c of checks.filter((x) => !x.pass)) actions.push({ priority: 1, action: c.fix, why: `ATS check failed: ${c.label}.` });
  if (noEvidence.length) actions.push({ priority: 2, action: `Add a project or job detail showing ${noEvidence.slice(0, 3).join(", ")}.`, why: "Skills with evidence are trusted more than skills in a list." });
  if (!hasAchievements) actions.push({ priority: 2, action: "Add one measurable result to a job or project description (e.g. users, load time, tickets resolved).", why: "Numbers make achievements concrete." });
  if (!p.summary?.trim()) actions.push({ priority: 2, action: "Write a two or three sentence professional summary.", why: "It's the first thing a recruiter reads." });
  if (!cv) actions.push({ priority: 1, action: "Generate a tailored CV for this job.", why: "Needed for the ATS check and the final review." });
  if (missingComplete.length) actions.push({ priority: 3, action: `Complete: ${missingComplete.join(", ")}.`, why: "Applications with missing basics are slower to process." });
  actions.sort((a, c) => a.priority - c.priority);

  // ---- final application review ----
  const dateProblems = [
    ...b.work.filter((w) => w.start_date && w.end_date && w.end_date < w.start_date).map((w) => `${w.employer}: end date is before start date`),
    ...b.education.filter((e) => e.start_date && e.end_date && e.end_date < e.start_date).map((e) => `${e.institution}: end date is before start date`),
  ];
  const attachHint = /attach|certified cop|copy of (your )?id|transcript|academic record|portfolio|references/i.test(job.text);
  const finalReview: ReviewItem[] = [
    cv && cv.jobId === job.id
      ? { label: "CV targets this vacancy", status: "ok", detail: "A tailored CV exists for this job." }
      : { label: "CV targets this vacancy", status: "fail", detail: "No tailored CV for this job yet." },
    { label: "Qualifications are accurate", status: "warn", detail: "We can't verify these. Check every qualification, institution and date against your certificates." },
    b.email && p.phone
      ? { label: "Contact details present", status: "ok", detail: "Email and phone are on your CV." }
      : { label: "Contact details present", status: "fail", detail: "Add your phone number to your profile." },
    attachHint
      ? { label: "Required documents", status: "warn", detail: "The posting mentions documents (ID, transcripts, portfolio or references). Check what it asks you to attach." }
      : { label: "Required documents", status: "ok", detail: "The posting doesn't clearly ask for extra documents. Check the application form anyway." },
    cv?.coverLetter && job.companyName && cv.coverLetter.toLowerCase().includes(job.companyName.toLowerCase())
      ? { label: "Cover letter is relevant", status: "ok", detail: `It names ${job.companyName}. Read it once more before sending.` }
      : { label: "Cover letter is relevant", status: cv?.coverLetter ? "warn" : "fail", detail: cv?.coverLetter ? "It doesn't mention the company name. Check it fits this job." : "No cover letter yet." },
    { label: "Application questions answered accurately", status: "warn", detail: "Review your drafted answers on the Application answers page before copying them." },
    dateProblems.length
      ? { label: "No obvious inconsistencies", status: "fail", detail: dateProblems.join("; ") }
      : { label: "No obvious inconsistencies", status: "ok", detail: "Dates on your profile are in a sensible order." },
  ];

  return { scorecard, ats: { score: atsScore, checks }, matchedSkills: fit.matchedSkills, mandatoryMissing: mandatory, preferredMissing: preferred, shortlistReasons, rejectionRisks, actions, finalReview };
}
