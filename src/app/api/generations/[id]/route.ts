import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { permanentlyDeleteGenerationService } from "@/services/generation.service";

const uuidParamSchema = z.string().uuid("Invalid generation ID.");

export async function DELETE(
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
    const result = await permanentlyDeleteGenerationService(auth.ctx, id);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return errorResponse("Generation not found.", 404);
      }
      return errorResponse(
        "Forbidden. Only the creator or an admin can permanently delete this item.",
        403
      );
    }
    return okResponse({ id }, "Generation permanently deleted from R2.");
  } catch (err) {
    console.error("DELETE /api/generations/[id] error:", err);
    return errorResponse("Failed to permanently delete generation.", 500);
  }
}
