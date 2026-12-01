"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import type { AuthSession } from "@unamed/shared";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";

export interface LandingNavbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  session: AuthSession | null;
}

export function LandingNavbar({ theme, onToggleTheme, session }: LandingNavbarProps) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
        <Link href="/" className="t-interactive inline-flex items-center">
          <BrandLogo size={24} />
        </Link>

        <nav className="hidden items-center gap-1 text-xs font-medium text-[var(--text-secondary)] md:flex">
          <a
            href="#studio-showcase"
            className="t-interactive rounded-lg px-3 py-1.5 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Canvas
          </a>
          <a
            href="#workflows"
            className="t-interactive rounded-lg px-3 py-1.5 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Live Rooms
          </a>
          <Link
            href="/templates"
            className="t-interactive rounded-lg px-3 py-1.5 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            Blueprints
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          {session ? (
            <Link
              href="/dashboard"
              className="t-interactive hidden h-8 items-center rounded-lg px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] sm:inline-flex"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="t-interactive hidden h-8 items-center rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              Sign in
            </Link>
          )}

          <Link href={session ? "/dashboard" : "/board?id=sandbox"}>
            <Button
              size="sm"
              className="gap-1.5 bg-[var(--text-primary)] text-[var(--bg-surface)] transition-all hover:bg-[var(--text-primary)]/90 hover:ring-4 hover:ring-black/10 dark:hover:ring-white/15"
            >
              {session ? "Open Workspace" : "Open Canvas"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </header>
  );
}
