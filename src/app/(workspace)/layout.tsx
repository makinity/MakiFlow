import Link from "next/link";
import { Film, Shield } from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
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
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Film className="h-4 w-4" />
            </span>
            <span>MakiFlow</span>
          </Link>

          <div className="flex items-center gap-2.5">
            {auth?.profile.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium transition hover:bg-surface-elevated"
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <ThemeToggle />
            {auth && <SignOutButton email={auth.profile.full_name || auth.email} />}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
