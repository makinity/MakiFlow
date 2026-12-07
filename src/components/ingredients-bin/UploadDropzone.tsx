"use client";

import { Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { MediaAssetDTO } from "@/services/storage.service";
import { uploadProjectAssetFile } from "@/utils/uploadAsset";

interface UploadDropzoneProps {
  projectId: string;
  mode: "ingredient" | "vo";
  onUploaded: (asset: MediaAssetDTO) => void;
}

export function UploadDropzone({
  projectId,
  mode,
  onUploaded,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const accept =
    mode === "vo"
      ? "audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/aac,audio/ogg,.mp3,.wav,.m4a"
      : "image/png,image/jpeg,image/webp,video/mp4,video/webm";

  const handleFilesSelected = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    setErrorMsg(null);
    setIsUploading(true);

    try {
      for (const file of fileList) {
        const asset = await uploadProjectAssetFile({
          file,
          projectId,
          preferredMode: mode,
        });
        onUploaded(asset);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
          }
        }}
      />

      <button
        type="button"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-4 text-xs font-medium transition disabled:opacity-50 ${
          isDragging
            ? "border-accent bg-accent/15 text-foreground"
            : "border-border bg-surface-elevated/50 text-muted hover:border-foreground/40 hover:text-foreground"
        }`}
      >
        {isUploading ? (
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Uploading to Cloudflare R2...</span>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              <span>
                {mode === "vo"
                  ? "Drop .mp3 / audio here or click to browse"
                  : "Drop image / clip here or click to browse"}
              </span>
            </div>
            <span className="text-[10px] opacity-75">
              Drag directly from File Explorer
            </span>
          </>
        )}
      </button>

      {errorMsg && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
