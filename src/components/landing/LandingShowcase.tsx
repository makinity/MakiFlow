"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Film,
  FolderLock,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

export function LandingShowcase() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;

    let rafId = 0;
    let targetProgress = 0;
    let currentTime = 0;

    const computeScrollProgress = () => {
      const rect = container.getBoundingClientRect();
      const scrollable = Math.max(1, container.offsetHeight - window.innerHeight);
      const raw = Math.min(Math.max(-rect.top / scrollable, 0), 1);
      targetProgress = raw;
      setProgress(raw);
    };

    const tick = () => {
      if (video.readyState >= 2 && Number.isFinite(video.duration) && video.duration > 0) {
        const targetTime = targetProgress * Math.max(0, video.duration - 0.05);
        const diff = targetTime - currentTime;
        if (Math.abs(diff) > 0.004) {
          currentTime += diff * 0.16;
          video.currentTime = currentTime;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    computeScrollProgress();
    window.addEventListener("scroll", computeScrollProgress, { passive: true });
    window.addEventListener("resize", computeScrollProgress, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", computeScrollProgress);
      window.removeEventListener("resize", computeScrollProgress);
      cancelAnimationFrame(rafId);
    };
  }, []);

  // Section opacity curves
  const heroOpacity = Math.max(0, 1 - progress / 0.28);
  const featuresOpacity =
    progress < 0.25
      ? 0
      : progress < 0.4
        ? (progress - 0.25) / 0.15
        : progress < 0.68
          ? 1
          : Math.max(0, 1 - (progress - 0.68) / 0.15);
  const ctaOpacity = progress < 0.72 ? 0 : Math.min(1, (progress - 0.72) / 0.18);

  return (
    <div className="relative -mt-16">
      <div ref={containerRef} className="relative h-[340vh]">
        <div className="sticky top-0 h-screen w-full overflow-hidden bg-black">
          <video
            ref={videoRef}
            src="/landing/prism-tunnel-scrub.mp4"
            muted
            playsInline
            preload="auto"
            className="h-full w-full object-cover"
          />

          {/* Subtle dark vignette for crisp text readability */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/75" />

          {/* Beat 1: Hero */}
          <div
            style={{
              opacity: heroOpacity,
              pointerEvents: heroOpacity > 0.15 ? "auto" : "none",
              transform: `translateY(${(1 - heroOpacity) * -20}px)`,
            }}
            className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-transform duration-75"
          >
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              AI Image, Video &amp; Lip-Sync Studio
            </span>
            <h1 className="max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-6xl">
              Create in{" "}
              <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
                MakiFlow
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-sm text-zinc-300 sm:text-base">
              Chain keyframes into continuous video, sync .mp3 voiceovers,
              collaborate in real-time Team Chat, and store every asset in
              Cloudflare R2.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_0_28px_rgba(59,130,246,0.45)] transition hover:opacity-90"
              >
                Sign In to Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-12 flex flex-col items-center gap-1 text-xs text-zinc-400">
              <span>Scroll to enter the tunnel</span>
              <ChevronDown className="h-4 w-4 animate-bounce" />
            </div>
          </div>

          {/* Beat 2: Feature Bento Cards */}
          <div
            style={{
              opacity: featuresOpacity,
              pointerEvents: featuresOpacity > 0.15 ? "auto" : "none",
              transform: `scale(${0.96 + featuresOpacity * 0.04})`,
            }}
            className="absolute inset-0 flex items-center justify-center px-6"
          >
            <div className="grid w-full max-w-5xl gap-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-white/15 bg-black/60 p-6 backdrop-blur-xl">
                <Film className="h-6 w-6 text-blue-400" />
                <h2 className="mt-3 text-base font-semibold text-white">
                  Frame-to-Frame Flow
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Generate keyframes, grab the last frame in one click, and chain
                  clips seamlessly with Veo, Kling, Wan, and Grok.
                </p>
              </div>

              <div className="rounded-3xl border border-white/15 bg-black/60 p-6 backdrop-blur-xl">
                <MessageSquare className="h-6 w-6 text-cyan-400" />
                <h2 className="mt-3 text-base font-semibold text-white">
                  Team Chat &amp; Jitsi Calls
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Share project shortcuts, drop GIPHY stickers, and jump into
                  voice or video calls without leaving your workspace.
                </p>
              </div>

              <div className="rounded-3xl border border-white/15 bg-black/60 p-6 backdrop-blur-xl">
                <FolderLock className="h-6 w-6 text-indigo-400" />
                <h2 className="mt-3 text-base font-semibold text-white">
                  Cloudflare R2 Vault
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Drag &amp; drop references straight from File Explorer, pin
                  permanent assets, and export numbered CapCut ZIPs.
                </p>
              </div>
            </div>
          </div>

          {/* Beat 3: Final CTA */}
          <div
            style={{
              opacity: ctaOpacity,
              pointerEvents: ctaOpacity > 0.15 ? "auto" : "none",
              transform: `translateY(${(1 - ctaOpacity) * 24}px)`,
            }}
            className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
          >
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Ready to build your next campaign?
            </h2>
            <p className="mt-3 max-w-md text-sm text-zinc-300">
              Sign in with your invited MakiFlow editor account to start
              generating.
            </p>
            <Link
              href="/login"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-sm font-semibold text-accent-foreground shadow-[0_0_32px_rgba(59,130,246,0.5)] transition hover:opacity-90"
            >
              Launch Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
