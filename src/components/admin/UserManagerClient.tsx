"use client";

import {
  Check,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  Mail,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { useState } from "react";
import type { Profile, UserRole } from "@/types/database";

type OnboardMode = "password" | "link" | "invite";

export function UserManagerClient({
  initialUsers,
  currentAdminId,
}: {
  initialUsers: Profile[];
  currentAdminId: string;
}) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [mode, setMode] = useState<OnboardMode>("password");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("editor");
  const [isInviting, setIsInviting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateOrInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setGeneratedLink(null);
    setCopiedLink(false);
    setIsInviting(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim() || undefined,
          role,
          mode,
          ...(mode === "password" ? { password } : {}),
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: { actionLink?: string | null };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to onboard editor.");
      }

      const targetEmail = email.trim();
      if (mode === "password") {
        setStatusMsg(
          `Account created for ${targetEmail}. They can sign in at /login right now with that password.`
        );
      } else if (mode === "link" && json.data?.actionLink) {
        setGeneratedLink(json.data.actionLink);
        setStatusMsg(
          `One-time invite link generated for ${targetEmail}. Copy and send it directly.`
        );
      } else {
        setStatusMsg(`Invitation email sent to ${targetEmail}.`);
      }

      setEmail("");
      setFullName("");
      setPassword("");

      const refreshRes = await fetch("/api/admin/users");
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          success: boolean;
          data?: Profile[];
        };
        if (refreshed.success && refreshed.data) {
          setUsers(refreshed.data);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setIsInviting(false);
    }
  };

  const handleUpdateUser = async (
    target: Profile,
    updates: { role?: UserRole; isActive?: boolean }
  ) => {
    setBusyId(target.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
        data?: Profile;
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Failed to update user.");
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? json.data! : u))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (target: Profile) => {
    if (
      !window.confirm(
        `Remove ${target.email} from MakiFlow? (Useful to clear an expired invite so you can re-add them.)`
      )
    ) {
      return;
    }
    setBusyId(target.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to remove user.");
      }
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedLink) return;
    await navigator.clipboard.writeText(generatedLink);
    setCopiedLink(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Team Editors</h1>
        <p className="mt-1 text-xs text-muted">
          Add work editors or classmates with an instant password, a direct
          invite link, or email invite.
        </p>
      </div>

      {/* Onboarding Mode Selector + Form */}
      <form
        onSubmit={handleCreateOrInvite}
        className="space-y-4 rounded-2xl border border-border bg-surface p-4"
      >
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMode("password")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              mode === "password"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-elevated text-muted hover:text-foreground"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Create with Password (Instant)
          </button>
          <button
            type="button"
            onClick={() => setMode("link")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              mode === "link"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-elevated text-muted hover:text-foreground"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Generate Invite Link
          </button>
          <button
            type="button"
            onClick={() => setMode("invite")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
              mode === "invite"
                ? "bg-accent text-accent-foreground"
                : "border border-border bg-surface-elevated text-muted hover:text-foreground"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Send Email Invite
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="mb-1 block text-xs text-muted">
              Editor Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@studio.com"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs outline-none"
            />
          </div>

          <div className="sm:w-40">
            <label className="mb-1 block text-xs text-muted">
              Name (optional)
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Editor Name"
              className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs outline-none"
            />
          </div>

          {mode === "password" && (
            <div className="sm:w-48">
              <label className="mb-1 block text-xs text-muted">
                Temporary Password
              </label>
              <input
                type="text"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs outline-none"
              />
            </div>
          )}

          <div className="sm:w-28">
            <label className="mb-1 block text-xs text-muted">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs outline-none"
            >
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isInviting}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-accent px-5 text-xs font-medium text-accent-foreground transition hover:opacity-90 disabled:opacity-50"
          >
            {isInviting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : mode === "password" ? (
              <KeyRound className="h-3.5 w-3.5" />
            ) : mode === "link" ? (
              <Link2 className="h-3.5 w-3.5" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            {mode === "password"
              ? "Create Editor"
              : mode === "link"
                ? "Get Link"
                : "Send Invite"}
          </button>
        </div>
      </form>

      {statusMsg && (
        <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400">
          <p>{statusMsg}</p>
          {generatedLink && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                readOnly
                value={generatedLink}
                className="flex-1 rounded-lg border border-emerald-500/30 bg-black/30 px-2.5 py-1.5 font-mono text-[11px] text-white outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-black"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3 w-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium text-right">Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {users.map((user) => {
              const isSelf = user.id === currentAdminId;
              return (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {user.full_name || user.email}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] text-muted">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-muted">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={user.role}
                      disabled={isSelf || busyId === user.id}
                      onChange={(e) =>
                        void handleUpdateUser(user, {
                          role: e.target.value as UserRole,
                        })
                      }
                      aria-label="User role"
                      className="rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs outline-none disabled:opacity-50"
                    >
                      <option value="editor">Editor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isSelf || busyId === user.id}
                        onClick={() =>
                          void handleUpdateUser(user, {
                            isActive: !user.is_active,
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                          user.is_active
                            ? "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
                            : "bg-red-500/15 text-red-400 hover:bg-red-500/25"
                        }`}
                      >
                        {user.is_active ? (
                          <>
                            <UserCheck className="h-3 w-3" />
                            Active
                          </>
                        ) : (
                          <>
                            <UserX className="h-3 w-3" />
                            Deactivated
                          </>
                        )}
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={busyId === user.id}
                          onClick={() => void handleDeleteUser(user)}
                          title="Remove user"
                          aria-label={`Remove ${user.email}`}
                          className="rounded-full border border-border p-1.5 text-muted transition hover:border-red-500/40 hover:text-red-400 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
