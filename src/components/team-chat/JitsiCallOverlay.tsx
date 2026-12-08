"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Maximize2,
  Minimize2,
  PhoneOff,
  Video,
} from "lucide-react";
import type { JitsiJoinConfig } from "@/services/jaas.service";
import type { ChatCallDTO, TeammateSummary } from "@/services/chat.service";

interface JitsiApiInstance {
  addEventListener: (event: string, handler: () => void) => void;
  dispose: () => void;
}

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (
      domain: string,
      options: Record<string, unknown>
    ) => JitsiApiInstance;
  }
}

function loadExternalScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`
    );
    if (existing && window.JitsiMeetExternalAPI) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Jitsi Meet external_api.js"));
    document.body.appendChild(script);
  });
}

interface JitsiCallOverlayProps {
  call: ChatCallDTO;
  joinConfig: JitsiJoinConfig;
  currentUser: TeammateSummary;
  isMinimized: boolean;
  onToggleMinimize: () => void;
  onLeave: () => void;
  onEndForAll: () => void;
}

export function JitsiCallOverlay({
  call,
  joinConfig,
  currentUser,
  isMinimized,
  onToggleMinimize,
  onLeave,
  onEndForAll,
}: JitsiCallOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<JitsiApiInstance | null>(null);
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;

  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    setLoadError(null);
    setIsReady(false);

    async function mountJitsi() {
      try {
        await loadExternalScript(joinConfig.scriptUrl);
        if (disposed || !containerRef.current || !window.JitsiMeetExternalAPI) {
          return;
        }

        containerRef.current.innerHTML = "";
        const apiOptions: Record<string, unknown> = {
          roomName: joinConfig.fullRoomName,
          parentNode: containerRef.current,
          width: "100%",
          height: "100%",
          userInfo: {
            displayName: currentUser.full_name || currentUser.email,
            email: currentUser.email,
            avatarUrl: currentUser.avatar_url || "",
          },
          configOverwrite: {
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            startWithAudioMuted: false,
            startWithVideoMuted: call.call_type === "audio",
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: {
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            SHOW_POWERED_BY: false,
            JITSI_WATERMARK_LINK: "",
            BRAND_WATERMARK_LINK: "",
            MOBILE_APP_PROMO: false,
            APP_NAME: "MakiFlow",
          },
        };

        if (joinConfig.jwt) {
          apiOptions.jwt = joinConfig.jwt;
        }

        const api = new window.JitsiMeetExternalAPI(
          joinConfig.domain,
          apiOptions
        );

        api.addEventListener("videoConferenceLeft", () => {
          onLeaveRef.current();
        });

        apiRef.current = api;
        setIsReady(true);
      } catch (err) {
        if (!disposed) {
          setLoadError(
            err instanceof Error ? err.message : "Could not start Jitsi call."
          );
        }
      }
    }

    void mountJitsi();

    return () => {
      disposed = true;
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore dispose error
        }
        apiRef.current = null;
      }
    };
  }, [
    call.id,
    call.call_type,
    currentUser.avatar_url,
    currentUser.email,
    currentUser.full_name,
    joinConfig.domain,
    joinConfig.fullRoomName,
    joinConfig.jwt,
    joinConfig.scriptUrl,
  ]);

  return (
    <div
      className={
        isMinimized
          ? "fixed right-4 bottom-4 z-50 flex h-64 w-80 flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-surface shadow-2xl sm:w-96"
          : "fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
      }
    >
      <div
        className={
          isMinimized
            ? "flex h-full w-full flex-col"
            : "flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-surface shadow-2xl"
        }
      >
        {/* Call Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-elevated px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-400" />
            <Video className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="truncate text-xs font-semibold text-foreground">
              {call.channel_name} ·{" "}
              {call.call_type === "video" ? "Video Call" : "Voice Call"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMinimize}
              title={isMinimized ? "Expand call" : "Minimize to corner"}
              className="rounded-full border border-border bg-surface p-1.5 text-muted transition hover:text-foreground"
            >
              {isMinimized ? (
                <Maximize2 className="h-3.5 w-3.5" />
              ) : (
                <Minimize2 className="h-3.5 w-3.5" />
              )}
            </button>

            {call.initiator_id === currentUser.id && !isMinimized && (
              <button
                type="button"
                onClick={onEndForAll}
                className="rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-[11px] font-medium text-red-400 transition hover:bg-red-500/25"
              >
                End All
              </button>
            )}

            <button
              type="button"
              onClick={onLeave}
              className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-[11px] font-medium text-white transition hover:bg-red-500"
            >
              <PhoneOff className="h-3 w-3" />
              {!isMinimized && "Leave"}
            </button>
          </div>
        </div>

        {/* Jitsi Container */}
        <div className="relative flex-1 bg-black">
          {!isReady && !loadError && (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-white/80">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Connecting to Jitsi Meet...
            </div>
          )}
          {loadError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-red-300">
              <p>{loadError}</p>
            </div>
          )}
          <div ref={containerRef} className="h-full w-full" />
        </div>
      </div>
    </div>
  );
}
