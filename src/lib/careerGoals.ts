import { supabase } from "./supabase";

export type GoalStatus = "todo" | "learning" | "done";

export type CareerGoal = {
  id: string;
  profile_id: string;
  skill: string;
  status: GoalStatus;
  target_date: string | null;
  resource_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  todo: "To do",
  learning: "Learning",
  done: "Done",
};

export function normaliseSkill(skill: string): string {
  return skill.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function listGoals(profileId: string): Promise<CareerGoal[]> {
  const { data, error } = await supabase
    .from("career_goals")
    .select("*")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as CareerGoal[];
}

// Adds a goal, or returns the existing one if the skill is already a goal.
export async function addGoal(profileId: string, skill: string, resourceId: string | null): Promise<CareerGoal> {
  const name = normaliseSkill(skill);
  if (!name) throw new Error("Enter a skill name.");
  const { data, error } = await supabase
    .from("career_goals")
    .upsert({ profile_id: profileId, skill: name, resource_id: resourceId }, { onConflict: "profile_id,skill", ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (error) throw error;
  if (data) return data as CareerGoal;
  const { data: existing, error: e2 } = await supabase
    .from("career_goals")
    .select("*")
    .eq("profile_id", profileId)
    .eq("skill", name)
    .single();
  if (e2) throw e2;
  return existing as CareerGoal;
}

export async function updateGoal(
  id: string,
  patch: Partial<Pick<CareerGoal, "status" | "target_date" | "notes" | "resource_id">>
): Promise<void> {
  const { error } = await supabase
    .from("career_goals")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteGoal(id: string): Promise<void> {
  const { error } = await supabase.from("career_goals").delete().eq("id", id);
  if (error) throw error;
}

export function groupGoals(goals: CareerGoal[]): Record<GoalStatus, CareerGoal[]> {
  return {
    todo: goals.filter((g) => g.status === "todo"),
    learning: goals.filter((g) => g.status === "learning"),
    done: goals.filter((g) => g.status === "done"),
  };
}

// A goal that is past its target date and not finished.
export function isOverdue(goal: Pick<CareerGoal, "status" | "target_date">, today: string): boolean {
  return goal.status !== "done" && !!goal.target_date && goal.target_date < today;
}
