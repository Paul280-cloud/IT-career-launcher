// Snapshots of the Optimiser and the before/after comparison. Scores are the same
// checklist scores the Optimiser shows, not interview probabilities.

import { supabase } from "./supabase";
import type { OptimiserResult } from "./optimiser";

export type Snapshot = {
  scores: Record<string, number | null>;
  weaknesses: string[];
};

export type OptimiserRun = Snapshot & { id: string; cv_id: string | null; created_at: string };

// Weaknesses are stored by a stable label (the text before any ":" list), so "Must-have
// skills not on your profile: A, B" stays the same weakness when the list shrinks to "A".
export function weaknessKey(text: string): string {
  const i = text.indexOf(":");
  return (i > 0 ? text.slice(0, i) : text).trim().replace(/\.$/, "");
}

export function snapshotOf(result: OptimiserResult): Snapshot {
  const scores: Record<string, number | null> = {};
  for (const s of result.scorecard) scores[s.name] = s.score;
  const keys = [
    ...result.rejectionRisks.map(weaknessKey),
    ...result.ats.checks.filter((c) => !c.pass).map((c) => `ATS check failed (${c.label})`),
  ];
  return { scores, weaknesses: [...new Set(keys)] };
}

export type RunComparison = {
  scoreChanges: Array<{ name: string; before: number | null; after: number | null; change: number | null }>;
  resolved: string[];
  stillOpen: string[];
  newlyFound: string[];
};

export function compareSnapshots(before: Snapshot, after: Snapshot): RunComparison {
  const names = [...new Set([...Object.keys(before.scores), ...Object.keys(after.scores)])];
  const scoreChanges = names.map((name) => {
    const b = before.scores[name] ?? null;
    const a = after.scores[name] ?? null;
    return { name, before: b, after: a, change: b !== null && a !== null ? a - b : null };
  });
  const prev = new Set(before.weaknesses);
  const now = new Set(after.weaknesses);
  return {
    scoreChanges,
    resolved: before.weaknesses.filter((w) => !now.has(w)),
    stillOpen: after.weaknesses.filter((w) => prev.has(w)),
    newlyFound: after.weaknesses.filter((w) => !prev.has(w)),
  };
}

export async function saveRun(profileId: string, jobId: string, cvId: string | null, snap: Snapshot): Promise<void> {
  const { error } = await supabase
    .from("optimiser_runs")
    .insert({ profile_id: profileId, job_id: jobId, cv_id: cvId, scores: snap.scores, weaknesses: snap.weaknesses });
  if (error) throw error;
}

export async function listRuns(jobId: string): Promise<OptimiserRun[]> {
  const { data, error } = await supabase
    .from("optimiser_runs")
    .select("id, cv_id, scores, weaknesses, created_at")
    .eq("job_id", jobId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data ?? []) as OptimiserRun[];
}
