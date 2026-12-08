import Link from "next/link";
import { Shield } from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { TeamChatProvider } from "@/components/team-chat/TeamChatContext";
import { TeamChatNavButton } from "@/components/team-chat/TeamChatNavButton";
import { getAuthenticatedContext } from "@/lib/auth";
import { SignOutButton } from "@/components/layouts/SignOutButton";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthenticatedContext();

  return (
    <TeamChatProvider isAuthenticated={Boolean(auth)}>
      <div className="min-h-screen flex flex-col text-foreground">
        <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6">
          <div className="mx-auto flex h-13 max-w-7xl items-center justify-between rounded-full border border-border bg-[var(--nav-bg)] px-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.28),0_0_0_1px_rgba(59,130,246,0.08)] backdrop-blur-xl">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-sm font-bold tracking-tight"
            >
              <img
                src="/logo-icon.png"
                alt="MakiFlow logo"
                className="h-8 w-8 object-contain drop-shadow-[0_0_12px_rgba(59,130,246,0.4)]"
              />
              <span className="text-gradient text-base font-bold">MakiFlow</span>
            </Link>

            <div className="flex items-center gap-2">
              {auth && <TeamChatNavButton />}
              {auth?.profile.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium transition hover:border-[var(--border-strong)]"
                >
                  <Shield className="h-3.5 w-3.5 text-accent" />
                  Admin
                </Link>
              )}
              <ThemeToggle />
              {auth ? (
                <SignOutButton email={auth.profile.full_name || auth.email} />
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-accent-foreground transition hover:opacity-90"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </TeamChatProvider>
  );
}
