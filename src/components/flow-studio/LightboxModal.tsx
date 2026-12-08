"use client";

import { Download, Mic, Pin, Play, RotateCcw, Scissors, X } from "lucide-react";
import type { GenerationCardDTO } from "@/services/generation.service";
import type { MediaAssetDTO } from "@/services/storage.service";

interface LightboxModalProps {
  generation: GenerationCardDTO | null;
  asset?: MediaAssetDTO | null;
  onClose: () => void;
  onUseAsStartFrame: (asset: MediaAssetDTO) => void;
  onGrabLastFrame: (generation: GenerationCardDTO) => void;
  onTogglePin: (asset: MediaAssetDTO) => void;
  onReusePrompt: (generation: GenerationCardDTO) => void;
}

export function LightboxModal({
  generation,
  asset: standaloneAsset = null,
  onClose,
  onUseAsStartFrame,
  onGrabLastFrame,
  onTogglePin,
  onReusePrompt,
}: LightboxModalProps) {
  const asset = generation?.output_asset ?? standaloneAsset;
  if (!asset?.access_url) return null;

  const isVideo = asset.asset_type === "video";
  const titleLabel = generation
    ? generation.model?.display_name ?? "Preview"
    : asset.source_type === "extracted_frame"
      ? "Extracted Frame"
      : "Uploaded Reference";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">{titleLabel}</span>
            {generation?.audio_asset && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-400">
                <Mic className="h-3 w-3" />
                {generation.audio_asset.file_name}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-full p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-hidden bg-black p-4">
          {isVideo ? (
            <video
              src={asset.access_url ?? undefined}
              controls
              autoPlay
              className="max-h-[65vh] w-full object-contain"
            />
          ) : (
            <img
              src={asset.access_url ?? undefined}
              alt={generation?.prompt || asset.file_name || "Preview"}
              className="max-h-[65vh] w-auto object-contain"
            />
          )}
        </div>

        <div className="space-y-3 border-t border-border px-5 py-4">
          <p className="text-sm text-foreground">
            {generation
              ? generation.prompt || "(No text prompt — VO / Frame driven)"
              : asset.file_name}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {!isVideo ? (
              <button
                type="button"
                onClick={() => {
                  onUseAsStartFrame(asset);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-foreground"
              >
                <Play className="h-3.5 w-3.5" />
                Use as Start Frame
              </button>
            ) : generation ? (
              <button
                type="button"
                onClick={() => {
                  onGrabLastFrame(generation);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-foreground"
              >
                <Scissors className="h-3.5 w-3.5" />
                Grab Last Frame
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onTogglePin(asset)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-4 py-1.5 text-xs font-medium"
            >
              <Pin className="h-3.5 w-3.5" />
              {asset.is_pinned ? "Pinned (Permanent)" : "Pin Permanently"}
            </button>

            {generation && (
              <button
                type="button"
                onClick={() => {
                  onReusePrompt(generation);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-4 py-1.5 text-xs font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reuse Prompt
              </button>
            )}

            <a
              href={asset.access_url ?? undefined}
              download={asset.file_name}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-4 py-1.5 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
