import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Profile, UserRole } from "@/types/database";

export async function listProfilesRepo(): Promise<Profile[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to list profiles: ${error.message}`);
  }

  return (data ?? []) as Profile[];
}

export async function updateProfileRepo(
  id: string,
  updates: {
    role?: UserRole;
    is_active?: boolean;
  }
): Promise<Profile | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle<Profile>();

  if (error) {
    throw new Error(`Failed to update profile: ${error.message}`);
  }

  return data;
}
