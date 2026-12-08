"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  Film,
  Loader2,
  X,
} from "lucide-react";
import type { StoryboardItemDTO } from "@/services/storyboard.service";
import type { MediaAssetDTO } from "@/services/storage.service";
import { formatDurationSeconds } from "@/utils/formatters";

interface StoryboardStripProps {
  items: StoryboardItemDTO[];
  isExporting: boolean;
  onAddAsset: (assetId: string) => void;
  onReorder: (orderedIds: string[]) => void;
  onRemove: (itemId: string) => void;
  onExportStoryboardZip: () => void;
  onPreviewAsset: (asset: MediaAssetDTO) => void;
}

export function StoryboardStrip({
  items,
  isExporting,
  onAddAsset,
  onReorder,
  onRemove,
  onExportStoryboardZip,
  onPreviewAsset,
}: StoryboardStripProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);

  const totalSeconds = items.reduce(
    (sum, item) => sum + (item.asset?.duration_seconds ?? 0),
    0
  );

  const moveItem = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onReorder(next.map((i) => i.id));
  };

  const handleDropOnCard = (targetIndex: number) => {
    if (!draggedItemId) return;
    const fromIndex = items.findIndex((i) => i.id === draggedItemId);
    if (fromIndex === -1 || fromIndex === targetIndex) {
      setDraggedItemId(null);
      return;
    }
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(targetIndex, 0, moved);
    setDraggedItemId(null);
    onReorder(next.map((i) => i.id));
  };

  return (
    <div
      className="fixed right-5 bottom-40 z-30 flex flex-col items-end gap-2.5"
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes("application/makiflow-asset-id")) {
          e.preventDefault();
          setIsDragOver(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("application/makiflow-asset-id")) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setIsDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsDragOver(false);
        }
      }}
      onDrop={(e) => {
        setIsDragOver(false);
        const assetId = e.dataTransfer.getData("application/makiflow-asset-id");
        if (assetId) {
          e.preventDefault();
          e.stopPropagation();
          onAddAsset(assetId);
          setIsOpen(true);
        }
      }}
    >
      {/* Expanded Floating Storyboard Panel */}
      {isOpen && (
        <div
          className={`w-[min(92vw,34rem)] overflow-hidden rounded-3xl border bg-surface/95 shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl transition ${
            isDragOver
              ? "border-accent ring-2 ring-accent/50"
              : "border-[var(--border-strong)]"
          }`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-accent" />
              <span className="text-xs font-semibold text-foreground">
                Storyboard
              </span>
              <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 text-[10px] font-medium text-muted">
                {items.length} shot{items.length === 1 ? "" : "s"}
                {totalSeconds > 0
                  ? ` · ${formatDurationSeconds(totalSeconds)}`
                  : ""}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {items.length > 0 && (
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onExportStoryboardZip}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {isExporting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Download className="h-3 w-3" />
                  )}
                  Export ZIP
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize storyboard"
                className="rounded-full p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3">
            {items.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted">
                Drag any video or image card onto the Storyboard icon, or click{" "}
                <span className="font-medium text-foreground">+ Storyboard</span>.
              </p>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {items.map((item, idx) => {
                  const asset = item.asset;
                  const numLabel = String(idx + 1).padStart(2, "0");
                  const isVideo = asset?.asset_type === "video";

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedItemId(item.id);
                        e.dataTransfer.setData(
                          "application/makiflow-storyboard-id",
                          item.id
                        );
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragOver={(e) => {
                        if (draggedItemId) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleDropOnCard(idx);
                      }}
                      onDragEnd={() => setDraggedItemId(null)}
                      className={`group relative w-32 shrink-0 cursor-grab overflow-hidden rounded-2xl border bg-surface-elevated transition active:cursor-grabbing ${
                        draggedItemId === item.id
                          ? "border-accent opacity-50"
                          : "border-border hover:border-foreground/30"
                      }`}
                    >
                      <span className="pointer-events-none absolute top-1.5 left-1.5 z-10 rounded-full bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur">
                        {numLabel}
                      </span>

                      <button
                        type="button"
                        onClick={() => onRemove(item.id)}
                        title="Remove from storyboard"
                        className="absolute top-1.5 right-1.5 z-10 rounded-full bg-black/75 p-1 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>

                      <div
                        onClick={() => asset && onPreviewAsset(asset)}
                        className="aspect-video w-full cursor-pointer bg-black"
                      >
                        {asset?.access_url ? (
                          isVideo ? (
                            <video
                              src={asset.access_url}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={asset.access_url}
                              alt={asset.file_name}
                              className="h-full w-full object-cover"
                            />
                          )
                        ) : (
                          <div className="flex h-full items-center justify-center text-muted">
                            <Film className="h-4 w-4 opacity-50" />
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1 px-2 py-1">
                        <span className="truncate text-[10px] text-muted">
                          {asset?.file_name ?? "Shot"}
                        </span>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveItem(idx, -1)}
                            aria-label="Move left"
                            className="rounded p-0.5 text-muted hover:text-foreground disabled:opacity-25"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => moveItem(idx, 1)}
                            aria-label="Move right"
                            className="rounded p-0.5 text-muted hover:text-foreground disabled:opacity-25"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Storyboard Icon Button (Drop Target) */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        onDragEnter={(e) => {
          if (e.dataTransfer.types.includes("application/makiflow-asset-id")) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("application/makiflow-asset-id")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          setIsDragOver(false);
          const assetId = e.dataTransfer.getData("application/makiflow-asset-id");
          if (assetId) {
            e.preventDefault();
            e.stopPropagation();
            onAddAsset(assetId);
            setIsOpen(true);
          }
        }}
        title="Storyboard Sequence — drag shots here or click to open"
        className={`relative flex h-12 items-center gap-2 rounded-full border px-4 shadow-[0_10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl transition ${
          isDragOver
            ? "scale-105 border-accent bg-accent text-accent-foreground shadow-[0_0_28px_rgba(59,130,246,0.65)]"
            : isOpen
              ? "border-accent/60 bg-surface-elevated text-foreground"
              : "border-[var(--border-strong)] bg-surface/95 text-foreground hover:border-accent/60"
        }`}
      >
        <Clapperboard
          className={`pointer-events-none h-4 w-4 ${isDragOver ? "text-accent-foreground" : "text-accent"}`}
        />
        <span className="pointer-events-none text-xs font-semibold">
          {isDragOver ? "Drop to Add" : "Storyboard"}
        </span>
        {items.length > 0 && (
          <span
            className={`pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
              isDragOver
                ? "bg-white/25 text-white"
                : "bg-accent text-accent-foreground"
            }`}
          >
            {items.length}
          </span>
        )}
      </button>
    </div>
  );
}
