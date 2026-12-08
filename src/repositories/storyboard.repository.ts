import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MediaAsset } from "@/types/database";

async function getDb() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return createSupabaseAdminClient();
  }
  return createSupabaseServerClient();
}

export interface StoryboardItemRow {
  id: string;
  project_id: string;
  asset_id: string;
  generation_id: string | null;
  sort_order: number;
  added_by: string | null;
  created_at: string;
  asset: MediaAsset | null;
}

export async function listStoryboardItemsRepo(
  projectId: string
): Promise<StoryboardItemRow[]> {
  const db = await getDb();
  const { data, error } = await db
    .from("project_storyboard_items")
    .select(
      `
      *,
      asset:media_assets (*)
    `
    )
    .eq("project_id", projectId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load storyboard: ${error.message}`);
  }

  return (data ?? []) as unknown as StoryboardItemRow[];
}

export async function addStoryboardItemRepo(params: {
  projectId: string;
  assetId: string;
  generationId?: string | null;
  addedBy: string;
}): Promise<StoryboardItemRow> {
  const db = await getDb();

  const { data: existing } = await db
    .from("project_storyboard_items")
    .select("*, asset:media_assets (*)")
    .eq("project_id", params.projectId)
    .eq("asset_id", params.assetId)
    .maybeSingle();

  if (existing) {
    return existing as unknown as StoryboardItemRow;
  }

  const { data: lastItem } = await db
    .from("project_storyboard_items")
    .select("sort_order")
    .eq("project_id", params.projectId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = (lastItem?.sort_order ?? -1) + 1;

  const { data: inserted, error } = await db
    .from("project_storyboard_items")
    .insert({
      project_id: params.projectId,
      asset_id: params.assetId,
      generation_id: params.generationId ?? null,
      sort_order: nextOrder,
      added_by: params.addedBy,
    })
    .select("*, asset:media_assets (*)")
    .single();

  if (error || !inserted) {
    throw new Error(
      `Failed to add to storyboard: ${error?.message ?? "unknown"}`
    );
  }

  return inserted as unknown as StoryboardItemRow;
}

export async function reorderStoryboardItemsRepo(
  projectId: string,
  orderedIds: string[]
): Promise<void> {
  const db = await getDb();
  await Promise.all(
    orderedIds.map((id, index) =>
      db
        .from("project_storyboard_items")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("project_id", projectId)
    )
  );
}

export async function removeStoryboardItemRepo(
  projectId: string,
  itemId: string
): Promise<void> {
  const db = await getDb();
  const { error } = await db
    .from("project_storyboard_items")
    .delete()
    .eq("id", itemId)
    .eq("project_id", projectId);

  if (error) {
    throw new Error(`Failed to remove storyboard item: ${error.message}`);
  }
}
