"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { BrandLogo } from "@/components/brand";
import { openProfileOnboardingModal } from "@/components/profile/ProfileOnboardingModal";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  PROFILE_UPDATED_EVENT,
  getLocalProfile,
  type LocalUserProfile,
} from "@/lib/localProfile";

export interface LandingNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}

export function LandingNavbar({ theme, onToggleTheme }: LandingNavbarProps) {
  const [profile, setProfile] = useState<LocalUserProfile | null>(null);

  useEffect(() => {
    setProfile(getLocalProfile());
    const sync = () => setProfile(getLocalProfile());
    window.addEventListener(PROFILE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, sync);
  }, []);
  return (
    <header className="sticky top-0 z-40 h-[68px] border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
      <div className="mx-auto grid h-full max-w-6xl grid-cols-2 items-center px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
        <Link href="/" className="t-interactive inline-flex items-center justify-self-start">
          <BrandLogo size={32} wordmarkClassName="text-lg font-bold tracking-tight" />
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center justify-center gap-1.5 justify-self-center text-sm font-medium text-[var(--text-secondary)] md:flex"
        >
          <a
            href="#instant"
            className="t-interactive rounded-lg px-3.5 py-2 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Draw
          </a>
          <a
            href="#live"
            className="t-interactive rounded-lg px-3.5 py-2 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Live
          </a>
          <Link
            href="/templates"
            className="t-interactive rounded-lg px-3.5 py-2 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Templates
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 justify-self-end">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="t-interactive flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <Link href="/board?id=sandbox">
            <Button
              size="default"
              className="h-9 gap-1.5 bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-foreground)] transition-all hover:bg-[var(--accent-hover)]"
            >
              Start drawing
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </Link>

          {profile && (
            <button
              type="button"
              onClick={() => openProfileOnboardingModal("profile")}
              title={`@${profile.username} — Profile & AI settings`}
              aria-label="Open profile and AI settings"
              data-testid="navbar-profile-btn"
              className="t-interactive flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 hover:border-[var(--border-strong)]"
            >
              <UserAvatar
                name={profile.name || profile.username}
                color={profile.avatarColor}
                avatarUrl={profile.avatarUrl}
                size="sm"
              />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
