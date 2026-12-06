import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { syncGenerationStatusService } from "@/services/generation.service";

const uuidParamSchema = z.string().uuid("Invalid generation ID.");

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid generation ID.", 400);
  }

  try {
    const updated = await syncGenerationStatusService(id);
    if (!updated) {
      return errorResponse("Generation not found.", 404);
    }
    return okResponse(updated, "Generation status synced.");
  } catch (err) {
    console.error("POST /api/generations/[id]/sync error:", err);
    return errorResponse("Failed to sync generation status.", 500);
  }
}
