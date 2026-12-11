// Drafts answers to common application questions from the candidate's own profile.
// Facts (availability, work authorisation, etc.) are only filled in from fields the
// candidate has set. Narrative answers are plain starting points built from real data
// and are labelled as such. Nothing is invented, salary is never answered for you,
// and nothing is submitted anywhere: the candidate edits, approves and copies.

import {
  AVAILABILITY_OPTIONS,
  WORK_ARRANGEMENT_OPTIONS,
  WORK_AUTHORISATION_OPTIONS,
  optionLabel,
  type Profile,
} from "./profile";

export type AnswerKind = "fact" | "starting_point" | "yours_alone";

export type AnswerDraft = {
  id: string;
  question: string;
  kind: AnswerKind;
  draft: string; // may be empty when we have nothing true to say yet
  note: string;
};

export type AnswerInput = {
  profile: Profile;
  jobTitle: string;
  companyName: string;
  matchedSkills: string[];
  projectNames: string[];
  latestRole: { title: string; employer: string } | null;
};

const list = (items: string[], max = 3) => items.slice(0, max).join(", ");

export function draftAnswers(input: AnswerInput): AnswerDraft[] {
  const { profile: p, jobTitle, companyName, matchedSkills, projectNames, latestRole } = input;
  const role = jobTitle || "this role";
  const company = companyName || "your company";
  const out: AnswerDraft[] = [];

  // --- facts, from preferences only ---
  let availability = "";
  if (p.availability === "from_date" && p.available_from) {
    availability = `I am available to start from ${p.available_from}.`;
  } else if (p.availability && p.availability !== "from_date") {
    availability = `${optionLabel(AVAILABILITY_OPTIONS, p.availability)}.`;
  }
  out.push({
    id: "availability",
    question: "When are you available to start?",
    kind: "fact",
    draft: availability,
    note: availability ? "From your job preferences." : "Set your availability under Profile → Job preferences.",
  });

  const arrangement = optionLabel(WORK_ARRANGEMENT_OPTIONS, p.work_arrangement);
  const locations = p.preferred_locations?.trim();
  const where =
    arrangement || locations
      ? `${arrangement ? `Work arrangement: ${arrangement}. ` : ""}${locations ? `Preferred locations: ${locations}.` : ""}`.trim()
      : "";
  out.push({
    id: "location",
    question: "What are your location and work-arrangement preferences?",
    kind: "fact",
    draft: where,
    note: where ? "From your job preferences." : "Set these under Profile → Job preferences.",
  });

  const auth = optionLabel(WORK_AUTHORISATION_OPTIONS, p.work_authorisation);
  const authDraft =
    p.work_authorisation && p.work_authorisation !== "prefer_not_to_say" && auth
      ? `${auth}.`
      : "";
  out.push({
    id: "authorisation",
    question: "Do you have the right to work in South Africa?",
    kind: "fact",
    draft: authDraft,
    note: authDraft
      ? "From your job preferences."
      : p.work_authorisation === "prefer_not_to_say"
        ? "You chose not to say. Answer this yourself if the employer asks."
        : "Set this under Profile → Job preferences.",
  });

  // --- starting points, built from real profile data ---
  const skillBit = matchedSkills.length ? ` The role's use of ${list(matchedSkills)} matches skills I have.` : "";
  out.push({
    id: "why-role",
    question: `Why are you interested in the ${role} position?`,
    kind: "starting_point",
    draft: `I'm looking for ${p.target_role ? `a ${p.target_role} role` : "a role in IT"} and ${role} fits that direction.${skillBit} [Add one specific thing about the work that appeals to you.]`,
    note: "A starting point. Replace the bracketed part and use your own words.",
  });

  out.push({
    id: "why-company",
    question: `Why do you want to work at ${company}?`,
    kind: "starting_point",
    draft: `[Say something specific you learned about ${company}: a product, its mission or its tech.] I'd like to contribute to that and grow as ${p.target_role ? `a ${p.target_role}` : "an IT professional"}.`,
    note: "We don't know anything about the company, so this one needs your research.",
  });

  const evidence = projectNames.length
    ? `Examples include my projects: ${list(projectNames)}.`
    : latestRole
      ? `For example, in my work as ${latestRole.title} at ${latestRole.employer}.`
      : "";
  out.push({
    id: "strengths",
    question: "What are your key strengths?",
    kind: "starting_point",
    draft: matchedSkills.length
      ? `My main technical strengths for this role are ${list(matchedSkills, 5)}. ${evidence} [Add a personal strength, with a real example.]`.trim()
      : `${evidence} [Describe two real strengths and an example of each.]`.trim(),
    note: "Skills come from your profile. Add a real example before using it.",
  });

  out.push({
    id: "about-me",
    question: "Tell us about yourself.",
    kind: "starting_point",
    draft: p.summary?.trim()
      ? p.summary.trim()
      : "[Your profile summary is empty. Write two or three sentences about where you are now and what you're aiming for.]",
    note: p.summary?.trim() ? "Uses your profile summary." : "Add a summary to your profile first.",
  });

  // --- never drafted ---
  out.push({
    id: "salary",
    question: "What are your salary expectations?",
    kind: "yours_alone",
    draft: "",
    note: "Not drafted: research market rates for junior roles in your city and decide your own range.",
  });

  return out;
}
