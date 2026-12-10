// A rule-based stand-in for the real AI-powered employer legitimacy check described
// in the project brief. It looks for well-known job-scam signals in the pasted job
// text and URL, and returns a GREEN / AMBER / RED rating with the specific reasons
// behind it. This is deliberately simple and transparent — every reason it gives is
// traceable to a rule below — so it's honest about being a placeholder, not a model
// of real fraud detection. Swap this out for a real AI call once an API key is added,
// keeping the same `LegitimacyResult` shape so the UI doesn't need to change.

export type LegitimacyRating = "green" | "amber" | "red";

export type LegitimacyResult = {
  rating: LegitimacyRating;
  reasons: string[];
};

const RED_FLAG_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /(registration|processing|training|starter kit|equipment)\s+fee/i,
    reason: "Mentions a fee you'd have to pay — legitimate employers never charge candidates to apply or start.",
  },
  {
    pattern: /send (us )?(your )?(bank|banking|account) details/i,
    reason: "Asks for your banking details up front, before any interview or offer.",
  },
  {
    pattern: /\bwhatsapp only\b|\btelegram only\b/i,
    reason: "Insists on WhatsApp/Telegram-only contact instead of a verifiable company email or phone line.",
  },
  {
    pattern: /no (experience|interview) (needed|required|necessary)/i,
    reason: "Promises a role with no interview or experience needed — a common scam lure.",
  },
  {
    pattern: /earn (r|\$)\s?\d{3,}.{0,20}(per day|a day|daily)/i,
    reason: "Promises an unusually high daily income for the type of role described.",
  },
];

const AMBER_FLAG_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /@(gmail|yahoo|outlook|hotmail)\.com/i,
    reason: "Contact email uses a free personal address rather than a company domain.",
  },
  {
    pattern: /apply within 24 hours|urgent(ly)? hiring|immediate start/i,
    reason: "Uses urgency language ('urgent', 'immediate start') often used to rush candidates past due diligence.",
  },
  {
    pattern: /id number|copy of id|passport number/i,
    reason: "Requests a copy of your ID or passport number very early in the process.",
  },
];

function hasCompanyWebsite(sourceUrl: string | null | undefined, text: string): boolean {
  if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) return true;
  return /https?:\/\/[\w.-]+\.[a-z]{2,}/i.test(text);
}

export function checkLegitimacy(
  jobText: string,
  companyName: string,
  sourceUrl?: string | null
): LegitimacyResult {
  const reasons: string[] = [];
  let redFlags = 0;
  let amberFlags = 0;

  for (const { pattern, reason } of RED_FLAG_PATTERNS) {
    if (pattern.test(jobText)) {
      reasons.push(reason);
      redFlags += 1;
    }
  }

  for (const { pattern, reason } of AMBER_FLAG_PATTERNS) {
    if (pattern.test(jobText)) {
      reasons.push(reason);
      amberFlags += 1;
    }
  }

  if (!companyName.trim()) {
    reasons.push("No company name was given for this posting.");
    amberFlags += 1;
  }

  if (!hasCompanyWebsite(sourceUrl, jobText)) {
    reasons.push("No verifiable company website or posting link was found.");
    amberFlags += 1;
  }

  if (redFlags > 0) {
    return { rating: "red", reasons };
  }

  if (amberFlags >= 2) {
    return { rating: "amber", reasons };
  }

  if (amberFlags === 1) {
    return { rating: "amber", reasons };
  }

  reasons.push("No common scam signals were found in the posting text.");
  return { rating: "green", reasons };
}
