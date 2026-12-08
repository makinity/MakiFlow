import type { NextRequest } from "next/server";
import { z } from "zod";
import { createdResponse, errorResponse, okResponse } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import {
  listChannelMessagesService,
  sendChatMessageService,
} from "@/services/chat.service";

const uuidSchema = z.string().uuid();

const sendMessageSchema = z
  .object({
    messageType: z.enum(["text", "project", "giphy"]),
    body: z.string().max(4000).nullable().optional(),
    projectId: z.string().uuid().nullable().optional(),
    giphyData: z
      .object({
        id: z.string().min(1),
        type: z.enum(["gif", "sticker"]),
        title: z.string().default(""),
        preview_url: z.string().url(),
        media_url: z.string().url(),
        width: z.number().nullable().optional(),
        height: z.number().nullable().optional(),
      })
      .nullable()
      .optional(),
  })
  .refine(
    (val) => {
      if (val.messageType === "text") return Boolean(val.body?.trim());
      if (val.messageType === "project") return Boolean(val.projectId);
      if (val.messageType === "giphy") return Boolean(val.giphyData);
      return false;
    },
    { message: "Message payload is incomplete for the selected messageType." }
  );

export async function GET(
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
    const messages = await listChannelMessagesService(auth.ctx, id);
    return okResponse(messages);
  } catch (err) {
    console.error("GET /api/chat/channels/[id]/messages error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to load messages.",
      500
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return errorResponse("Invalid channel ID.", 400);
  }

  try {
    const raw = await request.json();
    const parsed = sendMessageSchema.safeParse(raw);
    if (!parsed.success) {
      return errorResponse(
        parsed.error.issues[0]?.message || "Invalid message payload.",
        400
      );
    }

    const message = await sendChatMessageService(auth.ctx, {
      channelId: id,
      ...parsed.data,
    });
    return createdResponse(message, "Message sent.");
  } catch (err) {
    console.error("POST /api/chat/channels/[id]/messages error:", err);
    return errorResponse(
      err instanceof Error ? err.message : "Failed to send message.",
      500
    );
  }
}
