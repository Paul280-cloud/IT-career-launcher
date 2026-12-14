import { supabase } from "./supabase";

export type OriginalCv = { profile_id: string; file_name: string | null; content: string; saved_at: string };

export async function getOriginalCv(profileId: string): Promise<OriginalCv | null> {
  const { data, error } = await supabase.from("original_cvs").select("*").eq("profile_id", profileId).maybeSingle();
  if (error) throw error;
  return (data as OriginalCv | null) ?? null;
}

// Replaces any earlier copy. Only called after the user ticks the consent box.
export async function saveOriginalCv(profileId: string, fileName: string, content: string): Promise<void> {
  const { error } = await supabase
    .from("original_cvs")
    .upsert({ profile_id: profileId, file_name: fileName, content, saved_at: new Date().toISOString() });
  if (error) throw error;
}

export async function deleteOriginalCv(profileId: string): Promise<void> {
  const { error } = await supabase.from("original_cvs").delete().eq("profile_id", profileId);
  if (error) throw error;
}
