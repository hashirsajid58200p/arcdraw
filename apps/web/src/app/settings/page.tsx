"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  CheckCircle2,
  HardDrive,
  Moon,
  Palette,
  Sun,
  User,
} from "lucide-react";
import { BRAND, type WorkspaceDto } from "@unamed/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { apiClient } from "@/lib/apiClient";
import { useAuth } from "@/lib/useAuth";
import { useUiStore } from "@/stores/uiStore";

export default function SettingsPage() {
  const router = useRouter();
  const { session, loading, refresh, logout } = useAuth();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWsId, setActiveWsId] = useState<string>("");
  const [wsName, setWsName] = useState("");
  const [wsSaving, setWsSaving] = useState(false);
  const [wsNotice, setWsNotice] = useState<string | null>(null);

  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user) {
      setDisplayName(session.user.name);
      setAvatarColor(session.user.avatarColor || BRAND.avatarPalette[0]);
    }
  }, [session?.user]);

  useEffect(() => {
    if (!session) return;
    apiClient
      .listWorkspaces()
      .then((res) => {
        setWorkspaces(res.workspaces);
        const target =
          res.workspaces.find((w) => w.id === activeWsId) ?? res.workspaces[0];
        if (target) {
          setActiveWsId(target.id);
          setWsName(target.name);
        }
      })
      .catch(() => {});
  }, [session, activeWsId]);

  const activeWs = workspaces.find((w) => w.id === activeWsId) ?? workspaces[0];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setProfileSaving(true);
    setProfileNotice(null);
    try {
      await apiClient.updateProfile({
        name: displayName.trim(),
        avatarColor,
      });
      await refresh();
      setProfileNotice("Profile saved.");
    } catch {
      setProfileNotice("Could not save profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRenameWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWs || !wsName.trim()) return;
    setWsSaving(true);
    setWsNotice(null);
    try {
      await apiClient.renameWorkspace(activeWs.id, wsName.trim());
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === activeWs.id ? { ...w, name: wsName.trim() } : w)),
      );
      setWsNotice("Workspace updated.");
    } catch {
      setWsNotice("Only workspace owners can rename.");
    } finally {
      setWsSaving(false);
    }
  };

  const handleClearLocalCache = () => {
    if (typeof indexedDB !== "undefined") {
      indexedDB.deleteDatabase(`${BRAND.storagePrefix}-assets`);
      indexedDB.deleteDatabase(`${BRAND.storagePrefix}-drafts`);
    }
    setCacheNotice("Cleared local offline drafts and cached canvas media.");
  };

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <WorkspaceShell
      onWorkspaceChange={(wsId) => {
        setActiveWsId(wsId);
        const match = workspaces.find((w) => w.id === wsId);
        if (match) setWsName(match.name);
      }}
    >
      <header className="flex h-14 items-center border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6">
        <h1 className="text-sm font-semibold">Workspace &amp; Account Settings</h1>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left column: Account Identity & Workspace Settings */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                    <User className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold">Account Profile</h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Your studio name and collaborator badge color
                    </p>
                  </div>
                </div>
                {session && (
                  <Button size="sm" variant="outline" onClick={handleSignOut}>
                    Sign out
                  </Button>
                )}
              </div>

              {loading ? (
                <p className="pt-4 text-xs text-[var(--text-secondary)]">Checking session...</p>
              ) : session ? (
                <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      name={displayName || session.user.name}
                      color={avatarColor}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {session.user.name}
                      </p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-[var(--text-secondary)]">
                        {session.user.email}
                        {session.user.emailVerified && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        )}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="settings-display-name"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Display Name
                    </label>
                    <Input
                      id="settings-display-name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your display name"
                      required
                    />
                  </div>

                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                      Collaborator Badge Color
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {BRAND.avatarPalette.map((hex) => {
                        const selected = avatarColor.toUpperCase() === hex.toUpperCase();
                        return (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setAvatarColor(hex)}
                            aria-label={`Select badge color ${hex}`}
                            style={{ backgroundColor: hex }}
                            className={`flex h-7 w-7 items-center justify-center rounded-full transition hover:scale-105 ${
                              selected
                                ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                                : ""
                            }`}
                          >
                            {selected && <Check className="h-3.5 w-3.5 text-white" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <Button type="submit" size="sm" disabled={profileSaving}>
                      {profileSaving ? "Saving..." : "Save Profile"}
                    </Button>
                    {profileNotice && (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        {profileNotice}
                      </span>
                    )}
                  </div>
                </form>
              ) : (
                <div className="mt-4 flex items-center justify-between gap-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Sign in to customize your profile, team workspace, and synced boards.
                  </p>
                  <Link href="/login">
                    <Button size="sm">Sign In</Button>
                  </Link>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <Building2 className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Workspace Details</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Rename your shared studio workspace
                  </p>
                </div>
              </div>

              {session && activeWs ? (
                <form onSubmit={handleRenameWorkspace} className="mt-4 space-y-3">
                  <div>
                    <label
                      htmlFor="settings-workspace-name"
                      className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Workspace Name
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="settings-workspace-name"
                        value={wsName}
                        disabled={activeWs.role !== "owner"}
                        onChange={(e) => setWsName(e.target.value)}
                        placeholder="Studio Workspace"
                        className="flex-1"
                      />
                      <Button
                        type="submit"
                        variant="outline"
                        disabled={wsSaving || activeWs.role !== "owner"}
                      >
                        {wsSaving ? "Saving..." : "Rename"}
                      </Button>
                    </div>
                  </div>
                  {wsNotice && (
                    <p className="text-xs font-medium text-[var(--text-accent)]">{wsNotice}</p>
                  )}
                </form>
              ) : (
                <p className="mt-4 text-xs text-[var(--text-secondary)]">
                  Sign in to configure shared workspaces and collaborator permissions.
                </p>
              )}
            </section>
          </div>

          {/* Right column: Appearance & Offline Storage */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <Palette className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Appearance</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Choose how {BRAND.name} looks across every board and page
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="settings-theme-light"
                  onClick={() => setTheme("light")}
                  className={`t-interactive flex flex-col gap-2 rounded-xl border p-3 text-left ${
                    theme === "light"
                      ? "border-[var(--accent)] bg-[var(--bg-active-tool)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Sun className="h-3.5 w-3.5 text-[var(--text-accent)]" />
                      Light Studio
                    </span>
                    {theme === "light" && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
                  </div>
                  <div className="h-12 rounded-lg border border-zinc-300 bg-[#FFFFFF] p-2">
                    <div className="h-2 w-10 rounded bg-zinc-200" />
                    <div className="mt-1.5 h-2 w-16 rounded bg-amber-400/70" />
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="settings-theme-dark"
                  onClick={() => setTheme("dark")}
                  className={`t-interactive flex flex-col gap-2 rounded-xl border p-3 text-left ${
                    theme === "dark"
                      ? "border-[var(--accent)] bg-[var(--bg-active-tool)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Moon className="h-3.5 w-3.5 text-[var(--text-accent)]" />
                      Dark Studio
                    </span>
                    {theme === "dark" && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
                  </div>
                  <div className="h-12 rounded-lg border border-white/25 bg-[#000000] p-2">
                    <div className="h-2 w-10 rounded bg-zinc-800" />
                    <div className="mt-1.5 h-2 w-16 rounded bg-amber-500/80" />
                  </div>
                </button>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <HardDrive className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Offline Drafts &amp; Media Cache</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Local recovery copies keep your work safe even without connectivity
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                Inserted canvas images and unsaved edits are cached privately in your browser so
                you can continue sketching offline and sync automatically when reconnected.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button size="sm" variant="outline" onClick={handleClearLocalCache}>
                  Clear Local Cache
                </Button>
                {cacheNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {cacheNotice}
                  </span>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </WorkspaceShell>
  );
}
