import crypto from "node:crypto";
import type { AuthenticatedContext } from "@/lib/auth";
import { getAssetAccessUrl } from "@/lib/r2";
import {
  type ChatMessageRow,
  createChatCallRepo,
  ensureTeamChannelAndMemberRepo,
  expireStaleRingingCallsRepo,
  getCallByIdRepo,
  getChannelByIdRepo,
  getOrCreateDmChannelRepo,
  insertChatMessageRepo,
  isChannelMemberRepo,
  listActiveCallsForChannelsRepo,
  listActiveTeammatesRepo,
  listChannelMessagesRepo,
  listLatestMessagePerChannelRepo,
  listUserChannelsRepo,
  markChannelReadRepo,
  updateChatCallRepo,
} from "@/repositories/chat.repository";
import { listProjectsService, type ProjectCardDTO } from "./project.service";
import { buildJitsiJoinConfig, type JitsiJoinConfig } from "./jaas.service";
import type {
  ChatCall,
  ChatCallType,
  ChatChannel,
  GiphyMediaPayload,
  Profile,
} from "@/types/database";

export type TeammateSummary = Pick<
  Profile,
  "id" | "email" | "full_name" | "avatar_url" | "role"
>;

export interface ChatChannelDTO extends ChatChannel {
  display_name: string;
  peer_user: TeammateSummary | null;
  last_message_preview: string | null;
  last_message_at: string | null;
  has_unread: boolean;
}

export interface ChatMessageDTO extends Omit<ChatMessageRow, "project"> {
  project: {
    id: string;
    title: string;
    client_tag: string | null;
    status: string;
    cover_url: string | null;
  } | null;
}

export interface ChatCallDTO extends ChatCall {
  initiator: TeammateSummary | null;
  channel_name: string;
}

async function hydrateMessage(row: ChatMessageRow): Promise<ChatMessageDTO> {
  let coverUrl: string | null = null;
  if (
    row.project?.cover_asset?.r2_key &&
    !row.project.cover_asset.is_expired &&
    row.project.cover_asset.asset_type !== "audio"
  ) {
    try {
      coverUrl = await getAssetAccessUrl(row.project.cover_asset.r2_key);
    } catch {
      coverUrl = null;
    }
  }

  return {
    ...row,
    project: row.project
      ? {
          id: row.project.id,
          title: row.project.title,
          client_tag: row.project.client_tag,
          status: row.project.status,
          cover_url: coverUrl,
        }
      : null,
  };
}

function summarizeMessagePreview(msg: {
  message_type: string;
  body: string | null;
}): string {
  if (msg.message_type === "project") return "Shared a MakiFlow project";
  if (msg.message_type === "giphy") return "Sent a sticker / GIF";
  if (msg.message_type === "call_log") return msg.body || "Call activity";
  return msg.body?.trim() || "";
}

