import type { LegitimacyRating } from "../lib/legitimacyCheck";

const LABELS: Record<LegitimacyRating, string> = {
  green: "Looks legitimate",
  amber: "Worth a closer look",
  red: "Likely a scam",
};

const STYLES: Record<LegitimacyRating, string> = {
  green: "bg-green-100 text-green-800 border-green-300 dark:bg-green-900/40 dark:text-green-200 dark:border-green-700",
  amber: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700",
  red: "bg-red-100 text-red-800 border-red-300 dark:bg-red-900/40 dark:text-red-200 dark:border-red-700",
};

export function LegitimacyBadge({ rating }: { rating: LegitimacyRating | null }) {
  if (!rating) {
    return (
      <span className="inline-flex items-center rounded-full border border-line bg-surface-container px-2.5 py-0.5 text-xs font-semibold text-on-surface-variant">
        Not checked
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STYLES[rating]}`}
    >
      {LABELS[rating]}
    </span>
  );
}
