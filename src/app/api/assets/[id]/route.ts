import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { deleteAssetService } from "@/services/storage.service";

const uuidParamSchema = z.string().uuid("Invalid asset ID.");

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return errorResponse("Invalid asset ID.", 400);
  }

  try {
    const result = await deleteAssetService(auth.ctx, id);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return errorResponse("Asset not found.", 404);
      }
      return errorResponse(
        "Forbidden. Only the uploader or an admin can delete this asset.",
        403
      );
    }
    return okResponse({ id }, "Asset deleted successfully.");
  } catch (err) {
    console.error("DELETE /api/assets/[id] error:", err);
    return errorResponse("Failed to delete asset.", 500);
  }
}
