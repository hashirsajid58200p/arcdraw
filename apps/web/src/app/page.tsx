"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Circle,
  Diamond,
  MousePointer2,
  Pencil,
  Radio,
  Sparkles,
  Square,
  StickyNote,
} from "lucide-react";
import { BRAND } from "@unamed/shared";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { LandingMiniCanvas } from "@/components/landing/LandingMiniCanvas";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { TopographyBackdrop } from "@/components/landing/TopographyBackdrop";
import { StudioSections } from "@/components/landing/StudioSections";
import { exportSceneToSvgString } from "@/engine";
import { BOARD_TEMPLATES, type TemplateCategory } from "@/lib/templatesCatalog";
import { useUiStore } from "@/stores/uiStore";

const FRIENDLY_TEMPLATE_PICKS = [
  {
    id: "tpl-product-strategy-mindmap",
    friendlyTitle: "Product Strategy Mindmap",
    friendlyDesc: "Branch out goals, user needs, and release milestones on one map.",
  },
  {
    id: "tpl-saas-wireframe-kit",
    friendlyTitle: "App Wireframe Kit",
    friendlyDesc: "Sketch navigation bars, cards, and user flows before writing code.",
  },
  {
    id: "tpl-okr-sprint-board",
    friendlyTitle: "Team Sprint Board",
    friendlyDesc: "Organize sticky notes, priorities, and team tasks in columns.",
  },
] as const;

type TemplateFilter = "Featured" | TemplateCategory;

const TEMPLATE_TABS: readonly TemplateFilter[] = [
  "Featured",
  "Architecture",
  "Engineering",
  "Design",
  "Product",
  "Brainstorm",
];

