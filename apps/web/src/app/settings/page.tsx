"use client";

import React, { useEffect, useState } from "react";
import { Check, HardDrive, Moon, Palette, Sun, User } from "lucide-react";
import { BRAND } from "@unamed/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { getLocalProfile, saveLocalProfile } from "@/lib/localProfile";
import { useUiStore } from "@/stores/uiStore";

export default function SettingsPage() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  useEffect(() => {
    const profile = getLocalProfile();
    setDisplayName(profile.name);
    setAvatarColor(profile.avatarColor);
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    saveLocalProfile({
      name: displayName.trim(),
      avatarColor,
    });
    setProfileNotice("Saved in this browser.");
    setTimeout(() => setProfileNotice(null), 2000);
  };

  const handleClearLocalCache = () => {
    if (typeof indexedDB !== "undefined") {
      indexedDB.deleteDatabase(`${BRAND.storagePrefix}-assets`);
      indexedDB.deleteDatabase(`${BRAND.storagePrefix}-drafts`);
    }
    setCacheNotice("Cleared local boards and cached media.");
  };

  return (
    <WorkspaceShell>
      <header className="flex h-14 items-center border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6">
        <h1 className="text-sm font-semibold">Settings</h1>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Local Display Name & Color for Live Rooms */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                <User className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Display Name</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Shown on your cursor and chat messages in live rooms
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={displayName || "Guest"}
                  color={avatarColor}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {displayName.trim() || "Guest"}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Saved in this browser</p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="settings-display-name"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Name
                </label>
                <Input
                  id="settings-display-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Optional display name"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Badge Color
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
                <Button type="submit" size="sm">
                  Save
                </Button>
                {profileNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {profileNotice}
                  </span>
                )}
              </div>
            </form>
          </section>

          {/* Appearance & Local Storage */}
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <Palette className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Appearance</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Choose Light or Dark mode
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
                      Light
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
                      Dark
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
                  <h2 className="text-sm font-semibold">Device Storage</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Boards and pasted images are stored locally in your browser
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button size="sm" variant="outline" onClick={handleClearLocalCache}>
                  Clear Local Boards &amp; Media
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