export async function bootstrapTeamChatService(ctx: AuthenticatedContext): Promise<{
  setupRequired: boolean;
  currentUser: TeammateSummary;
  teammates: TeammateSummary[];
  channels: ChatChannelDTO[];
  projects: ProjectCardDTO[];
  activeCalls: ChatCallDTO[];
}> {
  const currentUser: TeammateSummary = {
    id: ctx.profile.id,
    email: ctx.profile.email,
    full_name: ctx.profile.full_name,
    avatar_url: ctx.profile.avatar_url,
    role: ctx.profile.role,
  };

  try {
    await ensureTeamChannelAndMemberRepo(ctx.userId);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (
      msg.includes("chat_channels") ||
      msg.includes("schema cache") ||
      msg.includes("does not exist")
    ) {
      const [teammates, projectRes] = await Promise.all([
        listActiveTeammatesRepo(),
        listProjectsService({
          status: "active",
          sort: "last_activity_at",
          order: "desc",
          page: 1,
          limit: 50,
        }),
      ]);
      return {
        setupRequired: true,
        currentUser,
        teammates,
        channels: [],
        projects: projectRes.items,
        activeCalls: [],
      };
    }
    throw err;
  }

  await expireStaleRingingCallsRepo();

  const [teammates, { channels, memberships }, projectRes] = await Promise.all([
    listActiveTeammatesRepo(),
    listUserChannelsRepo(ctx.userId),
    listProjectsService({
      status: "active",
      sort: "last_activity_at",
      order: "desc",
      page: 1,
      limit: 50,
    }),
  ]);

  const teammateMap = new Map(teammates.map((t) => [t.id, t]));
  const channelIds = channels.map((c) => c.id);

  const [latestMessages, rawActiveCalls] = await Promise.all([
    listLatestMessagePerChannelRepo(channelIds),
    listActiveCallsForChannelsRepo(channelIds),
  ]);

  const lastMessageByChannel = new Map<string, (typeof latestMessages)[number]>();
  for (const m of latestMessages) {
    if (!lastMessageByChannel.has(m.channel_id)) {
      lastMessageByChannel.set(m.channel_id, m);
    }
  }

  const myReadMap = new Map<string, string>();
  const membersByChannel = new Map<string, string[]>();
  for (const mem of memberships) {
    if (mem.user_id === ctx.userId) {
      myReadMap.set(mem.channel_id, mem.last_read_at);
    }
    const arr = membersByChannel.get(mem.channel_id) ?? [];
    arr.push(mem.user_id);
    membersByChannel.set(mem.channel_id, arr);
  }

  const channelDtos: ChatChannelDTO[] = channels.map((ch) => {
    let peerUser: TeammateSummary | null = null;
    let displayName = ch.name || "Team Studio";

    if (ch.kind === "dm") {
      const memberIds = membersByChannel.get(ch.id) ?? [];
      const peerId =
        memberIds.find((id) => id !== ctx.userId) ??
        ch.dm_key
          ?.split(":")
          .find((id) => id !== ctx.userId) ??
        null;
      peerUser = peerId ? teammateMap.get(peerId) ?? null : null;
      displayName =
        peerUser?.full_name || peerUser?.email || "Direct Message";
    }

    const lastMsg = lastMessageByChannel.get(ch.id);
    const lastReadIso = myReadMap.get(ch.id);
    const hasUnread = Boolean(
      lastMsg &&
        lastMsg.sender_id !== ctx.userId &&
        (!lastReadIso ||
          new Date(lastMsg.created_at).getTime() >
            new Date(lastReadIso).getTime())
    );

    return {
      ...ch,
      display_name: displayName,
      peer_user: peerUser,
      last_message_preview: lastMsg ? summarizeMessagePreview(lastMsg) : null,
      last_message_at: lastMsg?.created_at ?? null,
      has_unread: hasUnread,
    };
  });

  // Always keep #team-studio first, then most recently active DMs
  channelDtos.sort((a, b) => {
    if (a.kind === "team" && b.kind !== "team") return -1;
    if (b.kind === "team" && a.kind !== "team") return 1;
    return (
      new Date(b.last_message_at ?? b.updated_at).getTime() -
      new Date(a.last_message_at ?? a.updated_at).getTime()
    );
  });

  const channelNameMap = new Map(
    channelDtos.map((c) => [c.id, c.display_name])
  );
  const activeCalls: ChatCallDTO[] = rawActiveCalls.map((call) => ({
    ...call,
    initiator: teammateMap.get(call.initiator_id) ?? null,
    channel_name: channelNameMap.get(call.channel_id) ?? "Team Call",
  }));

  return {
    setupRequired: false,
    currentUser,
    teammates,
    channels: channelDtos,
    projects: projectRes.items,
    activeCalls,
  };
}

export async function openDmChannelService(
  ctx: AuthenticatedContext,
  peerUserId: string
): Promise<ChatChannel> {
  if (peerUserId === ctx.userId) {
    throw new Error("Cannot start a direct message with yourself.");
  }
  return getOrCreateDmChannelRepo(ctx.userId, peerUserId);
}

export async function listChannelMessagesService(
  ctx: AuthenticatedContext,
  channelId: string
): Promise<ChatMessageDTO[]> {
  const allowed = await isChannelMemberRepo(channelId, ctx.userId);
  if (!allowed) {
    throw new Error("Unauthorized access to this chat channel.");
  }

  const rows = await listChannelMessagesRepo(channelId, 100);
  await markChannelReadRepo(channelId, ctx.userId);
  return Promise.all(rows.map(hydrateMessage));
}

export async function sendChatMessageService(
  ctx: AuthenticatedContext,
  input: {
    channelId: string;
    messageType: "text" | "project" | "giphy";
    body?: string | null;
    projectId?: string | null;
    giphyData?: GiphyMediaPayload | null;
  }
): Promise<ChatMessageDTO> {
  const allowed = await isChannelMemberRepo(input.channelId, ctx.userId);
  if (!allowed) {
    throw new Error("Unauthorized access to this chat channel.");
  }

  const inserted = await insertChatMessageRepo({
    channelId: input.channelId,
    senderId: ctx.userId,
    messageType: input.messageType,
    body: input.body?.trim() || null,
    projectId: input.projectId ?? null,
    giphyData: input.giphyData ?? null,
  });

  await markChannelReadRepo(input.channelId, ctx.userId);
  return hydrateMessage(inserted);
}

export async function markChannelReadService(
  ctx: AuthenticatedContext,
  channelId: string
): Promise<void> {
  const allowed = await isChannelMemberRepo(channelId, ctx.userId);
  if (!allowed) return;
  await markChannelReadRepo(channelId, ctx.userId);
}

