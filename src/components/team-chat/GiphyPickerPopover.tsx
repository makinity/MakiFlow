"use client";

import { useEffect, useState } from "react";
import { Loader2, Search, Sticker, X } from "lucide-react";
import type { GiphyMediaPayload } from "@/types/database";

interface GiphyPickerPopoverProps {
  onSelect: (item: GiphyMediaPayload) => void;
  onClose: () => void;
}

export function GiphyPickerPopover({
  onSelect,
  onClose,
}: GiphyPickerPopoverProps) {
  const [tab, setTab] = useState<"sticker" | "gif">("sticker");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<GiphyMediaPayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const mode = query.trim() ? "search" : "trending";
        const sp = new URLSearchParams({
          mode,
          type: tab,
          limit: "24",
        });
        if (query.trim()) {
          sp.set("q", query.trim());
        }

        const res = await fetch(`/api/chat/giphy?${sp.toString()}`);
        const json = (await res.json()) as {
          success: boolean;
          message?: string;
          data?: GiphyMediaPayload[];
        };

        if (!res.ok || !json.success) {
          throw new Error(json.message || "Unable to load GIPHY media.");
        }
        if (!cancelled) {
          setItems(json.data ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load stickers."
          );
          setItems([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, query.trim() ? 280 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, query]);

  return (
    <div className="absolute bottom-full left-0 z-50 mb-2 w-80 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-surface shadow-2xl sm:w-96">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab("sticker")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              tab === "sticker"
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Sticker className="h-3 w-3" />
            Stickers
          </button>
          <button
            type="button"
            onClick={() => setTab("gif")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              tab === "gif"
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            GIFs
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close sticker picker"
          className="rounded-full p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="border-b border-border p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === "sticker"
                ? "Search GIPHY stickers..."
                : "Search GIPHY GIFs..."
            }
            autoFocus
            className="w-full rounded-xl border border-border bg-surface-elevated py-1.5 pr-3 pl-8 text-xs outline-none placeholder:text-muted focus:border-accent/60"
          />
        </div>
      </div>

      <div className="h-64 overflow-y-auto p-2">
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs text-muted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading {tab === "sticker" ? "stickers" : "GIFs"}...
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center text-xs text-amber-400">
            <p>{error}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-muted">
            No {tab === "sticker" ? "stickers" : "GIFs"} found.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                title={item.title || "Send"}
                className="group relative flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-transparent bg-surface-elevated/70 p-1 transition hover:border-accent/60 hover:bg-surface-elevated"
              >
                <img
                  src={item.preview_url || item.media_url}
                  alt={item.title}
                  loading="lazy"
                  className="max-h-full max-w-full object-contain transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-border bg-surface-elevated/40 px-3 py-1 text-right text-[10px] text-muted">
        Powered by GIPHY
      </div>
    </div>
  );
}
