import { supabase } from "./supabase";
import type { Job } from "./jobs";

export const APPLICATION_STATUSES = [
  "saved",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  saved: "Preparing",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export type ResponseOutcome = "interview" | "offer" | "rejected" | "no_reply";

export type Application = {
  id: string;
  profile_id: string;
  job_id: string;
  cv_id: string | null;
  status: ApplicationStatus;
  applied_at: string | null;
  interview_at: string | null;
  reference_number: string | null;
  notes: string | null;
  reached_interview: boolean;
  checklist: Record<string, unknown>;
  approved_at: string | null;
  first_response_at: string | null;
  response_outcome: ResponseOutcome | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationWithJob = Application & {
  jobs: { title: string; company_name: string; category: string | null; raw_description: string } | null;
};

export type ApplicationEvent = {
  id: string;
  application_id: string;
  from_status: ApplicationStatus | null;
  to_status: ApplicationStatus;
  created_at: string;
};

export type ApplicationPatch = Partial<
  Pick<Application, "status" | "applied_at" | "interview_at" | "reference_number" | "notes" | "cv_id" | "checklist" | "approved_at" | "first_response_at" | "response_outcome">
>;

const INTERVIEW_STATUSES: ApplicationStatus[] = ["interviewing", "offer"];
const REPLY_OUTCOME: Partial<Record<ApplicationStatus, ResponseOutcome>> = { interviewing: "interview", offer: "offer", rejected: "rejected" };

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Works out the database changes for a patch, including the automatic parts:
// stamping the applied date and remembering that an interview happened.
export function buildUpdate(
  app: Pick<Application, "status" | "applied_at" | "reached_interview"> & Partial<Pick<Application, "first_response_at" | "response_outcome">>,
  patch: ApplicationPatch,
  today: string = todayIso()
): Record<string, unknown> {
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const [key, value] of Object.entries(patch)) {
    update[key] = value === "" ? null : value;
  }
  if (patch.status && patch.status !== app.status) {
    if (INTERVIEW_STATUSES.includes(patch.status)) update.reached_interview = true;
    if (patch.status === "applied" && !app.applied_at && patch.applied_at === undefined) {
      update.applied_at = today;
    }
    // The first reply from the employer is remembered once, so later changes (for example a
    // rejection after an interview) don't overwrite when and how they first replied.
    const outcome = REPLY_OUTCOME[patch.status];
    if (outcome && !app.response_outcome && patch.response_outcome === undefined) {
      update.response_outcome = outcome;
      if (!app.first_response_at && patch.first_response_at === undefined) update.first_response_at = today;
    }
  }
  return update;
}

export type ApplicationSummary = {
  total: number;
  byStatus: Record<ApplicationStatus, number>;
  submitted: number;
  reachedInterview: number;
  // Share of submitted applications that reached an interview, or null if none submitted.
  interviewRate: number | null;
};

export function summarise(
  apps: Array<Pick<Application, "status" | "reached_interview"> & { applied_at?: string | null }>
): ApplicationSummary {
  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<
    ApplicationStatus,
    number
  >;
  for (const a of apps) byStatus[a.status] += 1;
  // Submitted = really sent. A withdrawn application with no applied date was withdrawn before sending.
  const submitted = apps.filter((a) => a.status !== "saved" && !(a.status === "withdrawn" && a.applied_at === null)).length;
  const reachedInterview = apps.filter((a) => a.reached_interview).length;
  return {
    total: apps.length,
    byStatus,
    submitted,
    reachedInterview,
    interviewRate: submitted === 0 ? null : Math.round((reachedInterview / submitted) * 100),
  };
}

export async function listApplications(profileId: string): Promise<ApplicationWithJob[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("*, jobs(title, company_name, category, raw_description)")
    .eq("profile_id", profileId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ApplicationWithJob[];
}

export async function getApplicationForJob(jobId: string): Promise<Application | null> {
  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .eq("job_id", jobId)
    .maybeSingle();
  if (error) throw error;
  return data as Application | null;
}

export async function startTracking(profileId: string, job: Job): Promise<Application> {
  const existing = await getApplicationForJob(job.id);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("applications")
    .insert({ profile_id: profileId, job_id: job.id })
    .select()
    .single();
  if (error) throw error;

  await supabase.from("application_events").insert({
    application_id: (data as Application).id,
    profile_id: profileId,
    from_status: null,
    to_status: "saved",
  });
  return data as Application;
}

export async function updateApplication(
  app: Application,
  patch: ApplicationPatch
): Promise<Application> {
  const update = buildUpdate(app, patch);
  const { data, error } = await supabase
    .from("applications")
    .update(update)
    .eq("id", app.id)
    .select()
    .single();
  if (error) throw error;

  if (patch.status && patch.status !== app.status) {
    const { error: eventError } = await supabase.from("application_events").insert({
      application_id: app.id,
      profile_id: app.profile_id,
      from_status: app.status,
      to_status: patch.status,
    });
    if (eventError) throw eventError;
  }
  return data as Application;
}

export async function listEvents(applicationId: string): Promise<ApplicationEvent[]> {
  const { data, error } = await supabase
    .from("application_events")
    .select("*")
    .eq("application_id", applicationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as ApplicationEvent[];
}

export async function deleteApplication(id: string): Promise<void> {
  const { error } = await supabase.from("applications").delete().eq("id", id);
  if (error) throw error;
}
