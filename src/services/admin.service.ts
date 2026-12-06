import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  createModelRepo,
  listAllModelsRepo,
  updateModelRepo,
} from "@/repositories/model.repository";
import {
  listProfilesRepo,
  updateProfileRepo,
} from "@/repositories/profile.repository";
import type { ModelCategory, UserRole } from "@/types/database";

export async function listAdminUsersService() {
  return listProfilesRepo();
}

export async function inviteUserService(input: {
  email: string;
  fullName?: string;
  role: UserRole;
  mode?: "invite" | "link" | "password";
  password?: string;
  origin?: string;
}) {
  const admin = createSupabaseAdminClient();
  const baseUrl = (
    input.origin ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const fullName = input.fullName?.trim() || input.email.split("@")[0];
  const mode = input.mode ?? "invite";

  if (mode === "password") {
    if (!input.password || input.password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        role: input.role,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    return { user: data.user, actionLink: null, mode };
  }

  if (mode === "link") {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "invite",
      email: input.email,
      options: {
        redirectTo: `${baseUrl}/invite`,
        data: {
          full_name: fullName,
          role: input.role,
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    return {
      user: data.user,
      actionLink: data.properties?.action_link ?? null,
      mode,
    };
  }

  const { data, error } = await admin.auth.admin.inviteUserByEmail(
    input.email,
    {
      redirectTo: `${baseUrl}/invite`,
      data: {
        full_name: fullName,
        role: input.role,
      },
    }
  );

  if (error) {
    throw new Error(error.message);
  }

  return { user: data.user, actionLink: null, mode };
}

export async function deleteAdminUserService(
  targetUserId: string,
  actorUserId: string
): Promise<void> {
  if (targetUserId === actorUserId) {
    throw new Error("You cannot delete your own admin account.");
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(targetUserId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function updateAdminUserService(
  targetUserId: string,
  actorUserId: string,
  updates: { role?: UserRole; isActive?: boolean }
) {
  if (targetUserId === actorUserId) {
    if (updates.isActive === false) {
      throw new Error("You cannot deactivate your own admin account.");
    }
    if (updates.role && updates.role !== "admin") {
      throw new Error("You cannot demote your own admin role.");
    }
  }

  return updateProfileRepo(targetUserId, {
    ...(updates.role !== undefined ? { role: updates.role } : {}),
    ...(updates.isActive !== undefined ? { is_active: updates.isActive } : {}),
  });
}

export async function listAdminModelsService() {
  return listAllModelsRepo();
}

export async function createAdminModelService(input: {
  slug: string;
  displayName: string;
  provider: string;
  category: ModelCategory;
  kieModelId: string;
  supportsStartFrame: boolean;
  supportsEndFrame: boolean;
  supportsIngredients: boolean;
  supportsAudioVo: boolean;
  maxAudioSeconds?: number | null;
  allowedAspectRatios: string[];
  allowedDurations: number[];
  allowedResolutions: string[];
  defaultResolution?: string;
  supportsSound: boolean;
  maxBatchSize: number;
  audioRequired: boolean;
  requiresSourceVideo: boolean;
  isEnabled: boolean;
  sortOrder: number;
}) {
  const durationMode =
    input.category === "lip_sync"
      ? "matches_audio"
      : input.allowedDurations.length > 0
        ? "fixed_buckets"
        : "none";

  return createModelRepo({
    slug: input.slug,
    display_name: input.displayName,
    provider: input.provider,
    category: input.category,
    kie_model_id: input.kieModelId,
    supports_start_frame: input.supportsStartFrame,
    supports_end_frame: input.supportsEndFrame,
    supports_ingredients: input.supportsIngredients,
    supports_audio_vo: input.supportsAudioVo,
    max_audio_seconds: input.maxAudioSeconds ?? null,
    allowed_aspect_ratios: input.allowedAspectRatios,
    allowed_durations: input.allowedDurations,
    default_params: {
      duration_mode: durationMode,
      default_aspect_ratio: input.allowedAspectRatios[0] ?? "9:16",
      ...(input.allowedDurations[0]
        ? { default_duration: input.allowedDurations[0] }
        : {}),
      ...(input.allowedResolutions.length > 0
        ? {
            allowed_resolutions: input.allowedResolutions,
            default_resolution:
              input.defaultResolution || input.allowedResolutions[0],
          }
        : {}),
      ...(input.supportsSound ? { supports_sound: true } : {}),
      ...(input.category === "image"
        ? { max_batch_size: input.maxBatchSize }
        : {}),
      ...(input.audioRequired ? { audio_required: true } : {}),
      ...(input.requiresSourceVideo ? { requires_source_video: true } : {}),
    },
    is_enabled: input.isEnabled,
    sort_order: input.sortOrder,
  });
}

export async function updateAdminModelService(
  id: string,
  input: {
    displayName?: string;
    provider?: string;
    kieModelId?: string;
    supportsStartFrame?: boolean;
    supportsEndFrame?: boolean;
    supportsIngredients?: boolean;
    supportsAudioVo?: boolean;
    maxAudioSeconds?: number | null;
    allowedAspectRatios?: string[];
    allowedDurations?: number[];
    defaultParams?: Record<string, unknown>;
    isEnabled?: boolean;
    sortOrder?: number;
  }
) {
  return updateModelRepo(id, {
    ...(input.displayName !== undefined
      ? { display_name: input.displayName }
      : {}),
    ...(input.provider !== undefined ? { provider: input.provider } : {}),
    ...(input.kieModelId !== undefined
      ? { kie_model_id: input.kieModelId }
      : {}),
    ...(input.supportsStartFrame !== undefined
      ? { supports_start_frame: input.supportsStartFrame }
      : {}),
    ...(input.supportsEndFrame !== undefined
      ? { supports_end_frame: input.supportsEndFrame }
      : {}),
    ...(input.supportsIngredients !== undefined
      ? { supports_ingredients: input.supportsIngredients }
      : {}),
    ...(input.supportsAudioVo !== undefined
      ? { supports_audio_vo: input.supportsAudioVo }
      : {}),
    ...(input.maxAudioSeconds !== undefined
      ? { max_audio_seconds: input.maxAudioSeconds }
      : {}),
    ...(input.allowedAspectRatios !== undefined
      ? { allowed_aspect_ratios: input.allowedAspectRatios }
      : {}),
    ...(input.allowedDurations !== undefined
      ? { allowed_durations: input.allowedDurations }
      : {}),
    ...(input.defaultParams !== undefined
      ? { default_params: input.defaultParams }
      : {}),
    ...(input.isEnabled !== undefined ? { is_enabled: input.isEnabled } : {}),
    ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
  });
}

export interface UsageDashboardData {
  summary: {
    totalGenerations: number;
    completedCount: number;
    failedCount: number;
    totalCreditsUsed: number;
  };
  byProject: Array<{
    projectId: string;
    projectTitle: string;
    totalJobs: number;
    creditsUsed: number;
  }>;
  byUser: Array<{
    userId: string;
    userLabel: string;
    totalJobs: number;
    creditsUsed: number;
  }>;
  failedLogs: Array<{
    id: string;
    projectTitle: string;
    modelName: string;
    prompt: string;
    errorMessage: string;
    createdAt: string;
  }>;
}

export async function getAdminUsageDashboardService(): Promise<UsageDashboardData> {
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("generations")
    .select(
      `
      id,
      project_id,
      user_id,
      prompt,
      status,
      credits_used,
      error_message,
      created_at,
      project:projects!generations_project_id_fkey (id, title),
      profile:profiles!generations_user_id_fkey (id, email, full_name),
      model:ai_models!generations_model_id_fkey (id, display_name)
    `
    )
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    throw new Error(`Failed to load usage logs: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as Array<{
    id: string;
    project_id: string;
    user_id: string;
    prompt: string;
    status: string;
    credits_used: number | null;
    error_message: string | null;
    created_at: string;
    project: { id: string; title: string } | null;
    profile: { id: string; email: string; full_name: string | null } | null;
    model: { id: string; display_name: string } | null;
  }>;

  let completedCount = 0;
  let failedCount = 0;
  let totalCreditsUsed = 0;

  const projectMap = new Map<
    string,
    { projectId: string; projectTitle: string; totalJobs: number; creditsUsed: number }
  >();
  const userMap = new Map<
    string,
    { userId: string; userLabel: string; totalJobs: number; creditsUsed: number }
  >();
  const failedLogs: UsageDashboardData["failedLogs"] = [];

  for (const row of rows) {
    if (row.status === "completed") completedCount++;
    if (row.status === "failed") {
      failedCount++;
      if (failedLogs.length < 30) {
        failedLogs.push({
          id: row.id,
          projectTitle: row.project?.title ?? "Deleted Project",
          modelName: row.model?.display_name ?? "Unknown Model",
          prompt: row.prompt || "(No prompt)",
          errorMessage: row.error_message || "Unknown failure",
          createdAt: row.created_at,
        });
      }
    }

    const credits = row.credits_used ?? 0;
    totalCreditsUsed += credits;

    const pEntry = projectMap.get(row.project_id) ?? {
      projectId: row.project_id,
      projectTitle: row.project?.title ?? "Untitled Project",
      totalJobs: 0,
      creditsUsed: 0,
    };
    pEntry.totalJobs += 1;
    pEntry.creditsUsed += credits;
    projectMap.set(row.project_id, pEntry);

    const uEntry = userMap.get(row.user_id) ?? {
      userId: row.user_id,
      userLabel: row.profile?.full_name || row.profile?.email || "Editor",
      totalJobs: 0,
      creditsUsed: 0,
    };
    uEntry.totalJobs += 1;
    uEntry.creditsUsed += credits;
    userMap.set(row.user_id, uEntry);
  }

  return {
    summary: {
      totalGenerations: rows.length,
      completedCount,
      failedCount,
      totalCreditsUsed: Number(totalCreditsUsed.toFixed(2)),
    },
    byProject: Array.from(projectMap.values()).sort(
      (a, b) => b.totalJobs - a.totalJobs
    ),
    byUser: Array.from(userMap.values()).sort(
      (a, b) => b.totalJobs - a.totalJobs
    ),
    failedLogs,
  };
}
