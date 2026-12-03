"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  KeyRound,
  Loader2,
  Sparkles,
  User,
  X,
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
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { apiClient } from "@/lib/apiClient";
import {
  PROFILE_UPDATED_EVENT,
  assignGuestProfile,
  getLocalProfile,
  saveLocalProfile,
  type LocalUserProfile,
} from "@/lib/localProfile";

export const OPEN_PROFILE_MODAL_EVENT = "arcdraw:open-profile-modal";

export function openProfileOnboardingModal(initialTab: "profile" | "ai" = "profile") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_PROFILE_MODAL_EVENT, { detail: { tab: initialTab } }));
  }
}

const APP_ROUTES = ["/board", "/dashboard", "/templates", "/settings"];

export function ProfileOnboardingModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"profile" | "ai">("profile");

  const [profile, setProfile] = useState<LocalUserProfile | null>(null);
  const [avatarId, setAvatarId] = useState<string>(AVATAR_CATALOG[0]!.id);
  const [avatarColor, setAvatarColor] = useState<string>(BRAND.avatarPalette[0]);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [checkState, setCheckState] = useState<{
    status: "idle" | "checking" | "available" | "taken" | "invalid";
    message?: string;
  }>({ status: "idle" });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const syncFromStorage = () => {
    const cur = getLocalProfile();
    setProfile(cur);
    setAvatarId(cur.avatarId);
    setAvatarColor(cur.avatarColor);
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
    const handleProfileSync = () => syncFromStorage();
    window.addEventListener(OPEN_PROFILE_MODAL_EVENT, handleOpen);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileSync);
    return () => {
      window.removeEventListener(OPEN_PROFILE_MODAL_EVENT, handleOpen);
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileSync);
    };
  }, []);

  // Debounced live username availability check
  useEffect(() => {
    if (!open) return;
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

    setCheckState({ status: "checking", message: "Checking availability..." });
    const timer = setTimeout(() => {
      void apiClient
        .checkUsername(localCheck.username, profile?.claimToken ? profile.id : undefined)
        .then((res) => {
          if (res.available) {
            setCheckState({ status: "available", message: `@${res.normalized} is available` });
          } else {
            setCheckState({
              status: "taken",
              message: res.reason || `@${res.normalized} is already taken`,
            });
          }
        })
        .catch(() => {
          setCheckState({ status: "idle" });
        });
    }, 320);
    return () => clearTimeout(timer);
  }, [username, open, profile?.claimToken, profile?.id, profile?.username]);

  if (!open) return null;

  const handleGuestSkip = () => {
    assignGuestProfile();
    setOpen(false);
  };

  const handleClaimAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const cleanName = displayName.trim();
    if (!cleanName) {
      setSubmitError("Enter a display name, or click Continue as Guest.");
      return;
    }
    const valid = validateUsername(username);
    if (!valid.ok) {
      setSubmitError(valid.reason);
      return;
    }
    if (checkState.status === "taken") {
      setSubmitError(checkState.message || "That username is already taken.");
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

  const selectedAvatarUrl = resolveAvatarUrl(avatarId);

  return (
    <div
      data-testid="profile-onboarding-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-popover)]">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={24} wordmarkClassName="text-sm font-bold" />
            <span className="rounded-full bg-[var(--bg-active-tool)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-accent)]">
              {step === "profile" ? "Step 1 · Identity" : "Step 2 · Optional AI"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleGuestSkip}
            aria-label="Continue as guest"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step switch pills */}
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-5 pt-2 text-xs">
          <button
            type="button"
            onClick={() => setStep("profile")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2 font-medium transition ${
              step === "profile"
                ? "border-[var(--accent)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Profile &amp; @username
          </button>
          <button
            type="button"
            onClick={() => setStep("ai")}
            className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2 font-medium transition ${
              step === "ai"
                ? "border-[var(--accent)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Your LLM Key (Optional)
          </button>
        </div>

        <div className="scrollbar-thin max-h-[82vh] overflow-y-auto p-4 sm:p-5">
          {step === "profile" ? (
            <form onSubmit={handleClaimAndContinue} className="space-y-3.5">
              <div className="flex items-center gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5">
                <UserAvatar
                  name={displayName || username || "Guest"}
                  color={avatarColor}
                  avatarUrl={selectedAvatarUrl}
                  size="lg"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {displayName.trim() || "Pick your studio identity"}
                  </p>
                  <p className="truncate font-mono text-xs text-[var(--text-muted)]">
                    @{normalizeUsername(username) || "unique_handle"} · shown in chat &amp; live cursors
                  </p>
                </div>
              </div>

              {/* 10 Yellow-Accented 3D Avatars */}
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
                  Choose 3D avatar
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_CATALOG.map((preset) => {
                    const active = avatarId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`avatar-pick-${preset.id}`}
                        onClick={() => setAvatarId(preset.id)}
                        title={preset.label}
                        className={`group relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border p-1 transition hover:-translate-y-0.5 ${
                          active
                            ? "border-[var(--accent)] bg-[var(--bg-active-tool)] ring-2 ring-[var(--accent)]/40"
                            : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full rounded-xl object-cover object-top"
                        />
                        {active && (
                          <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] shadow-xs">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onboarding-display-name"
                    className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Display name
                  </label>
                  <Input
                    id="onboarding-display-name"
                    data-testid="onboarding-display-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Hashir Sajid"
                    maxLength={40}
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboarding-username"
                    className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Unique username
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--text-muted)]">
                      @
                    </span>
                    <Input
                      id="onboarding-username"
                      data-testid="onboarding-username"
                      value={username}
                      onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                      placeholder="hashir_dev"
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

              {/* Badge Ring / Cursor Color */}
              <div>
                <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  Cursor &amp; badge color
                </p>
                <div className="flex flex-wrap gap-2">
                  {BRAND.avatarPalette.map((hex) => {
                    const selected = avatarColor.toUpperCase() === hex.toUpperCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAvatarColor(hex)}
                        style={{ backgroundColor: hex }}
                        className={`flex h-6 w-6 items-center justify-center rounded-full transition hover:scale-110 ${
                          selected
                            ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                            : ""
                        }`}
                      >
                        {selected && <Check className="h-3 w-3 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {submitError && (
                <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                  {submitError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-testid="onboarding-guest-btn"
                  onClick={handleGuestSkip}
                  className="text-xs text-[var(--text-secondary)]"
                >
                  Continue as Guest
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  data-testid="onboarding-save-profile-btn"
                  disabled={submitting || checkState.status === "taken"}
                  className="gap-1.5 bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  {submitting ? "Saving..." : "Save & Next"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold">Optional: Connect your own LLM key</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Arcdraw does not share or burn any developer tokens. Add your own Gemini, OpenAI,
                    Groq, Anthropic, or Ollama key to let AI draw diagrams directly on your board.
                  </p>
                </div>
              </div>

              <AiProviderConfigPanel
                compact
                onSaved={({ hasKey }) => {
                  if (hasKey) {
                    saveLocalProfile({ onboardingCompleted: true });
                  }
                }}
              />

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    saveLocalProfile({ onboardingCompleted: true });
                    setOpen(false);
                  }}
                >
                  Skip for now
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    saveLocalProfile({ onboardingCompleted: true });
                    setOpen(false);
                  }}
                  className="bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                >
                  Start Drawing
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
