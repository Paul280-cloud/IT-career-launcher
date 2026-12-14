// Compares the CV a user imported with a tailored CV for one job. It only counts how many
// of the job's keywords each version contains and how long each is. It does not judge
// quality, and it is not a prediction of any hiring result.

import { termAppearsIn } from "./fitScore";

export type KeywordComparison = {
  term: string;
  inOriginal: boolean;
  inTailored: boolean;
};

export type CvComparison = {
  keywords: KeywordComparison[];
  added: string[]; // in tailored, not in original
  lost: string[]; // in original, not in tailored
  missingInBoth: string[];
  originalCount: number;
  tailoredCount: number;
  originalWords: number;
  tailoredWords: number;
};

function words(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function compareCvs(original: string, tailored: string, terms: string[]): CvComparison {
  const seen = new Set<string>();
  const unique = terms
    .map((t) => t.trim())
    .filter((t) => {
      const key = t.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const keywords = unique.map((term) => ({
    term,
    inOriginal: termAppearsIn(term, original),
    inTailored: termAppearsIn(term, tailored),
  }));
  return {
    keywords,
    added: keywords.filter((k) => k.inTailored && !k.inOriginal).map((k) => k.term),
    lost: keywords.filter((k) => k.inOriginal && !k.inTailored).map((k) => k.term),
    missingInBoth: keywords.filter((k) => !k.inOriginal && !k.inTailored).map((k) => k.term),
    originalCount: keywords.filter((k) => k.inOriginal).length,
    tailoredCount: keywords.filter((k) => k.inTailored).length,
    originalWords: words(original),
    tailoredWords: words(tailored),
  };
}
