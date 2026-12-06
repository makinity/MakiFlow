import { ArrowLeft, BarChart3, Cpu, Film, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/layouts/SignOutButton";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { getAuthenticatedContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthenticatedContext();

  if (!auth) {
    redirect("/login");
  }

  if (auth.profile.role !== "admin") {
    redirect("/");
  }

  return (
    <div className="min-h-screen flex flex-col text-foreground">
      <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6">
        <div className="mx-auto flex h-13 max-w-7xl items-center justify-between gap-4 rounded-full border border-border bg-[var(--nav-bg)] px-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.28),0_0_0_1px_rgba(59,130,246,0.08)] backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-muted transition hover:border-[var(--border-strong)] hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>
            <div className="flex items-center gap-2 text-sm font-bold">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-[0_0_14px_rgba(59,130,246,0.4)]">
                <Film className="h-3.5 w-3.5" />
              </span>
              <span className="text-gradient">MakiFlow Admin</span>
            </div>
          </div>

          <nav className="hidden sm:flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-xs font-medium">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-muted transition hover:bg-surface-elevated hover:text-foreground"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Usage &amp; Logs
            </Link>
            <Link
              href="/admin/models"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-muted transition hover:bg-surface-elevated hover:text-foreground"
            >
              <Cpu className="h-3.5 w-3.5" />
              AI Models
            </Link>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-muted transition hover:bg-surface-elevated hover:text-foreground"
            >
              <Users className="h-3.5 w-3.5" />
              Team Editors
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <SignOutButton email={auth.profile.full_name || auth.email} />
          </div>
        </div>
      </header>

      <div className="flex sm:hidden gap-2 border-b border-border px-4 py-2 text-xs font-medium">
        <Link href="/admin" className="rounded-full border border-border px-3 py-1">
          Usage
        </Link>
        <Link href="/admin/models" className="rounded-full border border-border px-3 py-1">
          Models
        </Link>
        <Link href="/admin/users" className="rounded-full border border-border px-3 py-1">
          Users
        </Link>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