export default function LandingPage() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const [templateTab, setTemplateTab] = useState<TemplateFilter>("Featured");

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  const visibleTemplates = useMemo(() => {
    const items =
      templateTab === "Featured"
        ? FRIENDLY_TEMPLATE_PICKS.flatMap((pick) => {
            const tpl = BOARD_TEMPLATES.find((t) => t.id === pick.id);
            if (!tpl) return [];
            return [
              {
                tpl,
                title: pick.friendlyTitle,
                description: pick.friendlyDesc,
              },
            ];
          })
        : BOARD_TEMPLATES.filter((t) => t.category === templateTab)
            .slice(0, 3)
            .map((tpl) => ({
              tpl,
              title: tpl.title,
              description: tpl.description,
            }));

    return items.map(({ tpl, title, description }) => {
      const els = tpl.buildElements();
      const svg = exportSceneToSvgString({
        elements: els,
        theme,
        transparentBackground: true,
        padding: 18,
      });
      return {
        id: tpl.id,
        category: tpl.category,
        nodeCount: els.length,
        title,
        description,
        dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      };
    });
  }, [templateTab, theme]);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <LandingNavbar theme={theme} onToggleTheme={toggleTheme} />

      <div className="mx-auto max-w-[1180px] xl:border-x xl:border-[var(--border-subtle)]/75">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <TopographyBackdrop theme={theme} />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_48%_30%_at_50%_20%,var(--bg-surface)_28%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--bg-surface)] to-transparent"
          />
          <div className="relative z-10 mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-16">
            <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
              <h1
                data-testid="landing-hero-h1"
                className="text-4xl font-semibold tracking-[-0.035em] text-[var(--text-primary)] sm:text-5xl lg:text-[54px] lg:leading-[1.1]"
              >
                <span className="block sm:whitespace-nowrap">
                  Think on an{" "}
                  <span className="relative inline-block">
                    infinite canvas.
                    <svg
                      viewBox="0 0 260 12"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-1 left-0 h-2.5 w-full text-[var(--accent)]"
                    >
                      <path
                        d="M3 8.5C68 3.2 178 2.4 257 7.2"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </span>
                <span className="mt-1 block sm:whitespace-nowrap">
                  Draw <span className="text-[var(--accent)]">live</span> with your team.
                </span>
              </h1>

              <p className="mt-5 max-w-lg text-pretty text-base leading-relaxed text-[var(--text-secondary)]">
                Sketch diagrams, flows, and notes on an infinite canvas. Share a live link whenever
                you want others to watch or draw with you.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link href="/board?id=sandbox">
                  <Button
                    size="lg"
                    className="gap-2 bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] transition-all hover:bg-[var(--accent-hover)]"
                  >
                    Start drawing
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#live">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    See how live works
                  </Button>
                </a>
              </div>
            </div>

            <div className="mt-10 sm:mt-12">
              <LandingMiniCanvas theme={theme} />
            </div>
          </div>
        </section>

        {/* Sections 1–3 */}
        <StudioSections theme={theme} />

        {/* Section 5: Interactive Templates Showcase */}
        <section id="templates" className="border-b border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-balance text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                  Start from a template.
                  <span className="mt-1 block text-[var(--text-secondary)]">
                    Skip the blank canvas.
                  </span>
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                  Pick a ready-made architecture diagram, sprint board, wireframe, or mindmap and
                  customize every node right in the browser.
                </p>
              </div>
              <Link
                href="/templates"
                className="t-interactive inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]"
              >
                Browse all {BOARD_TEMPLATES.length} templates
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {/* Category Filter Strip */}
            <div
              data-testid="landing-template-tabs"
              className="mt-8 flex flex-wrap items-center gap-1.5"
            >
              {TEMPLATE_TABS.map((tab) => {
                const active = templateTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTemplateTab(tab)}
                    className={`t-interactive inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
                      active
                        ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab === "Featured" && <Sparkles className="h-3 w-3" />}
                    {tab}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
              {visibleTemplates.map((tpl) => (
                <Link
                  key={tpl.id}
                  href={`/board?id=sandbox&template=${encodeURIComponent(tpl.id)}`}
                  className="t-interactive group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-island)]"
                >
                  {/* Mini window chrome */}
                  <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="h-2 w-2 rounded-full bg-[#FF5F57]/85" />
                      <span className="h-2 w-2 rounded-full bg-[#FEBC2E]/85" />
                      <span className="h-2 w-2 rounded-full bg-[#28C840]/85" />
                    </div>
                    <span className="rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                      {tpl.category}
                    </span>
                  </div>

                  {/* Dotted canvas SVG diagram preview */}
                  <div
                    style={{
                      backgroundImage:
                        theme === "dark"
                          ? "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)"
                          : "radial-gradient(rgba(9,9,11,0.11) 1px, transparent 1px)",
                      backgroundSize: "16px 16px",
                    }}
                    className="relative flex h-52 items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tpl.dataUrl}
                      alt={tpl.title}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-foreground)] opacity-0 shadow-xs transition-opacity group-hover:opacity-100">
                      Open template
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--text-accent)]">
                        {tpl.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {tpl.description}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
                      <span className="tabular-nums">{tpl.nodeCount} shapes &amp; links</span>
                      <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--text-accent)]">
                        Use template →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <h2 className="text-balance text-2xl font-semibold tracking-[-0.03em] text-[var(--text-primary)] sm:text-4xl sm:leading-[1.12]">
                  Open a blank board.
                  <span className="mt-1 block text-[var(--text-secondary)]">
                    Start in seconds.
                  </span>
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  No sign-in walls or workspace setup. Sketch on an infinite canvas, export to JSON
                  or SVG, and share a live link anytime.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link href="/board?id=sandbox">
                    <Button
                      size="lg"
                      className="gap-2 bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] transition-all hover:bg-[var(--accent-hover)]"
                    >
                      Start drawing
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link href="/templates">
                    <Button size="lg" variant="outline">
                      Browse templates
                    </Button>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div
                  className={`overflow-hidden rounded-3xl border p-4 shadow-[var(--shadow-island)] backdrop-blur-md sm:p-5 ${
                    theme === "dark"
                      ? "border-[var(--border-subtle)] bg-[radial-gradient(ellipse_at_top,#16161a_0%,#09090b_75%)]"
                      : "border-zinc-200/90 bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,rgba(235,155,22,0.08)_0%,rgba(255,255,255,0.94)_62%,#FFFFFF_100%)]"
                  }`}
                >
                  <div className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] shadow-[0_20px_48px_-14px_rgba(9,9,11,0.16)] dark:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.8)]">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57] ring-1 ring-black/10" />
                          <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E] ring-1 ring-black/10" />
                          <span className="h-2.5 w-2.5 rounded-full bg-[#28C840] ring-1 ring-black/10" />
                        </div>
                        <span className="font-semibold text-[var(--text-primary)]">
                          New Scratchpad
                        </span>
                      </div>

                      <Link
                        href="/board?id=sandbox"
                        className="t-interactive inline-flex h-6 items-center gap-1 rounded-md bg-[var(--accent)] px-2 text-[10px] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                      >
                        <Radio className="h-2.5 w-2.5" />
                        Go live
                      </Link>
                    </div>

                    <div
                      style={{
                        backgroundImage:
                          theme === "dark"
                            ? "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)"
                            : "radial-gradient(rgba(9,9,11,0.11) 1px, transparent 1px)",
                        backgroundSize: "18px 18px",
                      }}
                      className="relative flex min-h-[210px] items-center justify-center px-6 py-8"
                    >
                      {/* Mini left tool rail */}
                      <div
                        aria-hidden="true"
                        className="absolute left-3 top-1/2 hidden -translate-y-1/2 flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1 shadow-xs sm:flex"
                      >
                        {[MousePointer2, Square, Diamond, Circle, ArrowUpRight, Pencil, StickyNote].map(
                          (Icon, idx) => (
                            <span
                              key={idx}
                              className={`flex h-6 w-6 items-center justify-center rounded-md ${
                                idx === 0
                                  ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                                  : "text-[var(--text-muted)]"
                              }`}
                            >
                              <Icon className="h-3 w-3" />
                            </span>
                          ),
                        )}
                      </div>

                      {/* Quick-start interactive launchpad */}
                      <div className="flex flex-col items-center gap-3 text-center">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Jump right in
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <Link
                            href="/board?id=sandbox"
                            className="t-interactive inline-flex items-center gap-1.5 rounded-xl border border-[var(--accent)]/50 bg-[var(--bg-active-tool)] px-3.5 py-2 text-xs font-semibold text-[var(--text-accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-foreground)]"
                          >
                            Blank Canvas
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            href="/board?id=sandbox&template=tpl-product-strategy-mindmap"
                            className="t-interactive inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]"
                          >
                            Mindmap
                          </Link>
                          <Link
                            href="/board?id=sandbox&template=tpl-saas-wireframe-kit"
                            className="t-interactive inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)]"
                          >
                            Wireframe
                          </Link>
                        </div>
                      </div>

                      <span
                        title="Saving locally in browser"
                        className="absolute bottom-3 right-3 inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95"
                      >
                        <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Grounded Studio Footer */}
        <footer className="bg-[var(--bg-surface)]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-14 text-xs text-[var(--text-secondary)] sm:grid-cols-12">
            <div className="space-y-4 sm:col-span-5">
              <Link href="/" className="inline-flex items-center">
                <BrandLogo size={28} wordmarkClassName="text-base font-bold tracking-tight" />
              </Link>
              <p className="max-w-xs leading-relaxed text-[var(--text-secondary)]">
                Fast infinite whiteboard in your browser. Sketch diagrams locally and share a live
                room link whenever you need your team.
              </p>
              <Link
                href="/board?id=sandbox"
                className="t-interactive inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                Open board
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5 sm:col-span-2">
              <p className="font-semibold text-[var(--text-primary)]">Product</p>
              <div className="flex flex-col gap-2">
                <Link href="/board?id=sandbox" className="hover:text-[var(--text-primary)]">
                  Start drawing
                </Link>
                <Link href="/templates" className="hover:text-[var(--text-primary)]">
                  Templates
                </Link>
                <Link href="/dashboard" className="hover:text-[var(--text-primary)]">
                  Saved boards
                </Link>
                <Link href="/settings" className="hover:text-[var(--text-primary)]">
                  Settings
                </Link>
              </div>
            </div>

            <div className="space-y-2.5 sm:col-span-2">
              <p className="font-semibold text-[var(--text-primary)]">Workspace</p>
              <div className="flex flex-col gap-2">
                <a href="#instant" className="hover:text-[var(--text-primary)]">
                  Local boards
                </a>
                <a href="#live" className="hover:text-[var(--text-primary)]">
                  Go live
                </a>
                <a href="#talk" className="hover:text-[var(--text-primary)]">
                  Chat &amp; voice
                </a>
                <a href="#templates" className="hover:text-[var(--text-primary)]">
                  Template kits
                </a>
              </div>
            </div>

            <div className="space-y-2.5 sm:col-span-3">
              <p className="font-semibold text-[var(--text-primary)]">Export Formats</p>
              <div className="flex flex-wrap gap-1.5">
                {["PNG", "WebP", "SVG", "JSON", "HTML"].map((fmt) => (
                  <span
                    key={fmt}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1 font-mono text-[10px] font-medium text-[var(--text-secondary)]"
                  >
                    {fmt}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] px-6 py-4 text-[11px] text-[var(--text-muted)]">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <span>© {new Date().getFullYear()} {BRAND.name}</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="hover:text-[var(--text-primary)]"
                >
                  {theme === "light" ? "Dark theme" : "Light theme"}
                </button>
                <a href="#" className="hover:text-[var(--text-primary)]">
                  Back to top ↑
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
