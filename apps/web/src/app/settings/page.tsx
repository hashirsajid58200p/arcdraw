"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  Moon,
  Sun,
} from "lucide-react";
import {
  BRAND,
  DEFAULT_AVATAR_ID,
  normalizeUsername,
  resolveAvatarUrl,
  validateUsername,
} from "@unamed/shared";
import { AiProviderConfigPanel } from "@/components/ai/AiProviderConfigPanel";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { AvatarSelector } from "@/components/profile/AvatarSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient } from "@/lib/apiClient";
import {
  getLocalProfile,
  PROFILE_UPDATED_EVENT,
  saveLocalProfile,
  type LocalUserProfile,
} from "@/lib/localProfile";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/uiStore";

export default function SettingsPage() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [profile, setProfile] = useState<LocalUserProfile | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [handleState, setHandleState] = useState<
    | { status: "idle" }
    | { status: "checking" }
    | { status: "available"; normalized: string }
    | { status: "taken"; message: string }
  >({ status: "idle" });

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  useEffect(() => {
    const hydrate = () => {
      const cur = getLocalProfile();
      setProfile(cur);
      setName(cur.name);
      setUsername(cur.isGuest && cur.username.startsWith("guest_") ? "" : cur.username);
      setAvatarId(cur.avatarId || DEFAULT_AVATAR_ID);
      setAvatarColor(cur.avatarColor || BRAND.avatarPalette[0]);
    };
    hydrate();
    window.addEventListener(PROFILE_UPDATED_EVENT, hydrate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, hydrate);
  }, []);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setHandleState({ status: "idle" });
      return;
    }

    const validation = validateUsername(trimmed);
    if (!validation.ok) {
      setHandleState({ status: "taken", message: validation.reason });
      return;
    }

    if (profile && !profile.isGuest && validation.username === profile.username) {
      setHandleState({ status: "available", normalized: validation.username });
      return;
    }

    setHandleState({ status: "checking" });
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.checkUsername(validation.username, profile?.id);
        if (res.available) {
          setHandleState({ status: "available", normalized: res.normalized });
        } else {
          setHandleState({
            status: "taken",
            message: res.reason || "That username is already taken.",
          });
        }
      } catch {
        setHandleState({ status: "idle" });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [username, profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setProfileError("Display name is required.");
      return;
    }

    if (!username.trim()) {
      const updated = saveLocalProfile({
        name: cleanName,
        avatarId,
        avatarColor,
        onboardingCompleted: true,
      });
      setProfile(updated);
      setProfileNotice("Saved");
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
        const next = saveLocalProfile({
          id: res.profile.id,
          name: res.profile.displayName,
          username: res.profile.username,
          avatarId: res.profile.avatarId,
          avatarColor: res.profile.avatarColor,
          isGuest: false,
          onboardingCompleted: true,
        });
        setProfile(next);
      } else {
        const res = await apiClient.claimLocalProfile({
          id: profile?.id,
          username: valid.username,
          displayName: cleanName,
          avatarId,
          avatarColor,
        });
        const next = saveLocalProfile({
          id: res.profile.id,
          name: res.profile.displayName,
          username: res.profile.username,
          avatarId: res.profile.avatarId,
          avatarColor: res.profile.avatarColor,
          isGuest: false,
          onboardingCompleted: true,
          claimToken: res.claimToken,
        });
        setProfile(next);
      }
      setProfileNotice("Saved");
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
          {/* Profile Card */}
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-3.5 border-b border-[var(--border-subtle)] pb-4">
              <UserAvatar
                name={name || profile?.username || "Guest"}
                color={avatarColor}
                avatarUrl={resolveAvatarUrl(avatarId)}
                size="lg"
              />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">Profile</h2>
                <p className="truncate font-mono text-xs text-[var(--text-muted)]">
                  @{normalizeUsername(username) || profile?.username || "guest"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <AvatarSelector
                selectedAvatarId={avatarId}
                onSelect={setAvatarId}
                size="sm"
              />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Display name
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Mercer"
                    maxLength={40}
                    className="h-9 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Username
                    </label>
                    {handleState.status === "checking" && (
                      <Loader2 className="h-3 w-3 animate-spin text-[var(--text-muted)]" />
                    )}
                    {handleState.status === "available" && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3" />
                        Available
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--text-muted)]">
                      @
                    </span>
                    <Input
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="alex_dev"
                      maxLength={20}
                      className="h-9 pl-7 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              {handleState.status === "taken" && (
                <p className="flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {handleState.message}
                </p>
              )}

              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Cursor color
                </label>
                <div className="flex items-center gap-2">
                  {BRAND.avatarPalette.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAvatarColor(color)}
                      aria-label={`Select color ${color}`}
                      style={{ backgroundColor: color }}
                      className={cn(
                        "t-interactive h-5 w-5 rounded-full",
                        avatarColor === color
                          ? "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                          : "opacity-80 hover:opacity-100",
                      )}
                    />
                  ))}
                </div>
              </div>

              {profileError && (
                <p className="text-xs text-red-500 dark:text-red-400" role="alert">
                  {profileError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-3">
                {profileNotice && !profileError && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" />
                    {profileNotice}
                  </span>
                )}
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingProfile || handleState.status === "taken"}
                  className="h-8 bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  {savingProfile ? "Saving..." : "Save"}
                </Button>
              </div>
            </form>
          </section>

          {/* Appearance + Device Storage */}
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3.5">
                <h2 className="text-sm font-semibold">Appearance</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Switch interface theme across all boards.
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTheme("light")}
                  data-testid="settings-theme-light"
                  className={cn(
                    "t-interactive flex items-center gap-2.5 rounded-lg border p-3 text-left text-xs font-medium",
                    theme === "light"
                      ? "border-[var(--text-primary)] bg-[var(--bg-muted)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                  )}
                >
                  <Sun className="h-4 w-4" />
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("dark")}
                  data-testid="settings-theme-dark"
                  className={cn(
                    "t-interactive flex items-center gap-2.5 rounded-lg border p-3 text-left text-xs font-medium",
                    theme === "dark"
                      ? "border-[var(--text-primary)] bg-[var(--bg-muted)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]",
                  )}
                >
                  <Moon className="h-4 w-4" />
                  Dark
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3.5">
                <h2 className="text-sm font-semibold">Device Storage</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Boards and pasted images are stored locally in your browser.
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleClearLocalCache}
                  className="h-8 text-xs"
                >
                  Clear Local Boards &amp; Media
                </Button>
                {cacheNotice && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">
                    {cacheNotice}
                  </span>
                )}
              </div>
            </section>
          </div>
        </div>

        {/* BYOK LLM Vault & Discovery Section */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <AiProviderConfigPanel />
        </section>
      </main>
    </WorkspaceShell>
  );
}
