import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getAssetAccessUrl } from "@/lib/r2";
import { getAssetByIdRepo } from "@/repositories/asset.repository";

const uuidSchema = z.string().uuid("Invalid asset ID.");

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid asset ID.", 400);
  }

  try {
    const asset = await getAssetByIdRepo(id);
    if (!asset || asset.is_expired) {
      return errorResponse("Asset not found or expired.", 404);
    }

    const url = await getAssetAccessUrl(asset.r2_key);
    const upstream = await fetch(url);
    if (!upstream.ok) {
      return errorResponse("Failed to fetch asset from storage.", 502);
    }

    const bytes = await upstream.arrayBuffer();
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": asset.mime_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(asset.file_name)}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("GET /api/assets/[id]/download error:", err);
    return errorResponse("Failed to download asset.", 500);
  }
}
