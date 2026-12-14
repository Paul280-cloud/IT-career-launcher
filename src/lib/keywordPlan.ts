// Tells the candidate where each job keyword belongs on their CV, using only what is
// really on their profile. A keyword that isn't on the profile is never "added": the
// advice is to add it only if it's true, or to learn it first.

import { termAppearsIn } from "./fitScore";
import { findEvidence } from "./interviewPrep";

export type KeywordKind = "essential" | "preferred" | "general";
export type KeywordState = "on_cv" | "add_to_skills" | "add_to_experience" | "related_on_profile" | "not_on_profile";

export type KeywordAdvice = {
  term: string;
  kind: KeywordKind;
  state: KeywordState;
  advice: string;
  snippet: string | null;
};

const STOP = new Set(["and", "the", "for", "with", "skills", "skill", "knowledge", "experience", "basic", "strong", "good"]);

// Words of 4+ letters, reduced to a 5-letter stem so "troubleshooting" and "troubleshoot" match.
function stems(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5));
}

// Finds a profile line that uses the same words as a multi-word keyword, in any order or form.
function findRelated(term: string, items: string[]): string | null {
  const need = [...new Set(stems(term))];
  if (need.length === 0) return null;
  for (const item of items) {
    const have = new Set(stems(item));
    const hits = need.filter((n) => have.has(n)).length;
    // Up to 2 words must all match; with 3 or more, about two thirds is enough.
    const enough = need.length <= 2 ? hits === need.length : hits / need.length >= 0.66;
    if (enough) return item.length > 160 ? `${item.slice(0, 157)}…` : item;
  }
  return null;
}

export function planKeywords(input: {
  keywords: Array<{ term: string; kind: KeywordKind }>;
  cvText: string;
  skills: string[];
  evidenceItems: string[];
}): KeywordAdvice[] {
  const { keywords, cvText, skills, evidenceItems } = input;
  const rank: Record<KeywordKind, number> = { essential: 0, preferred: 1, general: 2 };

  const out = keywords.map((k): KeywordAdvice => {
    const term = k.term;
    if (cvText && termAppearsIn(term, cvText)) {
      return { term, kind: k.kind, state: "on_cv", advice: "Already on your CV.", snippet: null };
    }
    if (skills.some((s) => termAppearsIn(term, s) || termAppearsIn(s, term))) {
      return {
        term, kind: k.kind, state: "add_to_skills", snippet: null,
        advice: "It's on your profile but missing from this CV. Add it to your Skills line, or regenerate the CV.",
      };
    }
    const evidence = findEvidence(term, evidenceItems, 1);
    if (evidence.length > 0) {
      return {
        term, kind: k.kind, state: "add_to_experience", snippet: evidence[0],
        advice: "Your experience mentions it but this CV doesn't. Use the term itself in the matching job or project bullet.",
      };
    }
    const related = findRelated(term, evidenceItems);
    if (related) {
      return {
        term, kind: k.kind, state: "related_on_profile", snippet: related,
        advice: "Your profile covers something similar in different words. If it is accurate, use the posting's wording in that bullet.",
      };
    }
    return {
      term, kind: k.kind, state: "not_on_profile", snippet: null,
      advice: "No matching wording found in your profile text. If you have done this, add it to your profile first. If you have not, learn it before listing it.",
    };
  });

  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}
