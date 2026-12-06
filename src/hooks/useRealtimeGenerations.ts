"use client";

import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { GenerationCardDTO } from "@/services/generation.service";

export function useRealtimeGenerations(params: {
  projectId: string;
  generations: GenerationCardDTO[];
  onSyncedUpdate: (updated: GenerationCardDTO) => void;
  onRefreshFeed: () => void;
}) {
  const onSyncedRef = useRef(params.onSyncedUpdate);
  const onRefreshRef = useRef(params.onRefreshFeed);
  onSyncedRef.current = params.onSyncedUpdate;
  onRefreshRef.current = params.onRefreshFeed;

  // 1. Supabase Realtime listener for webhook-driven updates
  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`generations-project-${params.projectId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "generations",
          filter: `project_id=eq.${params.projectId}`,
        },
        () => {
          onRefreshRef.current();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [params.projectId]);

  // 2. Fallback polling sync for active jobs (essential on localhost where webhooks cannot reach)
  const activeIds = params.generations
    .filter((g) => g.status === "queued" || g.status === "processing")
    .map((g) => g.id)
    .join(",");

  useEffect(() => {
    if (!activeIds) return;

    const ids = activeIds.split(",");
    const interval = setInterval(() => {
      void Promise.all(
        ids.map(async (id) => {
          try {
            const res = await fetch(`/api/generations/${id}/sync`, {
              method: "POST",
            });
            if (!res.ok) return;
            const json = (await res.json()) as {
              success: boolean;
              data?: GenerationCardDTO;
            };
            if (json.success && json.data) {
              onSyncedRef.current(json.data);
            }
          } catch {
            // Ignore transient network errors during poll
          }
        })
      );
    }, 4500);

    return () => clearInterval(interval);
  }, [activeIds]);
}
