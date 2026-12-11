"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Film,
  FolderLock,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-between px-4 py-5 sm:px-6">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-muted backdrop-blur transition hover:border-[var(--border-strong)] hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <ThemeToggle />
      </div>

      {/* Main Split Card */}
      <div className="mx-auto my-auto grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-surface/90 shadow-[0_24px_70px_rgba(0,0,0,0.5),0_0_0_1px_rgba(59,130,246,0.14)] backdrop-blur-xl md:grid-cols-12">
        {/* Left Studio Panel */}
        <div className="relative flex flex-col justify-between border-b border-border bg-gradient-to-br from-blue-600/15 via-surface-elevated/60 to-transparent p-7 md:col-span-5 md:border-r md:border-b-0 md:p-8">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/logo-icon.png"
                alt="MakiFlow logo"
                className="h-10 w-10 object-contain drop-shadow-[0_0_16px_rgba(59,130,246,0.45)]"
              />
              <div>
                <h1 className="text-gradient text-lg font-bold tracking-tight">
                  MakiFlow
                </h1>
                <p className="text-[11px] text-muted">AI Creative Studio</p>
              </div>
            </div>

            <h2 className="mt-7 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Welcome back to your workspace.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Generate keyframes, chain video shots, collaborate in Team Chat,
              and export CapCut-ready storyboards.
            </p>
          </div>

          <div className="mt-7 hidden space-y-2.5 md:block">
            <div className="flex items-center gap-2.5 text-xs text-foreground/85">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-accent">
                <Film className="h-3.5 w-3.5" />
              </span>
              <span>Frame-to-frame AI video chaining</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-foreground/85">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-accent">
                <MessageSquare className="h-3.5 w-3.5" />
              </span>
              <span>Realtime Team Chat &amp; Jitsi calls</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs text-foreground/85">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-accent">
                <FolderLock className="h-3.5 w-3.5" />
              </span>
              <span>Shared Cloudflare R2 asset vault</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-7 md:col-span-7 md:p-9">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-accent">
              <Sparkles className="h-3 w-3" />
              Invite-Only Access
            </span>
            <h3 className="mt-2.5 text-lg font-semibold tracking-tight text-foreground">
              Sign in to Studio
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Enter your work email and password to continue.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Work Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="editor@studio.com"
                  className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-3.5 pl-10 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-muted"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-border bg-surface-elevated py-2.5 pr-10 pl-10 text-sm outline-none transition placeholder:text-muted/60 focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-muted transition hover:bg-surface hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-400">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground shadow-[0_0_24px_rgba(59,130,246,0.35)] transition hover:opacity-90 disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <span>Sign in to Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted">
            Access is by invitation only. Contact your studio admin for an
            invite.
          </p>
        </div>
      </div>

      {/* Bottom Spacer */}
      <div className="h-4" />
    </div>
  );
}
