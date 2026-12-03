"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  HardDrive,
  KeyRound,
  Loader2,
  Moon,
  Palette,
  Sun,
  User,
  XCircle,
} from "lucide-react";
import {
  AVATAR_CATALOG,
  BRAND,
  normalizeUsername,
  resolveAvatarUrl,
  validateUsername,
} from "@unamed/shared";
import { AiProviderConfigPanel } from "@/components/ai/AiProviderConfigPanel";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient } from "@/lib/apiClient";
import {
  PROFILE_UPDATED_EVENT,
  getLocalProfile,
  saveLocalProfile,
  type LocalUserProfile,
} from "@/lib/localProfile";
import { useUiStore } from "@/stores/uiStore";

export default function SettingsPage() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [profile, setProfile] = useState<LocalUserProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarId, setAvatarId] = useState<string>(AVATAR_CATALOG[0]!.id);
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [checkState, setCheckState] = useState<{
    status: "idle" | "checking" | "available" | "taken" | "invalid";
    message?: string;
  }>({ status: "idle" });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const p = getLocalProfile();
      setProfile(p);
      setDisplayName(p.name);
      setUsername(p.isGuest && p.username.startsWith("guest_") ? "" : p.username);
      setAvatarId(p.avatarId);
      setAvatarColor(p.avatarColor);
    };
    sync();
    window.addEventListener(PROFILE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    const raw = username.trim();
    if (!raw) {
      setCheckState({ status: "idle" });
      return;
    }
    const localCheck = validateUsername(raw);
    if (!localCheck.ok) {
      setCheckState({ status: "invalid", message: localCheck.reason });
      return;
    }
    if (profile?.claimToken && localCheck.username === profile.username) {
      setCheckState({ status: "available", message: `@${localCheck.username} (yours)` });
      return;
    }
    setCheckState({ status: "checking", message: "Checking..." });
    const timer = setTimeout(() => {
      void apiClient
        .checkUsername(localCheck.username, profile?.claimToken ? profile.id : undefined)
        .then((res) => {
          setCheckState(
            res.available
              ? { status: "available", message: `@${res.normalized} is available` }
              : { status: "taken", message: res.reason || `@${res.normalized} is taken` },
          );
        })
        .catch(() => setCheckState({ status: "idle" }));
    }, 320);
    return () => clearTimeout(timer);
  }, [username, profile?.claimToken, profile?.id, profile?.username]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setProfileError("Display name is required to claim a username.");
      return;
    }
    const valid = validateUsername(username);
    if (!valid.ok) {
      setProfileError(valid.reason);
      return;
    }

    setSavingProfile(true);
    try {
      if (profile?.claimToken) {
        const res = await apiClient.updateLocalProfile(profile.id, profile.claimToken, {
          username: valid.username,
          displayName: cleanName,
          avatarId,
          avatarColor,
        });
        saveLocalProfile({
          id: res.profile.id,
          name: res.profile.displayName,
          username: res.profile.username,
          avatarId: res.profile.avatarId,
          avatarColor: res.profile.avatarColor,
          isGuest: false,
          onboardingCompleted: true,
        });
      } else {
        const res = await apiClient.claimLocalProfile({
          id: profile?.id,
          username: valid.username,
          displayName: cleanName,
          avatarId,
          avatarColor,
        });
        saveLocalProfile({
          id: res.profile.id,
          name: res.profile.displayName,
          username: res.profile.username,
          avatarId: res.profile.avatarId,
          avatarColor: res.profile.avatarColor,
          isGuest: false,
          onboardingCompleted: true,
          claimToken: res.claimToken,
        });
      }
      setProfileNotice("Saved profile & claimed unique handle.");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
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

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Local Studio Profile & Unique DB Username */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                <User className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Studio Profile &amp; @username</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Shown on your cursor, avatar badge, and live room chat
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={displayName || profile?.username || "Guest"}
                  color={avatarColor}
                  avatarUrl={resolveAvatarUrl(avatarId)}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {displayName.trim() || "Guest"}
                  </p>
                  <p className="truncate font-mono text-xs text-[var(--text-muted)]">
                    @{normalizeUsername(username) || profile?.username || "guest"}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  3D Avatar
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_CATALOG.map((preset) => {
                    const active = avatarId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAvatarId(preset.id)}
                        title={preset.label}
                        className={`relative aspect-square overflow-hidden rounded-xl border p-0.5 transition hover:scale-105 ${
                          active
                            ? "border-[var(--accent)] bg-[var(--bg-active-tool)] ring-2 ring-[var(--accent)]/40"
                            : "border-[var(--border-subtle)] bg-[var(--bg-app)]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full rounded-lg object-cover object-top"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-display-name"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Display name
                  </label>
                  <Input
                    id="settings-display-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    maxLength={40}
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-username"
                    className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Unique username
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--text-muted)]">
                      @
                    </span>
                    <Input
                      id="settings-username"
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="unique_handle"
                      maxLength={20}
                      className="pl-7 pr-8 font-mono text-xs"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      {checkState.status === "checking" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--text-muted)]" />
                      )}
                      {checkState.status === "available" && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      )}
                      {(checkState.status === "taken" || checkState.status === "invalid") && (
                        <XCircle className="h-3.5 w-3.5 text-red-500" />
                      )}
                    </span>
                  </div>
                  {checkState.message && (
                    <p
                      className={`mt-1 text-[11px] ${
                        checkState.status === "available"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : checkState.status === "checking"
                            ? "text-[var(--text-muted)]"
                            : "text-red-500"
                      }`}
                    >
                      {checkState.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Cursor Color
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

              {profileError && (
                <p className="text-xs font-medium text-red-500">{profileError}</p>
              )}

              <div className="flex items-center gap-3 pt-1">
                <Button type="submit" size="sm" disabled={savingProfile || checkState.status === "taken"}>
                  {savingProfile ? "Saving..." : "Save Profile"}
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

        {/* Secure BYOK LLM Provider & Model Vault */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Your LLM Provider &amp; Model (BYOK)</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Connect your own API key to discover models and run autonomous canvas AI tools inside your browser
              </p>
            </div>
          </div>

          <AiProviderConfigPanel />
        </section>
      </main>
    </WorkspaceShell>
  );
}
