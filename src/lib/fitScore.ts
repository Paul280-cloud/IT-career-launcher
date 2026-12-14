// A rule-based stand-in for the real AI-powered fit scoring described in the project
// brief, following the same philosophy as `legitimacyCheck.ts`: transparent, using
// only a fixed vocabulary of common IT/tech terms, and honest about being a
// placeholder rather than a model of real candidate evaluation. It never invents
// skills the candidate doesn't actually have — it only looks for overlap between a
// known vocabulary found in the job text and the same vocabulary found in the
// candidate's own profile text (skills, experience, projects, certifications,
// education, summary). Swap this out for a real AI call later, keeping the same
// `FitScoreResult` shape so the UI doesn't need to change.

export type FitScoreResult = {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  notes: string[];
};

const SKILL_VOCABULARY = [
  // Languages
  "javascript", "typescript", "python", "java", "c#", "c++", "php", "sql", "html", "css",
  "ruby", "go", "kotlin", "swift", "bash", "powershell",
  // Frontend
  "react", "vue", "angular", "tailwind", "tailwind css", "bootstrap", "next.js", "redux",
  // Backend
  "node.js", "express", "django", "flask", "spring", ".net", "laravel", "rest api", "graphql",
  // Databases
  "postgresql", "postgres", "mysql", "mongodb", "sqlite", "redis", "oracle", "sql server",
  "supabase", "firebase",
  // Cloud / DevOps
  "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "ci/cd", "jenkins", "git",
  "github", "gitlab", "linux", "windows server",
  // Productivity / business tools
  "jira", "figma", "excel", "powerpoint", "sharepoint", "servicenow", "power bi", "tableau",
  "microsoft office", "confluence", "microsoft teams",
  // Testing
  "jest", "vitest", "cypress", "selenium", "unit testing", "qa",
  // IT support / networking
  "active directory", "networking", "tcp/ip", "troubleshooting", "helpdesk", "help desk",
  "itil", "hardware", "technical support", "customer support", "windows", "macos",
  // General practices
  "agile", "scrum", "project management", "documentation",
];

function escapeRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function termAppearsIn(term: string, text: string): boolean {
  const pattern = new RegExp(`(?<![a-zA-Z0-9])${escapeRegex(term)}(?![a-zA-Z0-9])`, "i");
  return pattern.test(text);
}

function findVocabularyMatches(text: string): string[] {
  return SKILL_VOCABULARY.filter((term) => termAppearsIn(term, text));
}

export function computeFitScore(candidateText: string, jobText: string): FitScoreResult {
  const requiredSkills = findVocabularyMatches(jobText);
  const candidateSkills = findVocabularyMatches(candidateText);
  const candidateSet = new Set(candidateSkills);

  const matchedSkills = requiredSkills.filter((skill) => candidateSet.has(skill));
  const missingSkills = requiredSkills.filter((skill) => !candidateSet.has(skill));

  const notes: string[] = [];
  let score: number;

  if (requiredSkills.length === 0) {
    score = 50;
    notes.push(
      "No specific skills from our known vocabulary were detected in this job's text, so this is a rough midpoint rather than a true match — add more detail to the posting for a better score."
    );
  } else {
    score = Math.round((matchedSkills.length / requiredSkills.length) * 100);
    notes.push(
      `${matchedSkills.length} of ${requiredSkills.length} skills mentioned in the posting were found in your profile.`
    );
  }

  notes.push(
    "This score only compares keyword overlap against a fixed skill list — it's a placeholder for the real AI-based fit assessment planned for later."
  );

  return { score, matchedSkills, missingSkills, notes };
}
