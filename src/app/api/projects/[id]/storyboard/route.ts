import type { NextRequest } from "next/server";
import { z } from "zod";
import { createdResponse, errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  addStoryboardItemService,
  listStoryboardService,
  removeStoryboardItemService,
  reorderStoryboardService,
} from "@/services/storyboard.service";

const uuidSchema = z.string().uuid();

const addSchema = z.object({
  assetId: z.string().uuid(),
  generationId: z.string().uuid().nullable().optional(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  try {
    const result = await listStoryboardService(id);
    return okResponse(result);
  } catch (err) {
    console.error("GET /api/projects/[id]/storyboard error:", err);
    return errorResponse("Failed to load storyboard.", 500);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  try {
    const raw = await request.json();
    const parsed = addSchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || "Invalid storyboard item.",
        400
      );
    }

    const item = await addStoryboardItemService(auth.ctx, {
      projectId: id,
      assetId: parsed.data.assetId,
      generationId: parsed.data.generationId ?? null,
    });
    return createdResponse(item, "Added to storyboard.");
  } catch (err) {
    console.error("POST /api/projects/[id]/storyboard error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to add to storyboard.",
      500
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid project ID.", 400);
  }

  try {
    const raw = await request.json();
    const parsed = reorderSchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse("Invalid reorder payload.", 400);
    }

    await reorderStoryboardService(id, parsed.data.orderedIds);
    return okResponse({ reordered: true });
  } catch (err) {
    console.error("PATCH /api/projects/[id]/storyboard error:", err);
    return errorResponse("Failed to reorder storyboard.", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const itemId = request.nextUrl.searchParams.get("itemId");

  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(itemId).success) {
    return errorResponse("Invalid project or item ID.", 400);
  }

  try {
    await removeStoryboardItemService(id, itemId!);
    return okResponse({ removed: true });
  } catch (err) {
    console.error("DELETE /api/projects/[id]/storyboard error:", err);
    return errorResponse("Failed to remove from storyboard.", 500);
  }
}
