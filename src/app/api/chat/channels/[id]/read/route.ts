import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { markChannelReadService } from "@/services/chat.service";

const uuidSchema = z.string().uuid();

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid channel ID.", 400);
  }

  try {
    await markChannelReadService(auth.ctx, id);
    return okResponse({ read: true });
  } catch (err) {
    console.error("POST /api/chat/channels/[id]/read error:", err);
    return errorResponse("Failed to mark read.", 500);
  }
}
