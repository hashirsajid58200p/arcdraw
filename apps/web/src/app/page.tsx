"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND } from "@unamed/shared";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { LandingMiniCanvas } from "@/components/landing/LandingMiniCanvas";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { TopographyBackdrop } from "@/components/landing/TopographyBackdrop";
import { StudioSections } from "@/components/landing/StudioSections";
import { exportSceneToSvgString } from "@/engine";
import { BOARD_TEMPLATES } from "@/lib/templatesCatalog";
import { useAuth } from "@/lib/useAuth";
import { useUiStore } from "@/stores/uiStore";

export default function LandingPage() {
  const { session } = useAuth();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const featuredBlueprints = useMemo(
    () =>
      BOARD_TEMPLATES.slice(0, 3).map((tpl) => {
        const els = tpl.buildElements();
        const svg = exportSceneToSvgString({
          elements: els,
          theme,
          transparentBackground: true,
          padding: 20,
        });
        return {
          ...tpl,
          count: els.length,
          dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        };
      }),
    [theme],
  );

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <LandingNavbar theme={theme} onToggleTheme={toggleTheme} session={session} />

      <div className="mx-auto max-w-[1180px] xl:border-x xl:border-[var(--border-subtle)]/75">
        {/* Chapter 1: Moving Contour Waves Hero + Live Studio Stage */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <TopographyBackdrop theme={theme} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_44%_28%_at_50%_21%,var(--bg-surface)_22%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--bg-surface)] to-transparent"
          />
          <div className="relative z-10 mx-auto max-w-6xl px-6 pb-16 pt-11 sm:pt-14">
            <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <h1
                data-testid="landing-hero-h1"
                className="text-balance text-4xl font-medium tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[56px] lg:leading-[1.08]"
              >
                Draw systems together.
                <br />
                Talk in the same room.
              </h1>

              <p className="mt-5 max-w-lg text-pretty text-base leading-relaxed text-[var(--text-secondary)]">
                An infinite canvas with live share links, voice huddles, room chat, and
                production architecture blueprints.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link href={session ? "/dashboard" : "/board?id=sandbox"}>
                  <Button
                    size="lg"
                    className="gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] transition-all hover:bg-[var(--text-primary)]/90 hover:ring-4 hover:ring-black/10 dark:hover:ring-white/15"
                  >
                    {session ? "Go to Workspace" : "Open Canvas"}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/templates">
                  <Button size="lg" variant="outline" className="bg-[var(--bg-surface)]/85 backdrop-blur-sm">
                    Browse Blueprints
                  </Button>
                </Link>
              </div>
            </div>

            <div className="mt-8 sm:mt-10">
              <LandingMiniCanvas theme={theme} />
            </div>
          </div>
        </section>

        {/* Chapters A–C, Open Ecosystem Band, Capabilities */}
        <StudioSections theme={theme} />

        {/* Chapter 3: Real 1:1 SVG Blueprints Strip */}
        <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
                  Start from real engineering blueprints
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Click any diagram to launch an editable studio room immediately.
                </p>
              </div>
              <Link
                href="/templates"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--text-accent)]"
              >
                All {BOARD_TEMPLATES.length} blueprints
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {featuredBlueprints.map((tpl) => (
                <Link
                  key={tpl.id}
                  href={`/board?id=sandbox&template=${encodeURIComponent(tpl.id)}`}
                  className="t-interactive group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-island)]"
                >
                  <div className="flex h-48 items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tpl.dataUrl}
                      alt={tpl.title}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{tpl.category}</span>
                      <span className="tabular-nums">{tpl.count} elements</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--text-accent)]">
                      {tpl.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {tpl.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Clean Contrast Closing CTA */}
        <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-20 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-3xl">
                Start sketching in seconds.
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Open a blank studio canvas or launch a 25-node blueprint with zero signup.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link href={session ? "/dashboard" : "/board?id=sandbox"}>
                <Button
                  size="lg"
                  className="gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] transition-all hover:bg-[var(--text-primary)]/90 hover:ring-4 hover:ring-black/10 dark:hover:ring-white/15"
                >
                  {session ? "Go to Workspace" : "Open Canvas"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/templates">
                <Button size="lg" variant="outline">
                  Browse Blueprints
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Minimal Grounded Footer */}
        <footer className="bg-[var(--bg-surface)]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-14 text-xs text-[var(--text-secondary)] sm:grid-cols-5">
            <div className="space-y-3 sm:col-span-2">
              <BrandLogo size={22} />
              <p className="max-w-xs leading-relaxed text-[var(--text-secondary)]">
                {BRAND.description}
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--text-primary)]">Product</p>
              <div className="flex flex-col gap-2">
                <Link href="/board?id=sandbox" className="hover:text-[var(--text-primary)]">
                  Canvas Studio
                </Link>
                <Link href="/templates" className="hover:text-[var(--text-primary)]">
                  Pro Blueprints
                </Link>
                <Link href="/dashboard" className="hover:text-[var(--text-primary)]">
                  Workspace
                </Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--text-primary)]">Collaboration</p>
              <div className="flex flex-col gap-2">
                <a href="#studio-showcase" className="hover:text-[var(--text-primary)]">
                  Interactive Canvas
                </a>
                <a href="#workflows" className="hover:text-[var(--text-primary)]">
                  Voice &amp; Room Chat
                </a>
                <a href="#capabilities" className="hover:text-[var(--text-primary)]">
                  Capabilities
                </a>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-[var(--text-primary)]">Account</p>
              <div className="flex flex-col gap-2">
                <Link href="/login" className="hover:text-[var(--text-primary)]">
                  Sign In
                </Link>
                <Link href="/settings" className="hover:text-[var(--text-primary)]">
                  Settings
                </Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] px-6 py-4 text-[11px] text-[var(--text-muted)]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <span>© {new Date().getFullYear()} {BRAND.name}</span>
              <span>Light &amp; Dark Studio · Offline Drafts Included</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
