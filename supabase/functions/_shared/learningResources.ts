// Curated free learning resources. Every entry was opened and checked on `verifiedOn`.
// Nothing here is generated: the AI plan may only choose from this list, and a skill with
// no entry here is shown honestly as "no checked resource yet". Add an entry only after
// opening the link yourself and confirming it is free and loads without signing in.

export type LearningResource = {
  id: string;
  title: string;
  url: string;
  provider: string;
  level: "beginner" | "beginner-to-intermediate";
  free: true;
  verifiedOn: string;
  // Lower-case skill terms this resource teaches (matches the terms used in job analysis).
  skills: string[];
};

export const LEARNING_RESOURCES: LearningResource[] = [
  {
    id: "mdn-javascript",
    title: "JavaScript Guide",
    url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    provider: "MDN Web Docs",
    level: "beginner-to-intermediate",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["javascript"],
  },
  {
    id: "ts-handbook",
    title: "The TypeScript Handbook",
    url: "https://www.typescriptlang.org/docs/handbook/intro.html",
    provider: "Microsoft (TypeScript)",
    level: "beginner-to-intermediate",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["typescript"],
  },
  {
    id: "react-learn",
    title: "Quick Start (Learn React)",
    url: "https://react.dev/learn",
    provider: "React",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["react"],
  },
  {
    id: "python-tutorial",
    title: "The Python Tutorial",
    url: "https://docs.python.org/3/tutorial/",
    provider: "Python Software Foundation",
    level: "beginner-to-intermediate",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["python"],
  },
  {
    id: "sqlbolt",
    title: "SQLBolt: interactive SQL lessons",
    url: "https://sqlbolt.com/",
    provider: "SQLBolt",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["sql", "mysql", "postgresql", "postgres", "sqlite", "sql server", "oracle"],
  },
  {
    id: "pro-git",
    title: "Pro Git (book)",
    url: "https://git-scm.com/book/en/v2",
    provider: "git-scm.com",
    level: "beginner-to-intermediate",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["git", "github", "gitlab"],
  },
  {
    id: "docker-get-started",
    title: "Get started with Docker",
    url: "https://docs.docker.com/get-started/",
    provider: "Docker",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["docker"],
  },
  {
    id: "linux-journey",
    title: "Linux Journey",
    url: "https://labex.io/linuxjourney",
    provider: "LabEx (Linux Journey)",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["linux", "bash"],
  },
  {
    id: "azure-training",
    title: "Training for Azure",
    url: "https://learn.microsoft.com/en-us/training/azure/",
    provider: "Microsoft Learn",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["azure"],
  },
  {
    id: "scrum-guide",
    title: "The Scrum Guide",
    url: "https://scrumguides.org/scrum-guide.html",
    provider: "ScrumGuides.org",
    level: "beginner",
    free: true,
    verifiedOn: "2026-12-15",
    skills: ["scrum", "agile"],
  },
];

export function resourcesFor(skill: string): LearningResource[] {
  const key = skill.trim().toLowerCase();
  return LEARNING_RESOURCES.filter((r) => r.skills.includes(key));
}

export function resourceById(id: string): LearningResource | undefined {
  return LEARNING_RESOURCES.find((r) => r.id === id);
}
