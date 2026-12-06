"use client";

import { Check, Loader2, Plus, Power, X } from "lucide-react";
import { useState } from "react";
import type { AiModel, ModelCategory } from "@/types/database";

export function ModelManagerClient({
  initialModels,
}: {
  initialModels: AiModel[];
}) {
  const [models, setModels] = useState<AiModel[]>(initialModels);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add model form state
  const [displayName, setDisplayName] = useState("");
  const [slug, setSlug] = useState("");
  const [provider, setProvider] = useState("Kie.ai");
  const [category, setCategory] = useState<ModelCategory>("video");
  const [kieModelId, setKieModelId] = useState("");
  const [supportsStartFrame, setSupportsStartFrame] = useState(true);
  const [supportsEndFrame, setSupportsEndFrame] = useState(false);
  const [supportsIngredients, setSupportsIngredients] = useState(false);
  const [supportsAudioVo, setSupportsAudioVo] = useState(false);
  const [durationsText, setDurationsText] = useState("5, 10");
  const [resolutionsText, setResolutionsText] = useState("720p, 1080p");
  const [aspectRatiosText, setAspectRatiosText] = useState("9:16, 16:9, 1:1");
  const [isCreating, setIsCreating] = useState(false);

  const handleToggleEnabled = async (model: AiModel) => {
    setBusyId(model.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/models/${model.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: !model.is_enabled }),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: AiModel;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Failed to update model.");
      }
      setModels((prev) =>
        prev.map((m) => (m.id === model.id ? json.data! : m))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateKieId = async (model: AiModel, nextKieId: string) => {
    const trimmed = nextKieId.trim();
    if (!trimmed || trimmed === model.kie_model_id) return;
    setBusyId(model.id);
    try {
      const res = await fetch(`/api/admin/models/${model.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kieModelId: trimmed }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: AiModel;
      };
      if (res.ok && json.success && json.data) {
        setModels((prev) =>
          prev.map((m) => (m.id === model.id ? json.data! : m))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsCreating(true);

    try {
      const allowedDurations = durationsText
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);

      const allowedResolutions = resolutionsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const allowedAspectRatios = aspectRatiosText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          displayName: displayName.trim(),
          provider: provider.trim(),
          category,
          kieModelId: kieModelId.trim(),
          supportsStartFrame,
          supportsEndFrame,
          supportsIngredients,
          supportsAudioVo,
          allowedAspectRatios:
            allowedAspectRatios.length > 0
              ? allowedAspectRatios
              : ["9:16", "16:9"],
          allowedDurations,
          allowedResolutions,
          maxBatchSize: category === "image" ? 4 : 1,
          audioRequired: category === "lip_sync",
          isEnabled: true,
          sortOrder: (models[models.length - 1]?.sort_order ?? 80) + 5,
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: AiModel;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Failed to add AI model.");
      }

      setModels((prev) => [...prev, json.data!]);
      setDisplayName("");
      setSlug("");
      setKieModelId("");
      setIsAddOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to create AI model."
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Kie.ai Model Registry
          </h1>
          <p className="mt-1 text-xs text-muted">
            Enable, disable, edit Kie.ai model slugs, or add new models to the
            Flow prompt bar without touching SQL.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-accent-foreground transition hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Kie.ai Model
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="px-4 py-3 font-medium">Display Name</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Kie.ai Model ID</th>
              <th className="px-4 py-3 font-medium">Capabilities</th>
              <th className="px-4 py-3 font-medium text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {models.map((model) => (
              <tr key={model.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{model.display_name}</p>
                  <p className="text-[11px] text-muted">{model.provider}</p>
                </td>
                <td className="px-4 py-3 uppercase text-[11px] text-muted">
                  {model.category}
                </td>
                <td className="px-4 py-3">
                  <KieIdEditor
                    initialValue={model.kie_model_id}
                    disabled={busyId === model.id}
                    onSave={(val) => void handleUpdateKieId(model, val)}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {model.supports_start_frame && (
                      <CapBadge label="Start" />
                    )}
                    {model.supports_end_frame && <CapBadge label="End" />}
                    {model.supports_ingredients && (
                      <CapBadge label="Ingredients" />
                    )}
                    {model.supports_audio_vo && <CapBadge label="VO .mp3" />}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={busyId === model.id}
                    onClick={() => void handleToggleEnabled(model)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                      model.is_enabled
                        ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                        : "bg-surface-elevated text-muted hover:text-foreground"
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    {model.is_enabled ? "Enabled" : "Disabled"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-surface p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold">Add Kie.ai Model</h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="rounded-full p-1 text-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateModel} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-muted">Display Name</label>
                  <input
                    required
                    value={displayName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDisplayName(val);
                      if (!slug) {
                        setSlug(
                          val
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/(^-|-$)/g, "")
                        );
                      }
                    }}
                    placeholder="e.g. Kling 3.5 Pro"
                    className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">Slug (unique)</label>
                  <input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="kling-3-5-pro"
                    className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-muted">Provider</label>
                  <input
                    required
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">Category</label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ModelCategory)
                    }
                    className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 outline-none"
                  >
                    <option value="image">Image</option>
                    <option value="video">Video</option>
                    <option value="lip_sync">VO / Lip Sync</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-muted">
                  Exact Kie.ai Model ID (`createTask.model`)
                </label>
                <input
                  required
                  value={kieModelId}
                  onChange={(e) => setKieModelId(e.target.value)}
                  placeholder="e.g. google/gemini-omni-flash-1-2"
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 font-mono outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={supportsStartFrame}
                    onChange={(e) => setSupportsStartFrame(e.target.checked)}
                  />
                  Supports Start Frame
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={supportsEndFrame}
                    onChange={(e) => setSupportsEndFrame(e.target.checked)}
                  />
                  Supports End Frame
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={supportsIngredients}
                    onChange={(e) => setSupportsIngredients(e.target.checked)}
                  />
                  Supports Ingredients
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={supportsAudioVo}
                    onChange={(e) => setSupportsAudioVo(e.target.checked)}
                  />
                  Supports .mp3 VO
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-muted">Ratios</label>
                  <input
                    value={aspectRatiosText}
                    onChange={(e) => setAspectRatiosText(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">Durations (s)</label>
                  <input
                    value={durationsText}
                    onChange={(e) => setDurationsText(e.target.value)}
                    placeholder="5, 10, 15"
                    className="w-full rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-muted">Resolutions</label>
                  <input
                    value={resolutionsText}
                    onChange={(e) => setResolutionsText(e.target.value)}
                    placeholder="720p, 1080p"
                    className="w-full rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="rounded-full border border-border px-4 py-2 text-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 font-medium text-accent-foreground disabled:opacity-50"
                >
                  {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Model
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function CapBadge({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-border bg-surface-elevated px-2 py-0.5 text-[10px] text-muted">
      {label}
    </span>
  );
}

function KieIdEditor({
  initialValue,
  disabled,
  onSave,
}: {
  initialValue: string;
  disabled: boolean;
  onSave: (value: string) => void;
}) {
  const [val, setVal] = useState(initialValue);
  const dirty = val.trim() !== initialValue;

  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        value={val}
        disabled={disabled}
        onChange={(e) => setVal(e.target.value)}
        className="w-56 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-mono text-[11px] outline-none focus:border-foreground/40"
      />
      {dirty && (
        <button
          type="button"
          onClick={() => onSave(val)}
          title="Save Kie.ai model ID"
          className="rounded-lg bg-accent p-1 text-accent-foreground"
        >
          <Check className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
