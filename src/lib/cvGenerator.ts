// Builds a tailored CV and cover letter for one specific job, using only what's
// already on the candidate's profile. It never invents experience, skills, or
// achievements — it only reorders and emphasizes real profile content based on
// which skills the job actually mentions (per the fit-score check). This is a
// deterministic template, a stand-in for a real AI writer; swap it out later
// without changing the surrounding UI, since it returns the same shape.

import type {
  Certification,
  CandidateProject,
  Education,
  Profile,
  Skill,
  WorkExperience,
} from "./profile";

export type CandidateProfileBundle = {
  profile: Profile;
  email: string;
  education: Education[];
  work: WorkExperience[];
  skills: Skill[];
  certifications: Certification[];
  projects: CandidateProject[];
};

export type JobContext = {
  title: string;
  companyName: string;
  matchedSkills: string[];
  missingSkills: string[];
};

export type GeneratedCv = {
  cv: string;
  coverLetter: string;
};

function formatDateRange(
  startDate: string | null,
  endDate: string | null,
  isCurrent: boolean
): string {
  const start = startDate ? startDate.slice(0, 4) : "?";
  const end = isCurrent ? "Present" : endDate ? endDate.slice(0, 4) : "?";
  return `${start} – ${end}`;
}

function skillMatchesJob(skill: Skill, matchedSkills: string[]): boolean {
  const name = skill.name.toLowerCase();
  return matchedSkills.some((m) => name.includes(m) || m.includes(name));
}

function sortSkillsByRelevance(skills: Skill[], matchedSkills: string[]): Skill[] {
  return [...skills].sort((a, b) => {
    const aMatch = skillMatchesJob(a, matchedSkills) ? 0 : 1;
    const bMatch = skillMatchesJob(b, matchedSkills) ? 0 : 1;
    return aMatch - bMatch;
  });
}

function sortWorkByRecency(work: WorkExperience[]): WorkExperience[] {
  return [...work].sort((a, b) => {
    if (a.is_current !== b.is_current) return a.is_current ? -1 : 1;
    const aDate = a.end_date ?? a.start_date ?? "";
    const bDate = b.end_date ?? b.start_date ?? "";
    return bDate.localeCompare(aDate);
  });
}

export function generateTailoredCv(bundle: CandidateProfileBundle, job: JobContext): GeneratedCv {
  const { profile, email, education, work, certifications, projects } = bundle;
  // Drop skills listed twice (same name, ignoring case), keeping the first.
  const seenSkills = new Set<string>();
  const uniqueSkills = bundle.skills.filter((sk) => {
    const key = sk.name.trim().toLowerCase();
    if (!key || seenSkills.has(key)) return false;
    seenSkills.add(key);
    return true;
  });
  const skills = sortSkillsByRelevance(uniqueSkills, job.matchedSkills);
  const sortedWork = sortWorkByRecency(work);

  const contactLine = [email, profile.phone, profile.location].filter(Boolean).join(" | ");
  const linkLine = [profile.linkedin_url, profile.github_url, profile.portfolio_url]
    .filter(Boolean)
    .join(" | ");

  const cvLines: string[] = [];
  cvLines.push(`# ${profile.full_name || "Your Name"}`);
  if (profile.target_role) cvLines.push(profile.target_role);
  if (contactLine) cvLines.push(contactLine);
  if (linkLine) cvLines.push(linkLine);
  cvLines.push("");

  if (profile.summary) {
    cvLines.push("## Summary", profile.summary, "");
  }

  if (skills.length > 0) {
    cvLines.push("## Skills");
    cvLines.push(
      skills
        .map((s) => (skillMatchesJob(s, job.matchedSkills) ? `**${s.name}**` : s.name))
        .join(", ")
    );
    cvLines.push("");
  }

  if (sortedWork.length > 0) {
    cvLines.push("## Experience");
    for (const w of sortedWork) {
      cvLines.push(
        `### ${w.job_title || "Role"} — ${w.employer || "Employer"} (${formatDateRange(w.start_date, w.end_date, w.is_current)})`
      );
      if (w.description) cvLines.push(w.description);
      cvLines.push("");
    }
  }

  if (education.length > 0) {
    cvLines.push("## Education");
    for (const e of education) {
      cvLines.push(
        `### ${e.qualification || "Qualification"} — ${e.institution || "Institution"} (${formatDateRange(e.start_date, e.end_date, e.is_current)})`
      );
      if (e.field_of_study) cvLines.push(e.field_of_study);
      cvLines.push("");
    }
  }

  if (certifications.length > 0) {
    cvLines.push("## Certifications");
    for (const c of certifications) {
      cvLines.push(`- ${c.name}${c.issuer ? ` — ${c.issuer}` : ""}`);
    }
    cvLines.push("");
  }

  if (projects.length > 0) {
    cvLines.push("## Projects");
    for (const p of projects) {
      cvLines.push(`### ${p.name || "Project"}`);
      if (p.description) cvLines.push(p.description);
      const links = [
        p.repo_url ? `Repo: ${p.repo_url}` : null,
        p.live_url ? `Live: ${p.live_url}` : null,
      ].filter(Boolean);
      if (links.length > 0) cvLines.push(links.join(" | "));
      cvLines.push("");
    }
  }

  const cv = cvLines.join("\n").trim() + "\n";

  // Cover letter — plain, honest, references only real matched skills and the most
  // recent real experience or project, never invented claims.
  const matchedSkillNames = skills
    .filter((s) => skillMatchesJob(s, job.matchedSkills))
    .map((s) => s.name);

  const letterLines: string[] = [];
  letterLines.push(`Dear Hiring Team at ${job.companyName || "your company"},`);
  letterLines.push("");
  letterLines.push(
    `I am writing to apply for the ${job.title || "role"} position${job.companyName ? ` at ${job.companyName}` : ""}.`
  );

  if (matchedSkillNames.length > 0) {
    letterLines.push(
      `Based on the role's requirements, my experience with ${matchedSkillNames.join(", ")} is directly relevant.`
    );
  }

  const highlightWork = sortedWork[0];
  if (highlightWork?.description) {
    letterLines.push(
      `In my role as ${highlightWork.job_title} at ${highlightWork.employer}, ${highlightWork.description}`
    );
  } else if (projects[0]?.description) {
    letterLines.push(`Through my project "${projects[0].name}", ${projects[0].description}`);
  }

  if (profile.summary) {
    letterLines.push(profile.summary);
  }

  letterLines.push("");
  letterLines.push(
    "I would welcome the opportunity to discuss how my background fits this role. Thank you for your time and consideration."
  );
  letterLines.push("");
  letterLines.push("Kind regards,");
  letterLines.push(profile.full_name || "Your Name");
  if (contactLine) letterLines.push(contactLine);

  const coverLetter = letterLines.join("\n").trim() + "\n";

  return { cv, coverLetter };
}
