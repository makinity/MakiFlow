import type { AuthenticatedContext } from "@/lib/auth";
import {
  addStoryboardItemRepo,
  listStoryboardItemsRepo,
  removeStoryboardItemRepo,
  reorderStoryboardItemsRepo,
  type StoryboardItemRow,
} from "@/repositories/storyboard.repository";
import { attachAccessUrl, type MediaAssetDTO } from "./storage.service";

export interface StoryboardItemDTO extends Omit<StoryboardItemRow, "asset"> {
  asset: MediaAssetDTO | null;
}

async function hydrateItem(row: StoryboardItemRow): Promise<StoryboardItemDTO> {
  return {
    ...row,
    asset: row.asset ? await attachAccessUrl(row.asset) : null,
  };
}

export async function listStoryboardService(
  projectId: string
): Promise<{ items: StoryboardItemDTO[]; setupRequired?: boolean }> {
  try {
    const rows = await listStoryboardItemsRepo(projectId);
    const items = await Promise.all(rows.map(hydrateItem));
    return { items };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (
      msg.includes("project_storyboard_items") ||
      msg.includes("schema cache")
    ) {
      return { items: [], setupRequired: true };
    }
    throw err;
  }
}

export async function addStoryboardItemService(
  ctx: AuthenticatedContext,
  input: { projectId: string; assetId: string; generationId?: string | null }
): Promise<StoryboardItemDTO> {
  const row = await addStoryboardItemRepo({
    projectId: input.projectId,
    assetId: input.assetId,
    generationId: input.generationId ?? null,
    addedBy: ctx.userId,
  });
  return hydrateItem(row);
}

export async function reorderStoryboardService(
  projectId: string,
  orderedIds: string[]
): Promise<void> {
  await reorderStoryboardItemsRepo(projectId, orderedIds);
}

export async function removeStoryboardItemService(
  projectId: string,
  itemId: string
): Promise<void> {
  await removeStoryboardItemRepo(projectId, itemId);
}
