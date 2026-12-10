// Input checks run before anything is written to the database, so bad data fails
// with a readable message instead of a database error (or worse, saving silently).

export function validateUrl(value: string | null | undefined, label: string): void {
  const v = (value ?? "").trim();
  if (!v) return;
  let parsed: URL;
  try {
    parsed = new URL(v);
  } catch {
    throw new Error(`${label} must be a full web address starting with https://`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`${label} must start with http:// or https://`);
  }
}

export function validateDateOrder(
  start: string | null | undefined,
  end: string | null | undefined,
  isCurrent: boolean | undefined
): void {
  if (isCurrent || !start || !end) return;
  if (end < start) {
    throw new Error("The end date can't be before the start date.");
  }
}

export function validateRequired(value: string | null | undefined, label: string): void {
  if (!(value ?? "").trim()) {
    throw new Error(`${label} is required.`);
  }
}

export function isDuplicateName(
  existing: string[],
  candidate: string,
  ignore?: string
): boolean {
  const norm = (s: string) => s.trim().toLowerCase();
  const target = norm(candidate);
  return existing.some((e) => norm(e) === target && (ignore === undefined || norm(ignore) !== target));
}
