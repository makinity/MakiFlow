"use client";

import { Search, ShieldAlert, Sparkles, Trash2 } from "lucide-react";
import type { GenerationCardDTO } from "@/services/generation.service";
import type { MediaAssetDTO } from "@/services/storage.service";
import { isPolicyFlaggedError } from "@/utils/moderation";
import { GenerationCard } from "./GenerationCard";

export type FeedFilter =
  | "all"
  | "image"
  | "video"
  | "pinned"
  | "flagged"
  | "expired"
  | "trash";

interface MediaFeedGridProps {
  generations: GenerationCardDTO[];
  filter: FeedFilter;
  onFilterChange: (next: FeedFilter) => void;
  search: string;
  onSearchChange: (val: string) => void;
  extractingId: string | null;
  onAddToPrompt: (asset: MediaAssetDTO) => void;
  onUseAsStartFrame: (asset: MediaAssetDTO) => void;
  onUseAsEndFrame: (asset: MediaAssetDTO) => void;
  onGrabLastFrame: (generation: GenerationCardDTO) => void;
  onSyncWithVo: (asset: MediaAssetDTO) => void;
  onTogglePin: (asset: MediaAssetDTO) => void;
  onReusePrompt: (generation: GenerationCardDTO) => void;
  onMoveToTrash: (generation: GenerationCardDTO) => void;
  onRestoreFromTrash: (generation: GenerationCardDTO) => void;
  onDeleteForever: (generation: GenerationCardDTO) => void;
  onExpand: (generation: GenerationCardDTO) => void;
}

const FILTERS: { id: FeedFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "image", label: "Images" },
  { id: "video", label: "Videos" },
  { id: "pinned", label: "Pinned" },
  { id: "flagged", label: "Flagged" },
  { id: "expired", label: "Expired" },
  { id: "trash", label: "Bin" },
];

export function MediaFeedGrid({
  generations,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  extractingId,
  onAddToPrompt,
  onUseAsStartFrame,
  onUseAsEndFrame,
  onGrabLastFrame,
  onSyncWithVo,
  onTogglePin,
  onReusePrompt,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  onExpand,
}: MediaFeedGridProps) {
  const binCount = generations.filter((g) => Boolean(g.deleted_at)).length;
  const flaggedCount = generations.filter(
    (g) =>
      !g.deleted_at &&
      g.status === "failed" &&
      isPolicyFlaggedError(g.error_message)
  ).length;

  const filtered = generations.filter((gen) => {
    const isTrashed = Boolean(gen.deleted_at);
    if (filter === "trash") {
      if (!isTrashed) return false;
    } else if (isTrashed) {
      return false;
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const matchesPrompt = gen.prompt.toLowerCase().includes(q);
      const matchesModel = (gen.model?.display_name ?? "")
        .toLowerCase()
        .includes(q);
      if (!matchesPrompt && !matchesModel) return false;
    }

    if (filter === "image") return gen.mode === "create_image";
    if (filter === "video") return gen.mode !== "create_image";
    if (filter === "pinned") return gen.output_asset?.is_pinned === true;
    if (filter === "flagged") {
      return gen.status === "failed" && isPolicyFlaggedError(gen.error_message);
    }
    if (filter === "expired") {
      return Boolean(gen.output_asset?.is_expired);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Filter + Prompt Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === f.id
                  ? "bg-accent text-accent-foreground"
                  : "border border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {f.id === "trash" && <Trash2 className="h-3 w-3" />}
              {f.id === "flagged" && <ShieldAlert className="h-3 w-3 text-amber-400" />}
              {f.label}
              {f.id === "flagged" && flaggedCount > 0 && (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] text-amber-300">
                  {flaggedCount}
                </span>
              )}
              {f.id === "trash" && binCount > 0 && (
                <span className="rounded-full bg-black/20 px-1.5 py-0.2 text-[10px]">
                  {binCount}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter by prompt or model..."
            className="w-full rounded-full border border-border bg-surface py-1.5 pr-4 pl-9 text-xs outline-none placeholder:text-muted focus:border-foreground/40"
          />
        </div>
      </div>

      {/* Feed Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/50 px-6 py-24 text-center">
          <Sparkles className="h-9 w-9 text-muted opacity-60" />
          <h2 className="mt-4 text-base font-medium">
            {generations.length === 0
              ? "Ready to generate in Flow"
              : "No matching shots"}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-muted">
            {generations.length === 0
              ? "Start in Create Image mode below, then hover any finished keyframe to send it to Start Frame or sync it with an .mp3 VO."
              : "Try switching the filter tab or clearing your prompt search."}
          </p>
        </div>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {filtered.map((gen) => (
            <GenerationCard
              key={gen.id}
              generation={gen}
              isExtractingFrame={extractingId === gen.id}
              onAddToPrompt={onAddToPrompt}
              onUseAsStartFrame={onUseAsStartFrame}
              onUseAsEndFrame={onUseAsEndFrame}
              onGrabLastFrame={onGrabLastFrame}
              onSyncWithVo={onSyncWithVo}
              onTogglePin={onTogglePin}
              onReusePrompt={onReusePrompt}
              onMoveToTrash={onMoveToTrash}
              onRestoreFromTrash={onRestoreFromTrash}
              onDeleteForever={onDeleteForever}
              onExpand={onExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
}
