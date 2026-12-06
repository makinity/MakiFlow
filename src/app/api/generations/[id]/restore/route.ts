import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { restoreGenerationFromTrashService } from "@/services/generation.service";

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
    const updated = await restoreGenerationFromTrashService(id);
    if (!updated) {
      return errorResponse("Generation not found.", 404);
    }
    return okResponse(updated, "Restored from Bin.");
  } catch (err) {
    console.error("POST /api/generations/[id]/restore error:", err);
    return errorResponse("Failed to restore generation from Bin.", 500);
  }
}
