import type { NextRequest } from "next/server";
import { z } from "zod";
import { createdResponse, errorResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { initiateChatCallService } from "@/services/chat.service";

const initiateSchema = z.object({
  channelId: z.string().uuid(),
  callType: z.enum(["audio", "video"]).default("video"),
});

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const raw = await request.json();
    const parsed = initiateSchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || "Invalid call parameters.",
        400
      );
    }

    const result = await initiateChatCallService(auth.ctx, parsed.data);
    return createdResponse(result, "Call started.");
  } catch (err) {
    console.error("POST /api/chat/calls/initiate error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to start call.",
      500
    );
  }
}
