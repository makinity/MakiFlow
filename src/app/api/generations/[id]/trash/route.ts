import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { moveGenerationToTrashService } from "@/services/generation.service";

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
    const updated = await moveGenerationToTrashService(id);
    if (!updated) {
      return errorResponse("Generation not found.", 404);
    }
    return okResponse(
      updated,
      "Moved to Bin. Will auto-delete from Cloudflare R2 in 7 days."
    );
  } catch (err) {
    console.error("POST /api/generations/[id]/trash error:", err);
    return errorResponse("Failed to move generation to Bin.", 500);
  }
}
