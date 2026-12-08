import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { openDmChannelService } from "@/services/chat.service";

const dmSchema = z.object({
  peerUserId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const parsed = dmSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid input.", 400);
    }

    const channel = await openDmChannelService(auth.ctx, parsed.data.peerUserId);
    return okResponse(channel);
  } catch (err) {
    console.error("POST /api/chat/dm error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to open DM.",
      500
    );
  }
}
