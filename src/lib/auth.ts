import type { NextResponse } from "next/server";
import { cache } from "react";
import { errorResponse } from "@/lib/api-response";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: Profile;
}

export const getAuthenticatedContext = cache(
  async (): Promise<AuthenticatedContext | null> => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createSupabaseAdminClient()
      : supabase;

    let { data: profile, error: profileError } = await db
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<Profile>();

    // Backfill profile if the Supabase Auth user was created before running 0001_initial_schema.sql
    if (!profile && !profileError && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const { count } = await db
        .from("profiles")
        .select("id", { count: "exact", head: true });

      const assignedRole = (count ?? 0) === 0 ? "admin" : "editor";
      const { data: inserted, error: insertError } = await db
        .from("profiles")
        .upsert(
          {
            id: user.id,
            email: user.email ?? "",
            full_name:
              (user.user_metadata?.full_name as string | undefined) ||
              user.email?.split("@")[0] ||
              "Editor",
            role: assignedRole,
            is_active: true,
          },
          { onConflict: "id" }
        )
        .select("*")
        .single<Profile>();

      if (!insertError && inserted) {
        profile = inserted;
      } else if (insertError) {
        console.error("Failed to backfill user profile:", insertError.message);
      }
    } else if (profileError) {
      console.error("Failed to fetch user profile:", profileError.message);
    }

    if (!profile || !profile.is_active) {
      return null;
    }

    return {
      userId: user.id,
      email: user.email ?? profile.email,
      profile,
    };
  }
);

export async function requireAuth(): Promise<
  { ctx: AuthenticatedContext; error?: never } | { ctx?: never; error: NextResponse }
> {
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return { error: errorResponse("Unauthorized. Please sign in.", 401) };
  }
  return { ctx };
}

export async function requireAdmin(): Promise<
  { ctx: AuthenticatedContext; error?: never } | { ctx?: never; error: NextResponse }
> {
  const result = await requireAuth();
  if (result.error) return result;

  if (result.ctx.profile.role !== "admin") {
    return { error: errorResponse("Forbidden. Admin access required.", 403) };
  }
  return result;
}
