import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { fetchGiphyMedia } from "@/services/giphy.service";

const querySchema = z.object({
  mode: z.enum(["trending", "search"]).default("trending"),
  type: z.enum(["sticker", "gif"]).default("sticker"),
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(40).default(24),
  offset: z.coerce.number().int().min(0).max(500).default(0),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const sp = request.nextUrl.searchParams;
  const parsed = querySchema.safeParse({
    mode: sp.get("mode") ?? "trending",
    type: sp.get("type") ?? "sticker",
    q: sp.get("q") ?? undefined,
    limit: sp.get("limit") ?? 24,
    offset: sp.get("offset") ?? 0,
  });

  if (!parsed.success) {
    return errorResponse("Invalid GIPHY query parameters.", 400);
  }

  try {
    const mode =
      parsed.data.mode === "search" && !parsed.data.q?.trim()
        ? "trending"
        : parsed.data.mode;

    const items = await fetchGiphyMedia({
      mode,
      type: parsed.data.type,
      query: parsed.data.q,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
    return okResponse(items);
  } catch (err) {
    console.error("GET /api/chat/giphy error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to load GIPHY stickers.",
      503
    );
  }
}
