import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ChatCall,
  ChatCallStatus,
  ChatCallType,
  ChatChannel,
  ChatMessage,
  ChatMessageType,
  GiphyMediaPayload,
  Profile,
} from "@/types/database";

async function getDb() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return createSupabaseAdminClient();
  }
  return createSupabaseServerClient();
}

export interface ChatChannelMemberRow {
  channel_id: string;
  user_id: string;
  last_read_at: string;
  joined_at: string;
}

export interface ChatMessageRow extends ChatMessage {
  sender: Pick<Profile, "id" | "email" | "full_name" | "avatar_url" | "role"> | null;
  project: {
    id: string;
    title: string;
    client_tag: string | null;
    status: string;
    cover_asset: {
      id: string;
      r2_key: string;
      asset_type: string;
      is_expired: boolean;
    } | null;
  } | null;
}

export async function ensureTeamChannelAndMemberRepo(
  userId: string
): Promise<ChatChannel> {
  const db = await getDb();

  let { data: teamChannel } = await db
    .from("chat_channels")
    .select("*")
    .eq("slug", "team-studio")
    .maybeSingle<ChatChannel>();

  if (!teamChannel) {
    const { data: created, error } = await db
      .from("chat_channels")
      .insert({
        kind: "team",
        slug: "team-studio",
        name: "Team Studio",
        created_by: userId,
      })
      .select("*")
      .single<ChatChannel>();

    if (error || !created) {
      throw new Error(
        `Failed to initialize team channel: ${error?.message ?? "unknown"}`
      );
    }
    teamChannel = created;
  }

  await db.from("chat_channel_members").upsert(
    {
      channel_id: teamChannel.id,
      user_id: userId,
    },
    { onConflict: "channel_id,user_id", ignoreDuplicates: true }
  );

  return teamChannel;
}

export async function listActiveTeammatesRepo(): Promise<
  Pick<Profile, "id" | "email" | "full_name" | "avatar_url" | "role">[]
> {
  const db = await getDb();

  // Backfill any invited auth.users missing a profiles row (e.g. invited before trigger or via admin)
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      const { data: authList } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 200,
      });
      const { data: existingProfiles } = await db
        .from("profiles")
        .select("id");
      const existingIds = new Set((existingProfiles ?? []).map((p) => p.id));

      const missing = (authList?.users ?? []).filter(
        (u) => u.email && !existingIds.has(u.id)
      );

      if (missing.length > 0) {
        await db.from("profiles").upsert(
          missing.map((u) => ({
            id: u.id,
            email: u.email!,
            full_name:
              (u.user_metadata?.full_name as string | undefined) ||
              u.email!.split("@")[0],
            avatar_url:
              (u.user_metadata?.avatar_url as string | undefined) ?? null,
            role:
              u.user_metadata?.role === "admin" ? "admin" : "editor",
            is_active: true,
          })),
          { onConflict: "id", ignoreDuplicates: true }
        );
      }
    } catch {
      // Non-fatal if auth.admin.listUsers fails
    }
  }

  const { data, error } = await db
    .from("profiles")
    .select("id, email, full_name, avatar_url, role")
    .eq("is_active", true)
    .order("full_name", { ascending: true });

  if (error) {
    throw new Error(`Failed to list teammates: ${error.message}`);
  }
  return data ?? [];
}

export async function listUserChannelsRepo(userId: string): Promise<{
  channels: ChatChannel[];
  memberships: ChatChannelMemberRow[];
}> {
  const db = await getDb();

  const { data: memberships, error: memError } = await db
    .from("chat_channel_members")
    .select("*")
    .eq("user_id", userId);

  if (memError) {
    throw new Error(`Failed to load channel memberships: ${memError.message}`);
  }

  const memberChannelIds = (memberships ?? []).map((m) => m.channel_id);
  const { data: teamChannels } = await db
    .from("chat_channels")
    .select("*")
    .eq("kind", "team");

  const allChannelIds = Array.from(
    new Set([
      ...memberChannelIds,
      ...(teamChannels ?? []).map((c) => c.id),
    ])
  );

  if (allChannelIds.length === 0) {
    return { channels: [], memberships: [] };
  }

  const { data: channels, error: chError } = await db
    .from("chat_channels")
    .select("*")
    .in("id", allChannelIds)
    .order("updated_at", { ascending: false });

  if (chError) {
    throw new Error(`Failed to list channels: ${chError.message}`);
  }

  const { data: allMembers } = await db
    .from("chat_channel_members")
    .select("*")
    .in("channel_id", allChannelIds);

  return {
    channels: (channels ?? []) as ChatChannel[],
    memberships: (allMembers ?? []) as ChatChannelMemberRow[],
  };
}

