"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  KeyRound,
  Loader2,
  User,
  X,
} from "lucide-react";
import {
  BRAND,
  DEFAULT_AVATAR_ID,
  normalizeUsername,
  resolveAvatarUrl,
  validateUsername,
} from "@unamed/shared";
import { AiProviderConfigPanel } from "@/components/ai/AiProviderConfigPanel";
import { AvatarSelector } from "@/components/profile/AvatarSelector";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient } from "@/lib/apiClient";
import {
  assignGuestProfile,
  getLocalProfile,
  saveLocalProfile,
  type LocalUserProfile,
} from "@/lib/localProfile";
import { cn } from "@/lib/utils";

export const OPEN_PROFILE_MODAL_EVENT = "arcdraw:open-profile-modal";

export function openProfileOnboardingModal(initialTab: "profile" | "ai" = "profile") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(OPEN_PROFILE_MODAL_EVENT, { detail: { tab: initialTab } }),
    );
  }
}

const APP_ROUTES = ["/board", "/dashboard", "/templates", "/settings"];

export function ProfileOnboardingModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"profile" | "ai">("profile");

  const [profile, setProfile] = useState<LocalUserProfile | null>(null);
  const [avatarId, setAvatarId] = useState<string>(DEFAULT_AVATAR_ID);
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [displayName, setDisplayName] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [handleState, setHandleState] = useState<
    | { status: "idle" }
    | { status: "checking" }
    | { status: "available"; normalized: string }
    | { status: "taken"; message: string }
  >({ status: "idle" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const syncFromStorage = () => {
    const cur = getLocalProfile();
    setProfile(cur);
    setAvatarId(cur.avatarId || DEFAULT_AVATAR_ID);
    setAvatarColor(cur.avatarColor || BRAND.avatarPalette[0]);
    setDisplayName(cur.name);
    setUsername(cur.isGuest && cur.username.startsWith("guest_") ? "" : cur.username);
    return cur;
  };

  useEffect(() => {
    const cur = syncFromStorage();
    const onAppRoute = APP_ROUTES.some((prefix) => pathname?.startsWith(prefix));
    if (onAppRoute && !cur.onboardingCompleted) {
      setStep("profile");
      setOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: "profile" | "ai" }>).detail;
      syncFromStorage();
      setSubmitError(null);
      setStep(detail?.tab === "ai" ? "ai" : "profile");
      setOpen(true);
    };
    window.addEventListener(OPEN_PROFILE_MODAL_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_PROFILE_MODAL_EVENT, handleOpen);
  }, []);

  useEffect(() => {
    if (!open || step !== "profile") return;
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
  }, [username, open, step, profile]);

  if (!open) return null;

  const selectedAvatarUrl =
    resolveAvatarUrl(avatarId) ?? `/avatars/${DEFAULT_AVATAR_ID}.webp`;
  const previewHandle = normalizeUsername(username) || profile?.username || "username";

  const handleContinueAsGuest = () => {
    const guest = assignGuestProfile();
    setProfile(guest);
    setOpen(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setSubmitError("Display name is required.");
      return;
    }

    const valid = validateUsername(username);
    if (!valid.ok) {
      setSubmitError(valid.reason);
      return;
    }

    setSubmitting(true);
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
      setStep("ai");
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Profile and AI setup"
      data-testid="profile-onboarding-modal"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-popover)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={22} wordmarkClassName="text-sm font-semibold tracking-tight" />
          </div>
          <button
            type="button"
            onClick={handleContinueAsGuest}
            aria-label="Close and continue as guest"
            className="t-interactive flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Underline tab switcher */}
        <div className="flex border-b border-[var(--border-subtle)] px-5">
          <button
            type="button"
            onClick={() => setStep("profile")}
            className={cn(
              "flex items-center gap-2 border-b-2 py-2.5 pr-4 text-xs font-medium transition-colors",
              step === "profile"
                ? "border-[var(--accent)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            <User className="h-3.5 w-3.5" />
            Profile
          </button>
          <button
            type="button"
            onClick={() => setStep("ai")}
            className={cn(
              "flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors",
              step === "ai"
                ? "border-[var(--accent)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            AI Provider
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {step === "profile" ? (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Identity header */}
              <div className="flex items-center gap-3.5 pb-1">
                <UserAvatar
                  name={displayName || previewHandle}
                  color={avatarColor}
                  avatarUrl={selectedAvatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                    {displayName.trim() || "New Profile"}
                  </p>
                  <p className="truncate font-mono text-xs text-[var(--text-muted)]">
                    @{previewHandle}
                  </p>
                </div>
              </div>

              {/* Gender-filtered circular avatar grid */}
              <AvatarSelector
                selectedAvatarId={avatarId}
                onSelect={setAvatarId}
                size="md"
              />

              {/* Display name + @username */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Display name
                  </label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Mercer"
                    maxLength={40}
                    data-testid="onboarding-display-name"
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
                      data-testid="onboarding-username"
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

              {/* Accent / cursor swatch */}
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Cursor color
                </label>
                <div className="flex items-center gap-2">
                  {BRAND.avatarPalette.map((color) => {
                    const active = avatarColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAvatarColor(color)}
                        aria-label={`Select color ${color}`}
                        style={{ backgroundColor: color }}
                        className={cn(
                          "t-interactive flex h-5 w-5 items-center justify-center rounded-full",
                          active
                            ? "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                            : "opacity-80 hover:opacity-100",
                        )}
                      />
                    );
                  })}
                </div>
              </div>

              {submitError && (
                <p className="text-xs text-red-500 dark:text-red-400" role="alert">
                  {submitError}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  data-testid="onboarding-guest-btn"
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Continue as guest
                </button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={submitting || handleState.status === "taken"}
                  data-testid="onboarding-save-profile-btn"
                  className="h-8 gap-1.5 bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving
                    </>
                  ) : (
                    <>
                      Save &amp; continue
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <AiProviderConfigPanel
                compact
                onSaved={({ hasKey }) => {
                  if (hasKey) {
                    saveLocalProfile({ onboardingCompleted: true });
                  }
                }}
              />

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    saveLocalProfile({ onboardingCompleted: true });
                    setOpen(false);
                  }}
                  className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Skip for now
                </button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    saveLocalProfile({ onboardingCompleted: true });
                    setOpen(false);
                  }}
                  className="h-8 bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
