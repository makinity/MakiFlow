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
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-surface-elevated hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Film className="h-4 w-4" />
              <span>MakiFlow Admin</span>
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
