"use client";

import { MessageSquare, PhoneCall } from "lucide-react";
import { useTeamChat } from "./TeamChatContext";

export function TeamChatNavButton() {
  const {
    isAuthenticated,
    unreadCount,
    activeJoinedCall,
    activeCalls,
    toggleDrawer,
    restoreCallModal,
  } = useTeamChat();

  if (!isAuthenticated) return null;

  const liveCallsCount = activeCalls.length;

  return (
    <div className="flex items-center gap-1.5">
      {activeJoinedCall && (
        <button
          type="button"
          onClick={restoreCallModal}
          title="Return to active Jitsi call"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400 transition hover:bg-emerald-500/25"
        >
          <PhoneCall className="h-3.5 w-3.5 animate-pulse" />
          <span className="hidden sm:inline">In Call</span>
        </button>
      )}

      <button
        type="button"
        onClick={toggleDrawer}
        title="Open Team Chat & Calls"
        className="relative inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium transition hover:border-[var(--border-strong)]"
      >
        <MessageSquare className="h-3.5 w-3.5 text-accent" />
        <span className="hidden sm:inline">Team Chat</span>
        {unreadCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
            {unreadCount}
          </span>
        )}
        {unreadCount === 0 && liveCallsCount > 0 && !activeJoinedCall && (
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        )}
      </button>
    </div>
  );
}
