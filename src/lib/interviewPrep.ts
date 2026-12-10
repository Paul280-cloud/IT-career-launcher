// Rule-based interview preparation. Questions come from the job's detected skills and
// the evidence shown comes only from the candidate's own profile text. It never writes
// answers for you and never claims experience you haven't entered.

export type PrepQuestion = {
  question: string;
  category: "Opening" | "Skill you have" | "Skill to be honest about" | "Behavioural" | "Closing";
  evidence: string[]; // lines from the profile that back an answer (may be empty)
  tip: string;
};

export type PrepInput = {
  jobTitle: string;
  companyName: string;
  matchedSkills: string[];
  missingSkills: string[];
  // Free-text profile items to search for evidence, e.g. "Intern at Acme: built dashboards".
  profileItems: string[];
};

export function findEvidence(skill: string, items: string[], max = 2): string[] {
  const s = skill.toLowerCase();
  const out: string[] = [];
  for (const item of items) {
    if (item.toLowerCase().includes(s)) {
      out.push(item.length > 160 ? `${item.slice(0, 157)}…` : item);
      if (out.length >= max) break;
    }
  }
  return out;
}

export function buildInterviewPrep(input: PrepInput): PrepQuestion[] {
  const { jobTitle, companyName, matchedSkills, missingSkills, profileItems } = input;
  const role = jobTitle || "this role";
  const company = companyName || "this company";
  const qs: PrepQuestion[] = [];

  qs.push({
    question: "Tell me about yourself.",
    category: "Opening",
    evidence: [],
    tip: `Keep it to about a minute: where you are now (studies or work), one or two real things you've built or done, and why ${role} is the next step.`,
  });
  qs.push({
    question: `Why do you want to work at ${company}, and in this role?`,
    category: "Opening",
    evidence: [],
    tip: "Read the company's website and the posting first. Name one specific thing about them or the work that genuinely interests you.",
  });

  for (const skill of matchedSkills.slice(0, 5)) {
    const evidence = findEvidence(skill, profileItems);
    qs.push({
      question: `Tell me about your experience with ${skill}.`,
      category: "Skill you have",
      evidence,
      tip: evidence.length
        ? "Pick one example from your profile (below). Say what the problem was, what you did, and what happened."
        : `${skill} is in your profile but not tied to a project or job. Prepare a concrete example before the interview, or be upfront about how you've used it (e.g. coursework).`,
    });
  }

  for (const skill of missingSkills.slice(0, 3)) {
    qs.push({
      question: `This role uses ${skill}. How would you get up to speed?`,
      category: "Skill to be honest about",
      evidence: [],
      tip: `${skill} isn't on your profile, so don't claim it. Say so plainly, then describe how you've picked up similar tools quickly and what you'd do first to learn it.`,
    });
  }

  qs.push(
    {
      question: "Describe a difficult problem you solved and how.",
      category: "Behavioural",
      evidence: [],
      tip: "Use STAR: Situation, Task, Action, Result. Choose a real project or study example and be clear about your own part.",
    },
    {
      question: "Tell me about a time you worked in a team or received feedback.",
      category: "Behavioural",
      evidence: [],
      tip: "Real examples only: group projects, internships or open-source count. Show what you changed after the feedback.",
    },
    {
      question: "Do you have any questions for us?",
      category: "Closing",
      evidence: [],
      tip: "Prepare two or three: what a good first three months looks like, how the team works, and how you'd be supported as a junior.",
    }
  );

  return qs;
}
