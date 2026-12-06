import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AiModel,
  Generation,
  GenerationMode,
  GenerationStatus,
  MediaAsset,
} from "@/types/database";

export interface GenerationJoinedRow extends Generation {
  model: Pick<
    AiModel,
    "id" | "slug" | "display_name" | "provider" | "category" | "kie_model_id"
  > | null;
  output_asset: MediaAsset | null;
  start_frame_asset: MediaAsset | null;
  end_frame_asset: MediaAsset | null;
  source_video_asset: MediaAsset | null;
  audio_asset: MediaAsset | null;
}

const GENERATION_SELECT = `
  *,
  model:ai_models!generations_model_id_fkey (
    id,
    slug,
    display_name,
    provider,
    category,
    kie_model_id
  ),
  output_asset:media_assets!generations_output_asset_id_fkey (*),
  start_frame_asset:media_assets!generations_start_frame_asset_id_fkey (*),
  end_frame_asset:media_assets!generations_end_frame_asset_id_fkey (*),
  source_video_asset:media_assets!generations_source_video_asset_id_fkey (*),
  audio_asset:media_assets!generations_audio_asset_id_fkey (*)
`;

export async function listGenerationsByProjectRepo(params: {
  projectId: string;
  filter: "all" | "image" | "video" | "pinned" | "expired" | "trash";
  includeTrashed?: boolean;
  search?: string;
  page: number;
  limit: number;
}): Promise<{ rows: GenerationJoinedRow[]; total: number }> {
  const supabase = await createSupabaseServerClient();
  const from = (params.page - 1) * params.limit;
  const to = from + params.limit - 1;

  let query = supabase
    .from("generations")
    .select(GENERATION_SELECT, { count: "exact" })
    .eq("project_id", params.projectId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.filter === "trash") {
    query = query.not("deleted_at", "is", null);
  } else if (!params.includeTrashed) {
    query = query.is("deleted_at", null);
  }

  if (params.search) {
    query = query.ilike("prompt", `%${params.search}%`);
  }

  if (params.filter === "image") {
    query = query.eq("mode", "create_image");
  } else if (params.filter === "video") {
    query = query.in("mode", [
      "frames_to_video",
      "ingredients",
      "voiceover_sync",
    ]);
  }

  const { data, error, count } = await query;

  if (error) {
    throw new Error(`Failed to list generations: ${error.message}`);
  }

  let rows = (data ?? []) as unknown as GenerationJoinedRow[];

  if (params.filter === "pinned") {
    rows = rows.filter((r) => r.output_asset?.is_pinned === true);
  } else if (params.filter === "expired") {
    rows = rows.filter((r) => {
      const a = r.output_asset;
      if (!a) return false;
      return (
        a.is_expired ||
        (!a.is_pinned &&
          a.expires_at !== null &&
          new Date(a.expires_at).getTime() <= Date.now())
      );
    });
  }

  return { rows, total: count ?? rows.length };
}

export async function getGenerationJoinedByIdRepo(
  id: string
): Promise<GenerationJoinedRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("generations")
    .select(GENERATION_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch generation: ${error.message}`);
  }

  return (data as unknown as GenerationJoinedRow | null) ?? null;
}

export async function getGenerationByIdAdminRepo(
  id: string
): Promise<Generation | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("generations")
    .select("*")
    .eq("id", id)
    .maybeSingle<Generation>();

  if (error) {
    throw new Error(`Failed to fetch generation (admin): ${error.message}`);
  }

  return data;
}

export async function getGenerationByKieTaskIdAdminRepo(
  kieTaskId: string
): Promise<Generation | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("generations")
    .select("*")
    .eq("kie_task_id", kieTaskId)
    .maybeSingle<Generation>();

  if (error) {
    throw new Error(
      `Failed to fetch generation by task ID: ${error.message}`
    );
  }

  return data;
}

export async function createGenerationRepo(input: {
  project_id: string;
  user_id: string;
  model_id: string;
  batch_id: string;
  mode: GenerationMode;
  prompt: string;
  params: Record<string, unknown>;
  start_frame_asset_id: string | null;
  end_frame_asset_id: string | null;
  source_video_asset_id: string | null;
  audio_asset_id: string | null;
}): Promise<Generation> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("generations")
    .insert({
      ...input,
      status: "queued",
    })
    .select("*")
    .single<Generation>();

  if (error || !data) {
    throw new Error(`Failed to create generation record: ${error?.message}`);
  }

  return data;
}

export async function insertGenerationIngredientsRepo(
  generationId: string,
  assetIds: string[]
): Promise<void> {
  if (assetIds.length === 0) return;

  const supabase = await createSupabaseServerClient();
  const rows = assetIds.map((assetId, idx) => ({
    generation_id: generationId,
    asset_id: assetId,
    sort_order: idx,
  }));

  const { error } = await supabase.from("generation_ingredients").insert(rows);
  if (error) {
    throw new Error(`Failed to link generation ingredients: ${error.message}`);
  }
}

export async function updateGenerationAdminRepo(
  id: string,
  updates: {
    kie_task_id?: string;
    status?: GenerationStatus;
    output_asset_id?: string | null;
    credits_used?: number | null;
    error_message?: string | null;
    completed_at?: string | null;
    deleted_at?: string | null;
    purge_after?: string | null;
  }
): Promise<Generation | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("generations")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle<Generation>();

  if (error) {
    throw new Error(`Failed to update generation: ${error.message}`);
  }

  return data;
}

export async function deleteGenerationAdminRepo(id: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("generations").delete().eq("id", id);

  if (error) {
    throw new Error(`Failed to delete generation: ${error.message}`);
  }
}
