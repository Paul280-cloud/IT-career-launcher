import { supabase } from "./supabase";

export type ImportedJob = {
  title: string;
  company: string;
  location: string;
  closing: string;
  description: string;
  source: "json-ld" | "page";
  finalUrl: string;
};

export class JobImportError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = "JobImportError";
    this.code = code;
  }
}

export function isImportedJob(v: unknown): v is ImportedJob {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.title === "string" && typeof o.description === "string" && typeof o.finalUrl === "string";
}

// Asks the server to read one public job page. Never signs in or works around blocks;
// when a page can't be read the message tells the user to paste the text.
export async function importJobFromUrl(url: string): Promise<ImportedJob> {
  const { data, error } = await supabase.functions.invoke("fetch-job-page", { body: { url } });
  if (error) {
    let message = "Couldn't read that link. Paste the job text instead.";
    let code = "network";
    const ctx = (error as { context?: unknown }).context;
    if (typeof Response !== "undefined" && ctx instanceof Response) {
      try {
        const body = await ctx.clone().json();
        if (typeof body?.error === "string") message = body.error;
        if (typeof body?.code === "string") code = body.code;
      } catch {
        /* no readable body */
      }
    }
    throw new JobImportError(message, code);
  }
  if (!isImportedJob(data)) throw new JobImportError("The link reader sent an unexpected reply. Paste the job text instead.", "unknown");
  return data;
}