export async function getChannelByIdRepo(
  channelId: string
): Promise<ChatChannel | null> {
  const db = await getDb();
  const { data } = await db
    .from("chat_channels")
    .select("*")
    .eq("id", channelId)
    .maybeSingle<ChatChannel>();
  return data;
}

export async function isChannelMemberRepo(
  channelId: string,
  userId: string
): Promise<boolean> {
  const channel = await getChannelByIdRepo(channelId);
  if (!channel) return false;
  if (channel.kind === "team") return true;

  const db = await getDb();
  const { data } = await db
    .from("chat_channel_members")
    .select("user_id")
    .eq("channel_id", channelId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(data);
}

export async function getOrCreateDmChannelRepo(
  userId: string,
  peerUserId: string
): Promise<ChatChannel> {
  const db = await getDb();
  const dmKey = [userId, peerUserId].sort().join(":");

  const { data: existing } = await db
    .from("chat_channels")
    .select("*")
    .eq("dm_key", dmKey)
    .maybeSingle<ChatChannel>();

  if (existing) {
    await db.from("chat_channel_members").upsert(
      [
        { channel_id: existing.id, user_id: userId },
        { channel_id: existing.id, user_id: peerUserId },
      ],
      { onConflict: "channel_id,user_id", ignoreDuplicates: true }
    );
    return existing;
  }

  const { data: created, error } = await db
    .from("chat_channels")
    .insert({
      kind: "dm",
      dm_key: dmKey,
      created_by: userId,
    })
    .select("*")
    .single<ChatChannel>();

  if (error || !created) {
    // Handle race condition if created concurrently
    const { data: retry } = await db
      .from("chat_channels")
      .select("*")
      .eq("dm_key", dmKey)
      .maybeSingle<ChatChannel>();
    if (retry) return retry;
    throw new Error(
      `Failed to create DM channel: ${error?.message ?? "unknown"}`
    );
  }

  await db.from("chat_channel_members").upsert(
    [
      { channel_id: created.id, user_id: userId },
      { channel_id: created.id, user_id: peerUserId },
    ],
    { onConflict: "channel_id,user_id", ignoreDuplicates: true }
  );

  return created;
}

export async function listLatestMessagePerChannelRepo(
  channelIds: string[]
): Promise<ChatMessage[]> {
  if (channelIds.length === 0) return [];
  const db = await getDb();
  const { data } = await db
    .from("chat_messages")
    .select("*")
    .in("channel_id", channelIds)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(Math.max(channelIds.length * 4, 25));

  return (data ?? []) as ChatMessage[];
}

export async function listChannelMessagesRepo(
  channelId: string,
  limit = 80
): Promise<ChatMessageRow[]> {
  const db = await getDb();
  const { data, error } = await db
    .from("chat_messages")
    .select(
      `
      *,
      sender:profiles!chat_messages_sender_id_fkey (
        id,
        email,
        full_name,
        avatar_url,
        role
      ),
      project:projects!chat_messages_project_id_fkey (
        id,
        title,
        client_tag,
        status,
        cover_asset:media_assets!fk_projects_cover_asset (
          id,
          r2_key,
          asset_type,
          is_expired
        )
      )
    `
    )
    .eq("channel_id", channelId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error(`Failed to list messages: ${error.message}`);
  }

  return ((data ?? []) as unknown as ChatMessageRow[]).reverse();
}

export async function insertChatMessageRepo(params: {
  channelId: string;
  senderId: string;
  messageType: ChatMessageType;
  body?: string | null;
  projectId?: string | null;
  giphyData?: GiphyMediaPayload | null;
  callId?: string | null;
}): Promise<ChatMessageRow> {
  const db = await getDb();

  const { data: inserted, error } = await db
    .from("chat_messages")
    .insert({
      channel_id: params.channelId,
      sender_id: params.senderId,
      message_type: params.messageType,
      body: params.body ?? null,
      project_id: params.projectId ?? null,
      giphy_data: params.giphyData ?? null,
      call_id: params.callId ?? null,
    })
    .select(
      `
      *,
      sender:profiles!chat_messages_sender_id_fkey (
        id,
        email,
        full_name,
        avatar_url,
        role
      ),
      project:projects!chat_messages_project_id_fkey (
        id,
        title,
        client_tag,
        status,
        cover_asset:media_assets!fk_projects_cover_asset (
          id,
          r2_key,
          asset_type,
          is_expired
        )
      )
    `
    )
    .single();

  if (error || !inserted) {
    throw new Error(
      `Failed to send message: ${error?.message ?? "unknown error"}`
    );
  }

  await db
    .from("chat_channels")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", params.channelId);

  return inserted as unknown as ChatMessageRow;
}

export async function markChannelReadRepo(
  channelId: string,
  userId: string
): Promise<void> {
  const db = await getDb();
  await db.from("chat_channel_members").upsert(
    {
      channel_id: channelId,
      user_id: userId,
      last_read_at: new Date().toISOString(),
    },
    { onConflict: "channel_id,user_id" }
  );
}

export async function expireStaleRingingCallsRepo(): Promise<void> {
  const db = await getDb();
  const cutoffIso = new Date(Date.now() - 45 * 1000).toISOString();

  await db
    .from("chat_calls")
    .update({
      status: "missed",
      ended_at: new Date().toISOString(),
    })
    .eq("status", "ringing")
    .lt("created_at", cutoffIso);

  // Clean up orphaned active calls older than 4 hours
  const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString();
  await db
    .from("chat_calls")
    .update({
      status: "ended",
      ended_at: new Date().toISOString(),
    })
    .eq("status", "active")
    .lt("created_at", fourHoursAgo);
}

export async function listActiveCallsForChannelsRepo(
  channelIds: string[]
): Promise<ChatCall[]> {
  if (channelIds.length === 0) return [];
  const db = await getDb();
  const { data } = await db
    .from("chat_calls")
    .select("*")
    .in("channel_id", channelIds)
    .in("status", ["ringing", "active"])
    .order("created_at", { ascending: false });

  return (data ?? []) as ChatCall[];
}

export async function getCallByIdRepo(callId: string): Promise<ChatCall | null> {
  const db = await getDb();
  const { data } = await db
    .from("chat_calls")
    .select("*")
    .eq("id", callId)
    .maybeSingle<ChatCall>();
  return data;
}

export async function createChatCallRepo(params: {
  channelId: string;
  initiatorId: string;
  callType: ChatCallType;
  roomName: string;
}): Promise<ChatCall> {
  const db = await getDb();
  const { data, error } = await db
    .from("chat_calls")
    .insert({
      channel_id: params.channelId,
      initiator_id: params.initiatorId,
      call_type: params.callType,
      room_name: params.roomName,
      status: "ringing",
      active_participant_ids: [params.initiatorId],
    })
    .select("*")
    .single<ChatCall>();

  if (error || !data) {
    throw new Error(`Failed to start call: ${error?.message ?? "unknown"}`);
  }
  return data;
}

export async function updateChatCallRepo(
  callId: string,
  patch: Partial<{
    status: ChatCallStatus;
    active_participant_ids: string[];
    started_at: string | null;
    ended_at: string | null;
  }>
): Promise<ChatCall> {
  const db = await getDb();
  const { data, error } = await db
    .from("chat_calls")
    .update(patch)
    .eq("id", callId)
    .select("*")
    .single<ChatCall>();

  if (error || !data) {
    throw new Error(`Failed to update call: ${error?.message ?? "unknown"}`);
  }
  return data;
}
