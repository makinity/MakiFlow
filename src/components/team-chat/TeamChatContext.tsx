"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Maximize2, Phone, PhoneIncoming, PhoneOff, Video, X } from "lucide-react";
import Link from "next/link";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  ChatCallDTO,
  ChatChannelDTO,
  ChatMessageDTO,
  TeammateSummary,
} from "@/services/chat.service";
import type { JitsiJoinConfig } from "@/services/jaas.service";
import type { ProjectCardDTO } from "@/services/project.service";
import type { ChatCallType, GiphyMediaPayload } from "@/types/database";
import { JitsiCallOverlay } from "./JitsiCallOverlay";
import { TeamChatPanel } from "./TeamChatPanel";

export type WebSocketStatus = "connecting" | "connected" | "disconnected";

export interface TypingUserEntry {
  userId: string;
  name: string;
  expiresAt: number;
}

interface TeamChatContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  setupRequired: boolean;
  wsStatus: WebSocketStatus;
  onlineUserIds: string[];
  typingUsersByChannel: Record<string, TypingUserEntry[]>;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  currentUser: TeammateSummary | null;
  teammates: TeammateSummary[];
  channels: ChatChannelDTO[];
  projects: ProjectCardDTO[];
  activeCalls: ChatCallDTO[];
  selectedChannelId: string | null;
  messages: ChatMessageDTO[];
  isLoadingMessages: boolean;
  unreadCount: number;
  activeJoinedCall: ChatCallDTO | null;
  selectChannel: (channelId: string) => Promise<void>;
  openDmWithUser: (peerUserId: string) => Promise<void>;
  sendTextMessage: (body: string) => Promise<void>;
  sendProjectShare: (projectId: string) => Promise<void>;
  sendGiphyMedia: (item: GiphyMediaPayload) => Promise<void>;
  sendTyping: (channelId: string, isTyping: boolean) => void;
  startCall: (channelId: string, callType: ChatCallType) => Promise<void>;
  acceptCall: (call: ChatCallDTO) => Promise<void>;
  declineCall: (call: ChatCallDTO) => Promise<void>;
  restoreCallModal: () => void;
  errorMsg: string | null;
}

const TeamChatContext = createContext<TeamChatContextValue | null>(null);

export function useTeamChat() {
  const ctx = useContext(TeamChatContext);
  if (!ctx) {
    throw new Error("useTeamChat must be used inside TeamChatProvider");
  }
  return ctx;
}

