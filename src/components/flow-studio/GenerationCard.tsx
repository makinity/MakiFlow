"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Clapperboard,
  Clock,
  Download,
  Film,
  Loader2,
  Maximize2,
  Mic,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react";
import type { GenerationCardDTO } from "@/services/generation.service";
import type { MediaAssetDTO } from "@/services/storage.service";
import { formatProjectTimestamp } from "@/utils/formatters";
import { isPolicyFlaggedError } from "@/utils/moderation";

interface GenerationCardProps {
  generation: GenerationCardDTO;
  isExtractingFrame: boolean;
  isInStoryboard?: boolean;
  onAddToStoryboard?: (assetId: string, generationId: string) => void;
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

function getAspectRatioCss(generation: GenerationCardDTO): string {
  const ratio = generation.params?.aspect_ratio;
  if (typeof ratio === "string" && /^\d+:\d+$/.test(ratio)) {
    const [w, h] = ratio.split(":");
    return `${w} / ${h}`;
  }
  if (generation.output_asset?.width && generation.output_asset?.height) {
    return `${generation.output_asset.width} / ${generation.output_asset.height}`;
  }
  return "16 / 9";
}

function computeEstimatedProgress(generation: GenerationCardDTO): number {
  const createdMs = new Date(generation.created_at).getTime();
  const elapsedSec = Number.isNaN(createdMs)
    ? 0
    : Math.max(0, (Date.now() - createdMs) / 1000);

  if (generation.status === "queued" && elapsedSec < 3) {
    return Math.min(8, Math.max(1, Math.round(elapsedSec * 3)));
  }

  const timeConstantSec =
    generation.mode === "create_image"
      ? 10
      : generation.mode === "voiceover_sync"
        ? 45
        : 32;

  const pct = 99 * (1 - Math.exp(-elapsedSec / timeConstantSec));
  return Math.min(99, Math.max(2, Math.round(pct)));
}

function GenerationProgressOverlay({
  generation,
  modelLabel,
  aspectCss,
}: {
  generation: GenerationCardDTO;
  modelLabel: string;
  aspectCss: string;
}) {
  const [percent, setPercent] = useState<number>(() =>
    computeEstimatedProgress(generation)
  );

  useEffect(() => {
    setPercent(computeEstimatedProgress(generation));
    const timer = setInterval(() => {
      setPercent(computeEstimatedProgress(generation));
    }, 300);
    return () => clearInterval(timer);
  }, [generation]);

  const stageLabel =
    generation.status === "queued"
      ? "Queued"
      : percent >= 90
        ? "Finalizing"
        : "Generating";

  return (
    <div
      style={{ aspectRatio: aspectCss }}
      className="relative flex w-full flex-col items-center justify-center overflow-hidden bg-surface-elevated"
    >
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-surface-elevated via-surface to-surface-elevated opacity-80" />

      <div className="pointer-events-none absolute top-2.5 left-2.5">
        <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
          {modelLabel}
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <span className="text-gradient font-mono text-3xl font-bold tracking-tight tabular-nums">
          {percent}%
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur">
          <Loader2 className="h-3 w-3 animate-spin text-accent" />
          {stageLabel}...
        </span>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-1 bg-black/25 dark:bg-white/10">
        <div
          className="h-full bg-accent transition-all duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function GenerationCard({
  generation,
  isExtractingFrame,
  isInStoryboard = false,
  onAddToStoryboard,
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
}: GenerationCardProps) {
  const output = generation.output_asset;
  const modelLabel = generation.model?.display_name ?? "AI Model";
  const aspectCss = getAspectRatioCss(generation);
  const isTrashed = Boolean(generation.deleted_at);

  const daysLeftInBin = generation.purge_after
    ? Math.max(
        1,
        Math.ceil(
          (new Date(generation.purge_after).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 7;

  // 1. Queued / Processing loading skeleton with Flow-style live percentage
  if (generation.status === "queued" || generation.status === "processing") {
    return (
      <div className="mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
        <GenerationProgressOverlay
          generation={generation}
          modelLabel={modelLabel}
          aspectCss={aspectCss}
        />
        <div className="flex items-center justify-between px-3 py-2.5 text-[11px] text-muted">
          <span className="font-medium text-foreground">{modelLabel}</span>
          <div className="flex items-center gap-2">
            <span>{formatProjectTimestamp(generation.created_at)}</span>
            {!isTrashed ? (
              <button
                type="button"
                onClick={() => onMoveToTrash(generation)}
                title="Move to Bin"
                className="rounded p-1 text-muted hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDeleteForever(generation)}
                title="Delete Forever"
                className="rounded p-1 text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 2. Flagged by Safety / Policy vs Technical Failure state
  if (generation.status === "failed") {
    const isFlagged = isPolicyFlaggedError(generation.error_message);

    return (
      <div
        className={`mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border bg-surface ${
          isFlagged ? "border-amber-500/40" : "border-red-500/30"
        }`}
      >
        <div
          style={{ aspectRatio: aspectCss }}
          className={`relative flex w-full flex-col items-center justify-center gap-2 px-5 text-center ${
            isFlagged ? "bg-amber-500/5" : "bg-red-500/5"
          }`}
        >
          <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
            <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
              {modelLabel}
            </span>
            {isFlagged && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-semibold text-black">
                <ShieldAlert className="h-2.5 w-2.5" />
                Flagged
              </span>
            )}
          </div>

          {isFlagged ? (
            <>
              <ShieldAlert className="h-7 w-7 text-amber-400" />
              <p className="text-xs font-semibold text-amber-300">
                Blocked by Content Safety Policy
              </p>
              <p className="max-w-[260px] text-[11px] leading-relaxed text-muted">
                No credits were charged. Adjust sensitive wording or reference
                images and try again.
              </p>
              <p className="line-clamp-2 max-w-[260px] rounded-lg bg-black/25 px-2.5 py-1 text-[10px] text-amber-200/80">
                {generation.error_message}
              </p>
            </>
          ) : (
            <>
              <AlertCircle className="h-6 w-6 text-red-400" />
              <p className="text-xs font-medium text-red-300">
                Generation failed
              </p>
              <p className="line-clamp-2 text-[11px] text-red-400/80">
                {generation.error_message || "Unknown generation error"}
              </p>
            </>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 p-3">
          <span className="text-[11px] font-medium text-muted">
            {formatProjectTimestamp(generation.created_at)}
          </span>
          <div className="flex items-center gap-1.5">
            {!isTrashed ? (
              <>
                <button
                  type="button"
                  onClick={() => onReusePrompt(generation)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    isFlagged
                      ? "bg-amber-500 text-black hover:brightness-110"
                      : "border border-border bg-surface-elevated hover:text-foreground"
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  {isFlagged ? "Tweak Prompt" : "Retry"}
                </button>
                <button
                  type="button"
                  onClick={() => onMoveToTrash(generation)}
                  title="Move to Bin"
                  className="rounded-full border border-border bg-surface-elevated p-1.5 text-muted hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onDeleteForever(generation)}
                className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2.5 py-1 text-[11px] font-medium text-red-300"
              >
                <Trash2 className="h-3 w-3" />
                Delete Forever
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Expired after 60 days state
  if (!output || output.is_expired || !output.access_url) {
    return (
      <div className="mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
        <div
          style={{ aspectRatio: aspectCss }}
          className="flex w-full flex-col items-center justify-center gap-2 bg-surface-elevated/60 px-4 text-center"
        >
          <Clock className="h-6 w-6 text-muted" />
          <p className="text-xs font-medium text-foreground">
            Media expired after 60 days
          </p>
          <p className="text-[11px] text-muted">
            Prompt &amp; model settings are preserved.
          </p>
          <button
            type="button"
            onClick={() => onReusePrompt(generation)}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
          >
            <RotateCcw className="h-3 w-3" />
            Re-run with same settings
          </button>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5 text-[11px] text-muted">
          <span className="font-medium text-foreground">{modelLabel}</span>
          <div className="flex items-center gap-2">
            <span>{formatProjectTimestamp(generation.created_at)}</span>
            {!isTrashed ? (
              <button
                type="button"
                onClick={() => onMoveToTrash(generation)}
                title="Move to Bin"
                className="rounded p-1 text-muted hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDeleteForever(generation)}
                title="Delete Forever"
                className="rounded p-1 text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isVideo = output.asset_type === "video";

  // 4. Completed Image / Video Card
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/makiflow-asset-id", output.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      className="group mb-4 break-inside-avoid flex flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-foreground/30 hover:shadow-xl"
    >
      <div
        style={!isVideo ? { aspectRatio: aspectCss } : undefined}
        className="relative w-full overflow-hidden bg-black"
      >
        {isVideo ? (
          <video
            src={output.access_url}
            controls
            playsInline
            preload="metadata"
            className="block h-auto w-full object-contain"
          />
        ) : (
          <img
            src={output.access_url}
            alt={generation.prompt || "Generated image"}
            draggable={false}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        )}

        {/* Top badges */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            {modelLabel}
          </span>
          {generation.audio_asset && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/80 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
              <Mic className="h-2.5 w-2.5" />
              VO
            </span>
          )}
          {output.is_pinned && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/85 px-2 py-0.5 text-[10px] font-medium text-black">
              <Pin className="h-2.5 w-2.5" />
              Pinned
            </span>
          )}
        </div>

        {/* Top-right Pin, Expand & Move to Bin buttons */}
        {!isTrashed ? (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
            <button
              type="button"
              onClick={() => onTogglePin(output)}
              title={
                output.is_pinned
                  ? "Unpin (60d expiry)"
                  : "Pin permanently in R2"
              }
              className={`rounded-full p-1.5 backdrop-blur transition ${
                output.is_pinned
                  ? "bg-amber-500 text-black"
                  : "bg-black/65 text-white hover:bg-black/85"
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onExpand(generation)}
              title="Expand preview"
              className="rounded-full bg-black/65 p-1.5 text-white backdrop-blur hover:bg-black/85"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onMoveToTrash(generation)}
              title="Move to Bin (auto-deletes from R2 in 7d)"
              className="rounded-full bg-black/65 p-1.5 text-white backdrop-blur hover:bg-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="absolute top-2.5 right-2.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            Deletes in {daysLeftInBin}d
          </div>
        )}
      </div>

      {/* Compact Flow Action Bar (or Bin Restore/Delete actions) */}
      <div className="flex flex-col gap-2 p-2.5">
        {isTrashed ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onRestoreFromTrash(generation)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
            >
              <Undo2 className="h-3 w-3" />
              Restore
            </button>
            <button
              type="button"
              onClick={() => onDeleteForever(generation)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-[11px] font-medium text-red-400 transition hover:bg-red-500/20"
            >
              <Trash2 className="h-3 w-3" />
              Delete Forever
            </button>
          </div>
        ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {!isVideo ? (
            <>
              <button
                type="button"
                onClick={() => onAddToPrompt(output)}
                title="Add image into active prompt bar"
                className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90"
              >
                <Plus className="h-3 w-3" />
                Add to prompt
              </button>
              <button
                type="button"
                onClick={() => onUseAsStartFrame(output)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
              >
                <Play className="h-3 w-3" />
                Image to Video
              </button>
              <button
                type="button"
                onClick={() => onUseAsEndFrame(output)}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
              >
                <Film className="h-3 w-3" />
                End Frame
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isExtractingFrame}
              onClick={() => onGrabLastFrame(generation)}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
            >
              {isExtractingFrame ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Scissors className="h-3 w-3" />
              )}
              Grab Last Frame
            </button>
          )}

          <button
            type="button"
            onClick={() => onSyncWithVo(output)}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium transition hover:border-foreground/40"
          >
            <Mic className="h-3 w-3" />
            Sync VO
          </button>

          <button
            type="button"
            onClick={() => onReusePrompt(generation)}
            title="Restore prompt & settings"
            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-muted transition hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Reuse
          </button>

          {onAddToStoryboard && (
            <button
              type="button"
              onClick={() => onAddToStoryboard(output.id, generation.id)}
              title={
                isInStoryboard
                  ? "Already in Storyboard"
                  : "Add shot to Storyboard sequence"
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
            href={output.access_url}
            download={output.file_name}
            target="_blank"
            rel="noreferrer"
            title="Download file"
            className="ml-auto inline-flex items-center rounded-full border border-border bg-surface-elevated p-1.5 text-muted transition hover:text-foreground"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
        </div>
        )}
      </div>
    </div>
  );
}
