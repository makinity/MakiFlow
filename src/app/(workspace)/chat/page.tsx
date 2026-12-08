import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { TeamChatPanel } from "@/components/team-chat/TeamChatPanel";
import { getAuthenticatedContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TeamChatPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    redirect("/login");
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4.5rem)] max-w-7xl flex-col px-4 py-4 sm:px-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-muted transition hover:bg-surface-elevated hover:text-foreground"
            title="Back to Projects Hub"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-base font-semibold tracking-tight">
              Team Chat &amp; Calls
            </h1>
            <p className="text-[11px] text-muted">
              Collaborate with invited editors, share project shortcuts, send
              GIPHY stickers, and jump into Jitsi calls
            </p>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
        <TeamChatPanel />
      </div>
    </div>
  );
}