export function TeamChatProvider({
  isAuthenticated,
  children,
}: {
  isAuthenticated: boolean;
  children: React.ReactNode;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [wsStatus, setWsStatus] = useState<WebSocketStatus>("connecting");
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingUsersByChannel, setTypingUsersByChannel] = useState<
    Record<string, TypingUserEntry[]>
  >({});
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<TeammateSummary | null>(null);
  const [teammates, setTeammates] = useState<TeammateSummary[]>([]);
  const [channels, setChannels] = useState<ChatChannelDTO[]>([]);
  const [projects, setProjects] = useState<ProjectCardDTO[]>([]);
  const [activeCalls, setActiveCalls] = useState<ChatCallDTO[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessageDTO[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [joinedCall, setJoinedCall] = useState<ChatCallDTO | null>(null);
  const [joinConfig, setJoinConfig] = useState<JitsiJoinConfig | null>(null);
  const [isCallMinimized, setIsCallMinimized] = useState(false);

  const selectedChannelRef = useRef<string | null>(null);
  selectedChannelRef.current = selectedChannelId;
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  const loadBootstrap = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await fetch("/api/chat/bootstrap", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: {
          setupRequired?: boolean;
          currentUser: TeammateSummary;
          teammates: TeammateSummary[];
          channels: ChatChannelDTO[];
          projects: ProjectCardDTO[];
          activeCalls: ChatCallDTO[];
        };
      };
      if (!json.success || !json.data) return;

      setSetupRequired(Boolean(json.data.setupRequired));
      setCurrentUser(json.data.currentUser);
      setTeammates(json.data.teammates);
      setChannels(json.data.channels);
      setProjects(json.data.projects);
      setActiveCalls(json.data.activeCalls);

      if (!selectedChannelRef.current && json.data.channels.length > 0) {
        setSelectedChannelId(json.data.channels[0].id);
      }
    } catch {
      // Ignore transient refresh error
    }
  }, [isAuthenticated]);

  const loadMessages = useCallback(
    async (channelId: string, showSpinner = false) => {
      if (!isAuthenticated) return;
      if (showSpinner) setIsLoadingMessages(true);
      try {
        const res = await fetch(`/api/chat/channels/${channelId}/messages`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          success: boolean;
          data?: ChatMessageDTO[];
        };
        if (json.success && json.data && selectedChannelRef.current === channelId) {
          setMessages(json.data);
          setChannels((prev) =>
            prev.map((c) =>
              c.id === channelId ? { ...c, has_unread: false } : c
            )
          );
        }
      } finally {
        if (showSpinner) setIsLoadingMessages(false);
      }
    },
    [isAuthenticated]
  );

  // Initial load
  useEffect(() => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    void loadBootstrap().finally(() => setIsLoading(false));
  }, [isAuthenticated, loadBootstrap]);

  // Fetch messages when selected channel changes
  useEffect(() => {
    if (!isAuthenticated || !selectedChannelId) return;
    void loadMessages(selectedChannelId, true);
  }, [isAuthenticated, selectedChannelId, loadMessages]);

  // Prune expired typing indicators every second
  useEffect(() => {
    const prune = setInterval(() => {
      const now = Date.now();
      setTypingUsersByChannel((prev) => {
        let changed = false;
        const next: Record<string, TypingUserEntry[]> = {};
        for (const [cid, list] of Object.entries(prev)) {
          const active = list.filter((u) => u.expiresAt > now);
          if (active.length !== list.length) changed = true;
          if (active.length > 0) next[cid] = active;
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(prune);
  }, []);

  // Supabase Realtime WebSocket (Presence + Typing Broadcast + DB Changes) + light fallback polling
  useEffect(() => {
    if (!isAuthenticated) return;

    const refreshAll = () => {
      void loadBootstrap();
      if (selectedChannelRef.current) {
        void loadMessages(selectedChannelRef.current, false);
      }
    };

    const pollInterval = setInterval(refreshAll, 7000);

    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      !currentUser?.id
    ) {
      return () => clearInterval(pollInterval);
    }

    setWsStatus("connecting");
    const supabase = createSupabaseBrowserClient();
    const channel = supabase.channel("makiflow-team-chat-ws", {
      config: {
        presence: { key: currentUser.id },
      },
    });
    realtimeChannelRef.current = channel;

    const syncPresence = () => {
      const state = channel.presenceState();
      const ids = Object.keys(state).filter(Boolean);
      setOnlineUserIds(ids);
    };

    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const data = payload as {
          channelId?: string;
          userId?: string;
          name?: string;
          isTyping?: boolean;
        } | null;
        if (!data?.channelId || !data.userId || data.userId === currentUser.id) {
          return;
        }
        const channelId = data.channelId;
        const userId = data.userId;
        const name = data.name || "Teammate";
        setTypingUsersByChannel((prev) => {
          const current = (prev[channelId] ?? []).filter(
            (u) => u.userId !== userId
          );
          if (!data.isTyping) {
            if (current.length === 0) {
              const copy = { ...prev };
              delete copy[channelId];
              return copy;
            }
            return { ...prev, [channelId]: current };
          }
          return {
            ...prev,
            [channelId]: [
              ...current,
              { userId, name, expiresAt: Date.now() + 3500 },
            ],
          };
        });
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_messages" },
        refreshAll
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_calls" },
        refreshAll
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setWsStatus("connected");
          void channel.track({
            user_id: currentUser.id,
            name: currentUser.full_name || currentUser.email,
            online_at: new Date().toISOString(),
          });
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setWsStatus("disconnected");
        }
      });

    return () => {
      clearInterval(pollInterval);
      realtimeChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [
    isAuthenticated,
    currentUser?.id,
    currentUser?.full_name,
    currentUser?.email,
    loadBootstrap,
    loadMessages,
  ]);

  // Clear local joined call if server ends it
  useEffect(() => {
    if (!joinedCall) return;
    const stillActive = activeCalls.find((c) => c.id === joinedCall.id);
    if (stillActive) {
      setJoinedCall(stillActive);
    } else if (activeCalls.length === 0 || !activeCalls.some((c) => c.id === joinedCall.id)) {
      // Wait only if bootstrap has loaded at least once; keep call until explicitly left or server marks ended
    }
  }, [activeCalls, joinedCall]);

  const selectChannel = useCallback(async (channelId: string) => {
    setSelectedChannelId(channelId);
    setErrorMsg(null);
  }, []);

  const openDmWithUser = useCallback(
    async (peerUserId: string) => {
      setErrorMsg(null);
      const res = await fetch("/api/chat/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ peerUserId }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { id: string };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(json.message || "Failed to open DM.");
        return;
      }
      await loadBootstrap();
      setSelectedChannelId(json.data.id);
    },
    [loadBootstrap]
  );

  const sendMessageInternal = useCallback(
    async (payload: {
      messageType: "text" | "project" | "giphy";
      body?: string;
      projectId?: string;
      giphyData?: GiphyMediaPayload;
    }) => {
      const channelId = selectedChannelRef.current;
      if (!channelId) return;

      setErrorMsg(null);
      const res = await fetch(`/api/chat/channels/${channelId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: ChatMessageDTO;
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(json.message || "Failed to send message.");
        throw new Error(json.message || "Failed to send message.");
      }

      setMessages((prev) =>
        prev.some((m) => m.id === json.data!.id) ? prev : [...prev, json.data!]
      );
      void loadBootstrap();
    },
    [loadBootstrap]
  );

  const sendTextMessage = useCallback(
    async (body: string) => {
      await sendMessageInternal({ messageType: "text", body });
    },
    [sendMessageInternal]
  );

  const sendProjectShare = useCallback(
    async (projectId: string) => {
      await sendMessageInternal({ messageType: "project", projectId });
    },
    [sendMessageInternal]
  );

  const sendGiphyMedia = useCallback(
    async (item: GiphyMediaPayload) => {
      await sendMessageInternal({ messageType: "giphy", giphyData: item });
    },
    [sendMessageInternal]
  );

  const sendTyping = useCallback(
    (channelId: string, isTyping: boolean) => {
      const ch = realtimeChannelRef.current;
      if (!ch || !currentUser) return;
      const now = Date.now();
      if (isTyping && now - lastTypingSentRef.current < 1200) {
        return;
      }
      lastTypingSentRef.current = isTyping ? now : 0;
      void ch.send({
        type: "broadcast",
        event: "typing",
        payload: {
          channelId,
          userId: currentUser.id,
          name: currentUser.full_name || currentUser.email.split("@")[0],
          isTyping,
        },
      });
    },
    [currentUser]
  );

  const startCall = useCallback(
    async (channelId: string, callType: ChatCallType) => {
      setErrorMsg(null);
      const res = await fetch("/api/chat/calls/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId, callType }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { call: ChatCallDTO; joinConfig: JitsiJoinConfig };
      };
      if (!res.ok || !json.success || !json.data) {
        setErrorMsg(json.message || "Unable to start call.");
        return;
      }

      setJoinedCall(json.data.call);
      setJoinConfig(json.data.joinConfig);
      setIsCallMinimized(false);
      void loadBootstrap();
    },
    [loadBootstrap]
  );

  const acceptCall = useCallback(
    async (call: ChatCallDTO) => {
      setErrorMsg(null);
      const res = await fetch(`/api/chat/calls/${call.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "accept" }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { joinConfig: JitsiJoinConfig | null };
      };
      if (!res.ok || !json.success || !json.data?.joinConfig) {
        setErrorMsg(json.message || "Unable to join call.");
        return;
      }

      setJoinedCall(call);
      setJoinConfig(json.data.joinConfig);
      setIsCallMinimized(false);
      void loadBootstrap();
    },
    [loadBootstrap]
  );

  const declineCall = useCallback(
    async (call: ChatCallDTO) => {
      await fetch(`/api/chat/calls/${call.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "decline" }),
      });
      void loadBootstrap();
    },
    [loadBootstrap]
  );

  const leaveCall = useCallback(
    async (action: "leave" | "end") => {
      const target = joinedCall;
      setJoinedCall(null);
      setJoinConfig(null);
      setIsCallMinimized(false);
      if (!target) return;

      await fetch(`/api/chat/calls/${target.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      void loadBootstrap();
      if (selectedChannelRef.current) {
        void loadMessages(selectedChannelRef.current, false);
      }
    },
    [joinedCall, loadBootstrap, loadMessages]
  );

  const unreadCount = useMemo(
    () => channels.filter((c) => c.has_unread).length,
    [channels]
  );

  // Detect incoming ringing call from a teammate
  const incomingCall = useMemo(() => {
    if (!currentUser || joinedCall) return null;
    return (
      activeCalls.find(
        (c) =>
          c.status === "ringing" &&
          c.initiator_id !== currentUser.id &&
          !c.active_participant_ids.includes(currentUser.id)
      ) ?? null
    );
  }, [activeCalls, currentUser, joinedCall]);

  const value: TeamChatContextValue = {
    isAuthenticated,
    isLoading,
    setupRequired,
    wsStatus,
    onlineUserIds,
    typingUsersByChannel,
    isDrawerOpen,
    openDrawer: () => setIsDrawerOpen(true),
    closeDrawer: () => setIsDrawerOpen(false),
    toggleDrawer: () => setIsDrawerOpen((p) => !p),
    currentUser,
    teammates,
    channels,
    projects,
    activeCalls,
    selectedChannelId,
    messages,
    isLoadingMessages,
    unreadCount,
    activeJoinedCall: joinedCall,
    selectChannel,
    openDmWithUser,
    sendTextMessage,
    sendProjectShare,
    sendGiphyMedia,
    sendTyping,
    startCall,
    acceptCall,
    declineCall,
    restoreCallModal: () => setIsCallMinimized(false),
    errorMsg,
  };

  return (
    <TeamChatContext.Provider value={value}>
      {children}

      {/* Global Slide-over Team Chat Drawer */}
      {isAuthenticated && isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-[2px]"
          onClick={() => setIsDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-full max-w-2xl flex-col border-l border-border bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">Team Chat</h2>
                <p className="text-[11px] text-muted">
                  Messages, GIPHY stickers, project shortcuts &amp; Jitsi calls
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Link
                  href="/chat"
                  onClick={() => setIsDrawerOpen(false)}
                  title="Open full-screen Team Chat"
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-muted transition hover:text-foreground"
                >
                  <Maximize2 className="h-3 w-3" />
                  Full View
                </Link>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  aria-label="Close team chat"
                  className="rounded-full p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1">
              <TeamChatPanel
                compact
                onNavigateToProject={() => setIsDrawerOpen(false)}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Incoming Call Toast Banner */}
      {isAuthenticated && incomingCall && (
        <div className="fixed top-18 right-4 z-50 w-80 overflow-hidden rounded-2xl border border-accent/50 bg-surface p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 animate-pulse items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <PhoneIncoming className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {incomingCall.initiator?.full_name ||
                  incomingCall.initiator?.email ||
                  "Teammate"}{" "}
                is calling
              </p>
              <p className="truncate text-[11px] text-muted">
                {incomingCall.channel_name} ·{" "}
                {incomingCall.call_type === "video"
                  ? "Video Call"
                  : "Audio Call"}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void acceptCall(incomingCall)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500"
            >
              {incomingCall.call_type === "video" ? (
                <Video className="h-3.5 w-3.5" />
              ) : (
                <Phone className="h-3.5 w-3.5" />
              )}
              Accept
            </button>
            <button
              type="button"
              onClick={() => void declineCall(incomingCall)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/25"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Persistent Active Jitsi Call Overlay (survives navigation between /projects/[id] and /chat) */}
      {isAuthenticated && joinedCall && joinConfig && currentUser && (
        <JitsiCallOverlay
          call={joinedCall}
          joinConfig={joinConfig}
          currentUser={currentUser}
          isMinimized={isCallMinimized}
          onToggleMinimize={() => setIsCallMinimized((m) => !m)}
          onLeave={() => void leaveCall("leave")}
          onEndForAll={() => void leaveCall("end")}
        />
      )}
    </TeamChatContext.Provider>
  );
}
