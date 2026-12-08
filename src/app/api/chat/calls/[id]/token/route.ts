import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { getCallJoinConfigService } from "@/services/chat.service";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid call ID.", 400);
  }

  try {
    const joinConfig = await getCallJoinConfigService(auth.ctx, id);
    return okResponse(joinConfig);
  } catch (err) {
    console.error("GET /api/chat/calls/[id]/token error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to get Jitsi token.",
      500
    );
  }
}
