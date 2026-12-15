// Puts a job into a broad IT category for the analytics. Transparent keyword rules, not AI.
// The title is checked first; otherwise the category whose keywords appear most often in the
// description wins, but only with at least 3 hits. Anything unclear is "General IT / other".
// The user can always correct it on the job.

export const JOB_CATEGORIES = [
  "Software development",
  "Data & analytics",
  "IT support & helpdesk",
  "Networking & infrastructure",
  "Cybersecurity",
  "Cloud & DevOps",
  "QA & testing",
  "Business analysis & project",
  "General IT / other",
] as const;

export type JobCategory = (typeof JOB_CATEGORIES)[number];

const RULES: Array<{ category: JobCategory; re: RegExp }> = [
  { category: "Business analysis & project", re: /\b(business analyst|project (manager|coordinator|management)|scrum master|product (owner|manager))\b/gi },
  { category: "Cybersecurity", re: /\b(cyber ?security|information security|infosec|soc analyst|penetration test\w*)\b/gi },
  { category: "Data & analytics", re: /\b(data (analyst|analytics|engineer|scientist|management)|analytics|business intelligence|power bi|tableau|machine learning)\b/gi },
  { category: "Cloud & DevOps", re: /\b(cloud|devops|sre|aws|azure|kubernetes|terraform|ci\/cd)\b/gi },
  { category: "QA & testing", re: /\b(qa|quality assurance|software test\w*|tester|test automation)\b/gi },
  { category: "Networking & infrastructure", re: /\b(network\w*|infrastructure|systems? administrat\w*|sysadmin|server\w*|active directory)\b/gi },
  { category: "IT support & helpdesk", re: /\b(it support|help ?desk|service desk|technical support|user support|desktop support|end[- ]user|technician|troubleshoot\w*)\b/gi },
  { category: "Software development", re: /\b(software (developer|engineer|development)|developer|programmer|full[- ]?stack|back[- ]?end|front[- ]?end|web develop\w*|mobile develop\w*|react|node\.js|typescript|java|python)\b/gi },
];

function hits(re: RegExp, text: string): number {
  return (text.match(re) ?? []).length;
}

export function detectCategory(title: string, description: string): JobCategory {
  for (const r of RULES) if (hits(r.re, title) > 0) return r.category;
  let best: JobCategory = "General IT / other";
  let bestHits = 2; // needs at least 3
  for (const r of RULES) {
    const n = hits(r.re, description);
    if (n > bestHits) {
      best = r.category;
      bestHits = n;
    }
  }
  return best;
}

export function jobCategoryOf(job: { title: string; raw_description?: string; category?: string | null }): string {
  return job.category?.trim() || detectCategory(job.title, job.raw_description ?? "");
}
