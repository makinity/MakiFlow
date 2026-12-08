"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Film,
  FolderKanban,
  Hash,
  Loader2,
  Phone,
  PhoneCall,
  Send,
  SmilePlus,
  Users,
  Video,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatProjectTimestamp } from "@/utils/formatters";
import { GiphyPickerPopover } from "./GiphyPickerPopover";
import { ProjectSharePopover } from "./ProjectSharePopover";
import { useTeamChat } from "./TeamChatContext";

function renderMessageText(body: string) {
  const parts = body.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-current/60 underline-offset-2 hover:opacity-80"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "?").trim();
  const words = src.split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function TeamChatPanel({
  compact = false,
  onNavigateToProject,
}: {
  compact?: boolean;
  onNavigateToProject?: () => void;
}) {
  const pathname = usePathname();
  const currentProjectId = pathname?.startsWith("/projects/")
    ? pathname.split("/")[2] ?? null
    : null;

  const {
    setupRequired,
    wsStatus,
    onlineUserIds,
    typingUsersByChannel,
    currentUser,
    teammates,
    channels,
    projects,
    activeCalls,
    selectedChannelId,
    messages,
    isLoading,
    isLoadingMessages,
    activeJoinedCall,
    selectChannel,
    openDmWithUser,
    sendTextMessage,
    sendProjectShare,
    sendGiphyMedia,
    sendTyping,
    startCall,
    acceptCall,
    errorMsg,
  } = useTeamChat();

  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [showGiphyPicker, setShowGiphyPicker] = useState(false);
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const selectedChannel =
    channels.find((c) => c.id === selectedChannelId) ?? null;

  const activeCallInChannel = selectedChannel
    ? activeCalls.find((c) => c.channel_id === selectedChannel.id) ?? null
    : null;

  const onlineSet = new Set(onlineUserIds);
  const typingInChannel = selectedChannelId
    ? typingUsersByChannel[selectedChannelId] ?? []
    : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedChannelId]);

  const handleSendText = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    if (selectedChannelId) {
      sendTyping(selectedChannelId, false);
    }
    setIsSending(true);
    setText("");
    try {
      await sendTextMessage(trimmed);
    } catch {
      setText(trimmed);
    } finally {
      setIsSending(false);
    }
  };

  const otherTeammates = teammates.filter((t) => t.id !== currentUser?.id);
  const teamChannels = channels.filter((c) => c.kind === "team");
  const dmChannels = channels.filter((c) => c.kind === "dm");

  return (
    <div className="flex h-full min-h-0 flex-col sm:flex-row">
      {/* Left Sidebar: Channels & Direct Messages */}
      <div
        className={`shrink-0 border-b border-border bg-surface-elevated/40 sm:border-r sm:border-b-0 ${
          compact ? "sm:w-48" : "sm:w-64"
        }`}
      >
        <div className="flex gap-2 overflow-x-auto p-2.5 sm:flex-col sm:gap-4 sm:overflow-y-auto sm:p-3">
          {/* Channels */}
          <div className="flex shrink-0 items-center gap-1 sm:block">
            <p className="hidden px-2 pb-1.5 text-[10px] font-semibold tracking-wider text-muted uppercase sm:block">
              Channels
            </p>
            {teamChannels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => void selectChannel(ch.id)}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition sm:w-full ${
                  selectedChannelId === ch.id
                    ? "bg-accent text-accent-foreground"
                    : "text-foreground/85 hover:bg-surface-elevated"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{ch.display_name}</span>
                </span>
                {ch.has_unread && selectedChannelId !== ch.id && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-blue-400" />
                )}
              </button>
            ))}
          </div>

          {/* Teammates / Direct Messages */}
          <div className="flex shrink-0 items-center gap-1 sm:block sm:space-y-1">
            <p className="hidden px-2 pb-1 text-[10px] font-semibold tracking-wider text-muted uppercase sm:block">
              Direct Messages ({otherTeammates.length})
            </p>
            {otherTeammates.length === 0 ? (
              <p className="hidden px-2 text-[11px] text-muted sm:block">
                Invite editors in Admin → Users to chat 1-on-1.
              </p>
            ) : (
              otherTeammates.map((member) => {
                const existingDm = dmChannels.find(
                  (c) => c.peer_user?.id === member.id
                );
                const isSelected =
                  existingDm && selectedChannelId === existingDm.id;
                const displayName =
                  member.full_name || member.email.split("@")[0];

                const isOnline = onlineSet.has(member.id);

                return (
                  <button
                    key={member.id}
                    type="button"
                    disabled={setupRequired}
                    onClick={() => void openDmWithUser(member.id)}
                    title={isOnline ? "Online now" : "Offline"}
                    className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition disabled:opacity-50 sm:w-full ${
                      isSelected
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground/85 hover:bg-surface-elevated"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="relative shrink-0">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold ${
                            isSelected
                              ? "bg-white/20 text-white"
                              : "bg-surface border border-border text-muted"
                          }`}
                        >
                          {getInitials(member.full_name, member.email)}
                        </span>
                        <span
                          className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
                            isOnline ? "bg-emerald-400" : "bg-zinc-500/70"
                          }`}
                        />
                      </span>
                      <span className="truncate">{displayName}</span>
                    </span>
                    {existingDm?.has_unread && !isSelected && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-blue-400" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Main Chat Pane */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Room Header + Call Actions */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {selectedChannel?.kind === "team" ? (
              <Hash className="h-4 w-4 shrink-0 text-accent" />
            ) : (
              <Users className="h-4 w-4 shrink-0 text-accent" />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">
                  {selectedChannel?.display_name ?? "Team Studio"}
                </p>
                <span
                  title={
                    wsStatus === "connected"
                      ? "Realtime WebSocket connected"
                      : wsStatus === "connecting"
                        ? "Connecting WebSocket..."
                        : "WebSocket reconnecting"
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    wsStatus === "connected"
                      ? "bg-emerald-500/15 text-emerald-400"
                      : wsStatus === "connecting"
                        ? "bg-amber-500/15 text-amber-400"
                        : "bg-red-500/15 text-red-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      wsStatus === "connected"
                        ? "bg-emerald-400"
                        : wsStatus === "connecting"
                          ? "animate-pulse bg-amber-400"
                          : "bg-red-400"
                    }`}
                  />
                  {wsStatus === "connected"
                    ? "Live"
                    : wsStatus === "connecting"
                      ? "Syncing"
                      : "Offline"}
                </span>
              </div>
              <p className="truncate text-[11px] text-muted">
                {selectedChannel?.kind === "dm" && selectedChannel.peer_user
                  ? onlineSet.has(selectedChannel.peer_user.id)
                    ? "Active now"
                    : selectedChannel.peer_user.email
                  : `${teammates.length} member${teammates.length === 1 ? "" : "s"} · ${onlineUserIds.length} online`}
              </p>
            </div>
          </div>

          {selectedChannel && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void startCall(selectedChannel.id, "audio")}
                title="Start Voice Call"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:border-foreground/30"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-400" />
                {!compact && <span>Voice</span>}
              </button>
              <button
                type="button"
                onClick={() => void startCall(selectedChannel.id, "video")}
                title="Start Video Call (Jitsi)"
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition hover:opacity-90"
              >
                <Video className="h-3.5 w-3.5" />
                <span>Call</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Call Banner inside Channel */}
        {activeCallInChannel &&
          activeJoinedCall?.id !== activeCallInChannel.id && (
            <div className="flex items-center justify-between gap-2 border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-emerald-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                {activeCallInChannel.initiator?.full_name || "A teammate"}{" "}
                started a{" "}
                {activeCallInChannel.call_type === "video" ? "video" : "voice"}{" "}
                call
              </span>
              <button
                type="button"
                onClick={() => void acceptCall(activeCallInChannel)}
                className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-emerald-500"
              >
                Join Call
              </button>
            </div>
          )}

        {/* Setup Banner if 0010 migration hasn't been run yet */}
        {setupRequired && (
          <div className="mx-3 mt-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <p className="font-semibold text-amber-300">
              Supabase Team Chat tables not created yet
            </p>
            <p className="mt-1 text-[11px] text-amber-200/90">
              Run{" "}
              <code className="rounded bg-black/40 px-1 py-0.5">
                supabase/migrations/0010_team_chat_and_calls.sql
              </code>{" "}
              in your Supabase SQL Editor, then refresh this page.
            </p>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {isLoading || isLoadingMessages ? (
            <div className="flex h-full items-center justify-center text-xs text-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-foreground">
                No messages yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted">
                Say hi, share a MakiFlow project with a one-click Open button,
                drop a GIPHY sticker, or start a team call.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.message_type === "call_log") {
                return (
                  <div
                    key={msg.id}
                    className="flex items-center justify-center py-1"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 text-[11px] text-muted">
                      <PhoneCall className="h-3 w-3 text-accent" />
                      {msg.body || "Call update"} ·{" "}
                      {formatProjectTimestamp(msg.created_at)}
                    </span>
                  </div>
                );
              }

              const isMine = msg.sender_id === currentUser?.id;
              const senderName =
                msg.sender?.full_name ||
                msg.sender?.email?.split("@")[0] ||
                "Teammate";

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1 ${
                    isMine ? "items-end" : "items-start"
                  }`}
                >
                  <div className="flex items-center gap-1.5 px-1 text-[10px] text-muted">
                    <span className="font-medium text-foreground/80">
                      {isMine ? "You" : senderName}
                    </span>
                    <span>{formatProjectTimestamp(msg.created_at)}</span>
                  </div>

                  {/* Text Message */}
                  {msg.message_type === "text" && msg.body && (
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                        isMine
                          ? "bg-accent text-accent-foreground"
                          : "border border-border bg-surface-elevated text-foreground"
                      }`}
                    >
                      {renderMessageText(msg.body)}
                    </div>
                  )}

                  {/* GIPHY Sticker or GIF */}
                  {msg.message_type === "giphy" && msg.giphy_data && (
                    <div
                      className={`overflow-hidden rounded-2xl ${
                        msg.giphy_data.type === "sticker"
                          ? "bg-transparent p-1"
                          : "border border-border bg-surface-elevated p-1.5"
                      }`}
                    >
                      <img
                        src={msg.giphy_data.media_url}
                        alt={msg.giphy_data.title || "GIPHY sticker"}
                        className="max-h-40 w-auto rounded-xl object-contain"
                      />
                    </div>
                  )}

                  {/* Shared Project Card with Direct Open Button */}
                  {msg.message_type === "project" && (
                    <div className="w-72 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-surface-elevated shadow-md">
                      {msg.project ? (
                        <>
                          <div className="relative aspect-[16/9] w-full bg-black/40">
                            {msg.project.cover_url ? (
                              <img
                                src={msg.project.cover_url}
                                alt={msg.project.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-muted">
                                <Film className="h-7 w-7 opacity-50" />
                              </div>
                            )}
                            <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
                              MakiFlow Project
                            </span>
                          </div>
                          <div className="space-y-2 p-3">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {msg.project.title}
                              </p>
                              {msg.project.client_tag && (
                                <p className="truncate text-[10px] text-muted">
                                  {msg.project.client_tag}
                                </p>
                              )}
                            </div>
                            <Link
                              href={`/projects/${msg.project.id}`}
                              onClick={() => onNavigateToProject?.()}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground transition hover:opacity-90"
                            >
                              Open Project
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </>
                      ) : (
                        <div className="p-3 text-xs text-muted">
                          Shared project (no longer available)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Realtime Typing Indicator */}
        {typingInChannel.length > 0 && (
          <div className="flex items-center gap-2 px-4 pb-1.5 text-[11px] text-muted">
            <span className="inline-flex items-center gap-0.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent" />
            </span>
            <span>
              {typingInChannel.map((u) => u.name).join(", ")}{" "}
              {typingInChannel.length === 1 ? "is" : "are"} typing...
            </span>
          </div>
        )}

        {/* Error banner */}
        {errorMsg && (
          <div className="mx-3 mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-400">
            {errorMsg}
          </div>
        )}

        {/* Composer Bar */}
        <div className="relative border-t border-border p-3">
          {showProjectPicker && (
            <ProjectSharePopover
              projects={projects}
              currentProjectId={currentProjectId}
              onSelectProject={(proj) => {
                setShowProjectPicker(false);
                void sendProjectShare(proj.id);
              }}
              onClose={() => setShowProjectPicker(false)}
            />
          )}

          {showGiphyPicker && (
            <GiphyPickerPopover
              onSelect={(item) => {
                setShowGiphyPicker(false);
                void sendGiphyMedia(item);
              }}
              onClose={() => setShowGiphyPicker(false)}
            />
          )}

          <div className="flex items-end gap-1.5 rounded-2xl border border-border bg-surface-elevated px-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                setShowGiphyPicker(false);
                setShowProjectPicker((v) => !v);
              }}
              title="Share a Project shortcut button"
              className={`rounded-xl p-1.5 transition ${
                showProjectPicker
                  ? "bg-accent text-accent-foreground"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              <FolderKanban className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowProjectPicker(false);
                setShowGiphyPicker((v) => !v);
              }}
              title="Send GIPHY Sticker or GIF"
              className={`rounded-xl p-1.5 transition ${
                showGiphyPicker
                  ? "bg-accent text-accent-foreground"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              <SmilePlus className="h-4 w-4" />
            </button>

            <textarea
              rows={1}
              value={text}
              disabled={setupRequired}
              onChange={(e) => {
                const next = e.target.value;
                setText(next);
                if (selectedChannelId) {
                  sendTyping(selectedChannelId, next.trim().length > 0);
                }
              }}
              onBlur={() => {
                if (selectedChannelId) {
                  sendTyping(selectedChannelId, false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendText();
                }
              }}
              placeholder={
                setupRequired
                  ? "Run 0010_team_chat_and_calls.sql in Supabase first..."
                  : selectedChannel
                    ? `Message ${selectedChannel.display_name}...`
                    : "Message team..."
              }
              className="max-h-28 flex-1 resize-none bg-transparent py-1 text-xs outline-none placeholder:text-muted disabled:opacity-50"
            />

            <button
              type="button"
              disabled={isSending || !text.trim()}
              onClick={() => void handleSendText()}
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground transition hover:opacity-90 disabled:opacity-40"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
