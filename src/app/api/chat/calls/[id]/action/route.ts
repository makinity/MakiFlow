import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { handleChatCallActionService } from "@/services/chat.service";

const uuidSchema = z.string().uuid();
const actionSchema = z.object({
  action: z.enum(["accept", "decline", "leave", "end"]),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid call ID.", 400);
  }

  try {
    const raw = await request.json();
    const parsed = actionSchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse("Invalid call action.", 400);
    }

    const result = await handleChatCallActionService(
      auth.ctx,
      id,
      parsed.data.action
    );
    return okResponse(result);
  } catch (err) {
    console.error("POST /api/chat/calls/[id]/action error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to update call.",
      500
    );
  }
}
