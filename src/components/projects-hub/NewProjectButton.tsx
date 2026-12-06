"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useState } from "react";

interface NewProjectButtonProps {
  onCreate: (input: { title: string; clientTag: string | null }) => Promise<void>;
}

export function NewProjectButton({ onCreate }: NewProjectButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [clientTag, setClientTag] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg("Please enter a project title.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onCreate({
        title: trimmedTitle,
        clientTag: clientTag.trim() || null,
      });
      setTitle("");
      setClientTag("");
      setIsOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to create project."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-7 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-accent px-6 py-3.5 text-sm font-semibold text-accent-foreground shadow-[0_12px_36px_rgba(37,99,235,0.45)] backdrop-blur-xl transition hover:scale-[1.03] hover:brightness-110"
      >
        <Plus className="h-4 w-4" />
        New project
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">New Project</h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close modal"
                className="rounded-full p-1.5 text-muted hover:bg-surface-elevated hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="project-title"
                  className="mb-1.5 block text-xs font-medium text-muted"
                >
                  Project Name
                </label>
                <input
                  id="project-title"
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Razor UGC Hook v2"
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm outline-none focus:border-foreground/50"
                />
              </div>

              <div>
                <label
                  htmlFor="client-tag"
                  className="mb-1.5 block text-xs font-medium text-muted"
                >
                  Client / Brand Tag <span className="opacity-60">(optional)</span>
                </label>
                <input
                  id="client-tag"
                  type="text"
                  value={clientTag}
                  onChange={(e) => setClientTag(e.target.value)}
                  placeholder="e.g. Ceylarae"
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm outline-none focus:border-foreground/50"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {errorMsg}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-full border border-border px-4 py-2 text-xs font-medium text-muted hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-medium text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Create &amp; Open
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
