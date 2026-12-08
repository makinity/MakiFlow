"use client";

import { useRef, useState } from "react";
import {
  Loader2,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { GenerationCardDTO } from "@/services/generation.service";
import type { MediaAssetDTO } from "@/services/storage.service";
import { isPolicyFlaggedError } from "@/utils/moderation";
import { GenerationCard } from "./GenerationCard";
import { UploadedAssetCard } from "./UploadedAssetCard";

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
  assets: MediaAssetDTO[];
  filter: FeedFilter;
  onFilterChange: (next: FeedFilter) => void;
  search: string;
  onSearchChange: (val: string) => void;
  extractingId: string | null;
  storyboardAssetIds?: Set<string>;
  onAddToStoryboard?: (assetId: string, generationId?: string) => void;
  isUploadingToGallery?: boolean;
  onDropFilesToGallery: (files: FileList) => void;
  onPickUploadFiles: () => void;
  onAddToPrompt: (asset: MediaAssetDTO) => void;
  onUseAsStartFrame: (asset: MediaAssetDTO) => void;
  onUseAsEndFrame: (asset: MediaAssetDTO) => void;
  onGrabLastFrame: (generation: GenerationCardDTO) => void;
  onSyncWithVo: (asset: MediaAssetDTO) => void;
  onUseAudioAsset: (asset: MediaAssetDTO) => void;
  onTogglePin: (asset: MediaAssetDTO) => void;
  onDeleteAsset: (asset: MediaAssetDTO) => void;
  onExpandAsset: (asset: MediaAssetDTO) => void;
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

type FeedEntry =
  | { kind: "generation"; createdAt: number; item: GenerationCardDTO }
  | { kind: "asset"; createdAt: number; item: MediaAssetDTO };

export function MediaFeedGrid({
  generations,
  assets,
  filter,
  onFilterChange,
  search,
  onSearchChange,
  extractingId,
  storyboardAssetIds,
  onAddToStoryboard,
  isUploadingToGallery = false,
  onDropFilesToGallery,
  onPickUploadFiles,
  onAddToPrompt,
  onUseAsStartFrame,
  onUseAsEndFrame,
  onGrabLastFrame,
  onSyncWithVo,
  onUseAudioAsset,
  onTogglePin,
  onDeleteAsset,
  onExpandAsset,
  onReusePrompt,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  onExpand,
}: MediaFeedGridProps) {
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  const generationOutputIds = new Set(
    generations
      .map((g) => g.output_asset_id)
      .filter((id): id is string => Boolean(id))
  );

  // Uploaded / extracted assets that are not already represented as generation output cards
  const standaloneAssets = assets.filter(
    (a) => a.source_type !== "ai_generated" && !generationOutputIds.has(a.id)
  );

  const binCount = generations.filter((g) => Boolean(g.deleted_at)).length;
  const flaggedCount = generations.filter(
    (g) =>
      !g.deleted_at &&
      g.status === "failed" &&
      isPolicyFlaggedError(g.error_message)
  ).length;

  const trimmedQuery = search.trim().toLowerCase();

  const filteredGenerations = generations.filter((gen) => {
    const isTrashed = Boolean(gen.deleted_at);
    if (filter === "trash") {
      if (!isTrashed) return false;
    } else if (isTrashed) {
      return false;
    }

    if (trimmedQuery) {
      const matchesPrompt = gen.prompt.toLowerCase().includes(trimmedQuery);
      const matchesModel = (gen.model?.display_name ?? "")
        .toLowerCase()
        .includes(trimmedQuery);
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

  const filteredAssets = standaloneAssets.filter((asset) => {
    if (filter === "trash" || filter === "flagged") return false;

    if (trimmedQuery) {
      if (!asset.file_name.toLowerCase().includes(trimmedQuery)) return false;
    }

    if (filter === "image") return asset.asset_type === "image";
    if (filter === "video") return asset.asset_type === "video";
    if (filter === "pinned") return asset.is_pinned;
    if (filter === "expired") return Boolean(asset.is_expired);
    return true;
  });

  const timeline: FeedEntry[] = [
    ...filteredGenerations.map((item) => ({
      kind: "generation" as const,
      createdAt: new Date(item.created_at).getTime(),
      item,
    })),
    ...filteredAssets.map((item) => ({
      kind: "asset" as const,
      createdAt: new Date(item.created_at).getTime(),
      item,
    })),
  ].sort((a, b) => b.createdAt - a.createdAt);

  const isEmptyProject =
    generations.length === 0 && standaloneAssets.length === 0;

  const isExternalFileDrag = (e: React.DragEvent) =>
    e.dataTransfer.types.includes("Files") &&
    !e.dataTransfer.types.includes("application/makiflow-asset-id");

  return (
    <div
      className="relative min-h-[55vh] space-y-5"
      onDragEnter={(e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dragDepthRef.current += 1;
        setIsDraggingFiles(true);
      }}
      onDragOver={(e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!isExternalFileDrag(e)) return;
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
          setIsDraggingFiles(false);
        }
      }}
      onDrop={(e) => {
        if (!isExternalFileDrag(e)) return;
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingFiles(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFilesToGallery(e.dataTransfer.files);
        }
      }}
    >
      {/* Workspace Drag-and-Drop Overlay */}
      {isDraggingFiles && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-6 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-accent bg-surface/95 px-10 py-8 text-center shadow-2xl">
            <Upload className="h-8 w-8 text-accent" />
            <p className="text-sm font-semibold text-foreground">
              Drop files to add to Project Gallery
            </p>
            <p className="text-xs text-muted">
              Images, videos, and .mp3 voiceovers upload to R2 and appear right here
            </p>
          </div>
        </div>
      )}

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
              {f.id === "flagged" && (
                <ShieldAlert className="h-3 w-3 text-amber-400" />
              )}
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
            placeholder="Filter by prompt, model, or filename..."
            className="w-full rounded-full border border-border bg-surface py-1.5 pr-4 pl-9 text-xs outline-none placeholder:text-muted focus:border-foreground/40"
          />
        </div>
      </div>

      {/* Upload banner when actively uploading directly to gallery */}
      {isUploadingToGallery && (
        <div className="flex items-center gap-2 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs text-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
          <span>Uploading files to Cloudflare R2 gallery...</span>
        </div>
      )}

      {/* Feed Grid */}
      {timeline.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-surface/50 px-6 py-24 text-center">
          <Sparkles className="h-9 w-9 text-muted opacity-60" />
          <h2 className="mt-4 text-base font-medium">
            {isEmptyProject ? "Ready to generate or upload in Flow" : "No matching media"}
          </h2>
          <p className="mt-1.5 max-w-md text-xs text-muted">
            {isEmptyProject
              ? "Drag & drop images, clips, or .mp3 files from File Explorer right onto this canvas, or generate a keyframe in Create Image mode below."
              : "Try switching the filter tab or clearing your search."}
          </p>
          {isEmptyProject && (
            <button
              type="button"
              onClick={onPickUploadFiles}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition hover:border-foreground/40"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload from File Explorer
            </button>
          )}
        </div>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
          {timeline.map((entry) =>
            entry.kind === "generation" ? (
              <GenerationCard
                key={`gen-${entry.item.id}`}
                generation={entry.item}
                isExtractingFrame={extractingId === entry.item.id}
                isInStoryboard={
                  entry.item.output_asset_id
                    ? storyboardAssetIds?.has(entry.item.output_asset_id)
                    : false
                }
                onAddToStoryboard={
                  onAddToStoryboard
                    ? (assetId, genId) => onAddToStoryboard(assetId, genId)
                    : undefined
                }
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
            ) : (
              <UploadedAssetCard
                key={`asset-${entry.item.id}`}
                asset={entry.item}
                isInStoryboard={storyboardAssetIds?.has(entry.item.id)}
                onAddToStoryboard={
                  onAddToStoryboard
                    ? (assetId) => onAddToStoryboard(assetId)
                    : undefined
                }
                onAddToPrompt={onAddToPrompt}
                onUseAsStartFrame={onUseAsStartFrame}
                onUseAsEndFrame={onUseAsEndFrame}
                onSyncWithVo={onSyncWithVo}
                onUseAudioAsset={onUseAudioAsset}
                onTogglePin={onTogglePin}
                onDeleteAsset={onDeleteAsset}
                onExpandAsset={onExpandAsset}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
