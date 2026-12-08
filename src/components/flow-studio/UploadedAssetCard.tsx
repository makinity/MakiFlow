"use client";

import {
  Check,
  Clapperboard,
  Clock,
  Download,
  Film,
  Maximize2,
  Mic,
  Pin,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import type { MediaAssetDTO } from "@/services/storage.service";
import {
  formatBytes,
  formatDurationSeconds,
  formatProjectTimestamp,
} from "@/utils/formatters";

interface UploadedAssetCardProps {
  asset: MediaAssetDTO;
  isInStoryboard?: boolean;
  onAddToStoryboard?: (assetId: string) => void;
  onAddToPrompt: (asset: MediaAssetDTO) => void;
  onUseAsStartFrame: (asset: MediaAssetDTO) => void;
  onUseAsEndFrame: (asset: MediaAssetDTO) => void;
  onSyncWithVo: (asset: MediaAssetDTO) => void;
  onUseAudioAsset: (asset: MediaAssetDTO) => void;
  onTogglePin: (asset: MediaAssetDTO) => void;
  onDeleteAsset: (asset: MediaAssetDTO) => void;
  onExpandAsset: (asset: MediaAssetDTO) => void;
}

function getSourceBadge(asset: MediaAssetDTO): string {
  if (asset.source_type === "extracted_frame") return "Extracted Frame";
  if (asset.asset_type === "audio") return "Voiceover";
  if (asset.asset_type === "video") return "Uploaded Clip";
  return "Uploaded Image";
}

function getAspectRatioCss(asset: MediaAssetDTO): string | undefined {
  if (asset.width && asset.height && asset.width > 0 && asset.height > 0) {
    return `${asset.width} / ${asset.height}`;
  }
  return undefined;
}

export function UploadedAssetCard({
  asset,
  isInStoryboard = false,
  onAddToStoryboard,
  onAddToPrompt,
  onUseAsStartFrame,
  onUseAsEndFrame,
  onSyncWithVo,
  onUseAudioAsset,
  onTogglePin,
  onDeleteAsset,
  onExpandAsset,
}: UploadedAssetCardProps) {
  const isVideo = asset.asset_type === "video";
  const isAudio = asset.asset_type === "audio";
  const aspectCss = getAspectRatioCss(asset);

  if (asset.is_expired || !asset.access_url) {
    return (
      <div className="mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 bg-surface-elevated/60 px-4 text-center">
          <Clock className="h-5 w-5 text-muted" />
          <p className="text-xs font-medium text-foreground truncate max-w-full">
            {asset.file_name}
          </p>
          <p className="text-[11px] text-muted">Asset expired or unavailable</p>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5 text-[11px] text-muted">
          <span className="font-medium text-foreground">{getSourceBadge(asset)}</span>
          <button
            type="button"
            onClick={() => onDeleteAsset(asset)}
            title="Delete asset"
            className="rounded p-1 text-muted hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/makiflow-asset-id", asset.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      className="group mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-foreground/30 hover:shadow-xl"
    >
      <div
        style={!isVideo && !isAudio && aspectCss ? { aspectRatio: aspectCss } : undefined}
        className="relative w-full overflow-hidden bg-surface-elevated"
      >
        {isAudio ? (
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-2.5 pr-16">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Mic className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">
                  {asset.file_name}
                </p>
                <p className="text-[11px] text-muted">
                  {formatDurationSeconds(asset.duration_seconds)} ·{" "}
                  {formatBytes(asset.file_size_bytes)}
                </p>
              </div>
            </div>
            <audio controls src={asset.access_url} className="h-8 w-full" />
          </div>
        ) : isVideo ? (
          <video
            src={asset.access_url}
            controls
            playsInline
            preload="metadata"
            className="block h-auto w-full bg-black object-contain"
          />
        ) : (
          <img
            src={asset.access_url}
            alt={asset.file_name}
            loading="lazy"
            draggable={false}
            onClick={() => onExpandAsset(asset)}
            className="block h-auto w-full cursor-pointer bg-black object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        )}

        {/* Top badges */}
        {!isAudio && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
              {getSourceBadge(asset)}
            </span>
            {asset.is_pinned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/85 px-2 py-0.5 text-[10px] font-medium text-black">
                <Pin className="h-2.5 w-2.5" />
                Pinned
              </span>
            )}
          </div>
        )}

        {/* Top-right Pin, Expand & Delete buttons */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onTogglePin(asset)}
            title={
              asset.is_pinned
                ? "Unpin (60d expiry)"
                : "Pin permanently in R2"
            }
            className={`rounded-full p-1.5 backdrop-blur transition ${
              asset.is_pinned
                ? "bg-amber-500 text-black"
                : "bg-black/65 text-white hover:bg-black/85"
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
          {!isAudio && (
            <button
              type="button"
              onClick={() => onExpandAsset(asset)}
              title="Expand preview"
              className="rounded-full bg-black/65 p-1.5 text-white backdrop-blur hover:bg-black/85"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteAsset(asset)}
            title="Delete uploaded file from R2"
            className="rounded-full bg-black/65 p-1.5 text-white backdrop-blur hover:bg-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Footer filename + action buttons */}
      <div className="flex flex-col gap-2 p-2.5">
        {!isAudio && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
            <span className="truncate font-medium text-foreground/90">
              {asset.file_name}
            </span>
            <span className="shrink-0">{formatProjectTimestamp(asset.created_at)}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {isAudio ? (
            <button
              type="button"
              onClick={() => onUseAudioAsset(asset)}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
            >
              <Mic className="h-3 w-3" />
              Use VO in Prompt
            </button>
          ) : !isVideo ? (
            <>
              <button
                type="button"
                onClick={() => onAddToPrompt(asset)}
                title="Add image into active prompt bar"
                className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
              >
                <Plus className="h-3 w-3" />
                Add to prompt
              </button>
              <button
                type="button"
                onClick={() => onUseAsStartFrame(asset)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
              >
                <Play className="h-3 w-3" />
                Image to Video
              </button>
              <button
                type="button"
                onClick={() => onUseAsEndFrame(asset)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
              >
                <Film className="h-3 w-3" />
                End Frame
              </button>
              <button
                type="button"
                onClick={() => onSyncWithVo(asset)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
              >
                <Mic className="h-3 w-3" />
                Sync VO
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onSyncWithVo(asset)}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
            >
              <Mic className="h-3 w-3" />
              Sync VO
            </button>
          )}

          {!isAudio && onAddToStoryboard && (
            <button
              type="button"
              onClick={() => onAddToStoryboard(asset.id)}
              title={
                isInStoryboard
                  ? "Already in Storyboard"
                  : "Add to Storyboard sequence"
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                isInStoryboard
                  ? "border-accent/50 bg-accent/15 text-accent"
                  : "border-border bg-surface-elevated text-muted hover:text-foreground"
              }`}
            >
              {isInStoryboard ? (
                <Check className="h-3 w-3" />
              ) : (
                <Clapperboard className="h-3 w-3" />
              )}
              {isInStoryboard ? "In Storyboard" : "+ Storyboard"}
            </button>
          )}

          <a
            href={asset.access_url}
            download={asset.file_name}
            target="_blank"
            rel="noreferrer"
            title="Download file"
            className="ml-auto inline-flex items-center rounded-full border border-border bg-surface-elevated p-1.5 text-muted transition hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
