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
  {
    pattern: /pay (for )?(your )?(own )?(training|uniform|laptop|medical|police clearance|visa|placement)|placement fee|deposit (is )?required/i,
    reason: "Asks you to pay for training, equipment, clearances or a deposit — a classic advance-fee scam.",
  },
  {
    pattern: /gift cards?|crypto(currency)? (investment|payment)|bitcoin|forex trading/i,
    reason: "Mentions gift cards, crypto or trading payments, which have no place in a genuine IT hiring process.",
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
    pattern: /interview(s)? (will be |is |are )?(conducted |held )?(via|on|through) (whatsapp|telegram|google chat|hangouts|text)/i,
    reason: "Says the interview will be done by chat app or text instead of a call or video meeting with named people.",
  },
  {
    pattern: /guaranteed (job|income|placement|salary)|100% (job )?guarantee/i,
    reason: "Guarantees a job or income, which genuine employers cannot do.",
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


// ---- Employer checks that need no paid service -------------------------------------
// These compare what the posting says about itself (company name, link, contact email).
// They cannot prove a company exists; they flag mismatches for you to check yourself.

const FREE_MAIL = /^(gmail|yahoo|outlook|hotmail|live|icloud|proton(mail)?|webmail|telkomsa|mweb)\./i;
const URL_SHORTENERS = /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rb\.gy|shorturl\.at)$/i;
const CHAT_OR_SOCIAL = /(^|\.)(wa\.me|whatsapp\.com|t\.me|telegram\.me|facebook\.com|fb\.com|instagram\.com|gumtree\.co\.za|olx\.co\.za)$/i;
const KNOWN_BOARDS =
  /(^|\.)(linkedin\.com|indeed\.com|pnet\.co\.za|careers24\.com|careerjunction\.co\.za|glassdoor\.com|jobmail\.co\.za|adzuna\.co\.za|offerzen\.com|greenhouse\.io|lever\.co|workable\.com|smartrecruiters\.com|bamboohr\.com)$/i;
const COMPANY_NOISE = new Set([
  "pty", "ltd", "limited", "inc", "corp", "corporation", "company", "co", "group", "holdings",
  "solutions", "technologies", "technology", "tech", "services", "sa", "za", "the", "and", "africa",
]);

export function extractEmailDomains(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)) out.add(m[1].toLowerCase());
  return [...out];
}

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function domainMatchesCompany(domain: string, companyName: string): boolean {
  const tokens = companyName
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !COMPANY_NOISE.has(t));
  if (tokens.length === 0) return true; // nothing meaningful to compare
  const flat = domain.replace(/[^a-z0-9]/g, "");
  const joined = tokens.join("");
  return tokens.some((t) => flat.includes(t)) || flat.includes(joined);
}

function employerChecks(
  jobText: string,
  companyName: string,
  sourceUrl: string | null | undefined
): { reasons: string[]; amber: number; goodSigns: string[] } {
  const reasons: string[] = [];
  const goodSigns: string[] = [];
  let amber = 0;
  const company = companyName.trim();

  const domains = extractEmailDomains(jobText);
  const workDomains = domains.filter((d) => !FREE_MAIL.test(d));
  if (company && workDomains.length > 0) {
    if (workDomains.some((d) => domainMatchesCompany(d, company))) {
      goodSigns.push(`Contact email domain (${workDomains[0]}) matches the company name.`);
    } else {
      reasons.push(
        `The contact email domain (${workDomains[0]}) doesn't match "${company}". Recruitment agencies do this legitimately, so check who the agency is.`
      );
      amber += 1;
    }
  }

  const host = hostOf(sourceUrl);
  if (host) {
    if (URL_SHORTENERS.test(host)) {
      reasons.push("The link is a URL shortener, which hides where it really goes.");
      amber += 1;
    } else if (CHAT_OR_SOCIAL.test(host)) {
      reasons.push(`The posting comes from ${host}, a chat, social or classifieds site anyone can post to.`);
      amber += 1;
    } else if (KNOWN_BOARDS.test(host)) {
      goodSigns.push(`Posted on a known job board (${host}). Boards still carry some scams, so verify the employer.`);
    } else if (company && domainMatchesCompany(host, company)) {
      goodSigns.push(`The link's website (${host}) matches the company name.`);
    } else if (company) {
      reasons.push(`The link's website (${host}) doesn't match "${company}". It may be an agency or a different business.`);
      amber += 1;
    }
    if (sourceUrl && /^http:\/\//i.test(sourceUrl)) {
      reasons.push("The link isn't secure (http, not https).");
      amber += 1;
    }
  }

  if (/https?:\/\/(bit\.ly|tinyurl\.com|t\.co|goo\.gl|ow\.ly|is\.gd|cutt\.ly|rb\.gy)\//i.test(jobText)) {
    reasons.push("The posting text contains a shortened link that hides its destination.");
    amber += 1;
  }

  return { reasons, amber, goodSigns };
}

// Things only you can check. Shown next to the rating in the app.
export const VERIFICATION_STEPS = [
  "Search the company name plus \"scam\" or \"reviews\", and look for a LinkedIn company page with real employees.",
  "Find the company's own website yourself (don't use links in the posting) and check the job is listed on its careers page.",
  "Look the company up in the CIPC business register (cipc.co.za) and check it has existed for a while.",
  "Call the company's published switchboard number, not a number from the posting, and ask if the role exists.",
  "Never pay anything, and share your ID or banking details only after a formal written offer you have verified.",
];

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

  const employer = employerChecks(jobText, companyName, sourceUrl);
  reasons.push(...employer.reasons);
  amberFlags += employer.amber;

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
  reasons.push(...employer.goodSigns);
  return { rating: "green", reasons };
}