export async function initiateChatCallService(
  ctx: AuthenticatedContext,
  input: { channelId: string; callType: ChatCallType }
): Promise<{ call: ChatCallDTO; joinConfig: JitsiJoinConfig }> {
  const allowed = await isChannelMemberRepo(input.channelId, ctx.userId);
  if (!allowed) {
    throw new Error("Unauthorized access to this chat channel.");
  }

  await expireStaleRingingCallsRepo();
  const existingCalls = await listActiveCallsForChannelsRepo([input.channelId]);
  const existing = existingCalls[0];

  const channel = await getChannelByIdRepo(input.channelId);
  const teammates = await listActiveTeammatesRepo();
  const teammateMap = new Map(teammates.map((t) => [t.id, t]));

  if (existing) {
    const participants = Array.from(
      new Set([...existing.active_participant_ids, ctx.userId])
    );
    const updated = await updateChatCallRepo(existing.id, {
      status: "active",
      started_at: existing.started_at ?? new Date().toISOString(),
      active_participant_ids: participants,
    });
    return {
      call: {
        ...updated,
        initiator: teammateMap.get(updated.initiator_id) ?? null,
        channel_name: channel?.name || "Team Call",
      },
      joinConfig: buildJitsiJoinConfig(ctx, updated.room_name),
    };
  }

  const roomName = `MakiFlow_${crypto.randomBytes(8).toString("hex")}`;
  const created = await createChatCallRepo({
    channelId: input.channelId,
    initiatorId: ctx.userId,
    callType: input.callType,
    roomName,
  });

  return {
    call: {
      ...created,
      initiator: teammateMap.get(created.initiator_id) ?? null,
      channel_name: channel?.name || "Team Call",
    },
    joinConfig: buildJitsiJoinConfig(ctx, created.room_name),
  };
}

export async function handleChatCallActionService(
  ctx: AuthenticatedContext,
  callId: string,
  action: "accept" | "decline" | "leave" | "end"
): Promise<{ call: ChatCall; joinConfig: JitsiJoinConfig | null }> {
  const call = await getCallByIdRepo(callId);
  if (!call) {
    throw new Error("Call not found.");
  }

  const allowed = await isChannelMemberRepo(call.channel_id, ctx.userId);
  if (!allowed) {
    throw new Error("Unauthorized access to this call.");
  }

  if (action === "accept") {
    const nextParticipants = Array.from(
      new Set([...call.active_participant_ids, ctx.userId])
    );
    const updated = await updateChatCallRepo(call.id, {
      status: "active",
      started_at: call.started_at ?? new Date().toISOString(),
      active_participant_ids: nextParticipants,
    });

    return {
      call: updated,
      joinConfig: buildJitsiJoinConfig(ctx, updated.room_name),
    };
  }

  if (action === "decline") {
    const updated = await updateChatCallRepo(call.id, {
      status: call.status === "ringing" ? "declined" : call.status,
      ended_at: new Date().toISOString(),
      active_participant_ids: call.active_participant_ids.filter(
        (id) => id !== ctx.userId
      ),
    });

    await insertChatMessageRepo({
      channelId: call.channel_id,
      senderId: ctx.userId,
      messageType: "call_log",
      body: `Declined ${call.call_type} call`,
      callId: call.id,
    });

    return { call: updated, joinConfig: null };
  }

  // "leave" or "end"
  const remaining = call.active_participant_ids.filter(
    (id) => id !== ctx.userId
  );
  const shouldClose =
    action === "end" ||
    remaining.length === 0 ||
    (call.status === "ringing" && call.initiator_id === ctx.userId);

  if (shouldClose) {
    const wasRinging = call.status === "ringing";
    const nextStatus = wasRinging ? "missed" : "ended";
    const endedAt = new Date().toISOString();
    const updated = await updateChatCallRepo(call.id, {
      status: nextStatus,
      ended_at: endedAt,
      active_participant_ids: [],
    });

    const durationSec =
      !wasRinging && call.started_at
        ? Math.max(
            1,
            Math.round(
              (new Date(endedAt).getTime() -
                new Date(call.started_at).getTime()) /
                1000
            )
          )
        : 0;
    const durLabel =
      durationSec > 0
        ? durationSec >= 60
          ? `${Math.floor(durationSec / 60)}m ${durationSec % 60}s`
          : `${durationSec}s`
        : "";

    await insertChatMessageRepo({
      channelId: call.channel_id,
      senderId: ctx.userId,
      messageType: "call_log",
      body: wasRinging
        ? `Missed ${call.call_type} call`
        : `${call.call_type === "video" ? "Video" : "Audio"} call ended${durLabel ? ` · ${durLabel}` : ""}`,
      callId: call.id,
    });

    return { call: updated, joinConfig: null };
  }

  const updated = await updateChatCallRepo(call.id, {
    active_participant_ids: remaining,
  });
  return { call: updated, joinConfig: null };
}

export async function getCallJoinConfigService(
  ctx: AuthenticatedContext,
  callId: string
): Promise<JitsiJoinConfig> {
  const call = await getCallByIdRepo(callId);
  if (!call) {
    throw new Error("Call not found.");
  }
  const allowed = await isChannelMemberRepo(call.channel_id, ctx.userId);
  if (!allowed) {
    throw new Error("Unauthorized access to this call.");
  }
  return buildJitsiJoinConfig(ctx, call.room_name);
}
