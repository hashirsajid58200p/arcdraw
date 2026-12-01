"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, Minus, Plus, RotateCcw, Search } from "lucide-react";
import { DEFAULT_APP_STATE } from "@unamed/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { exportSceneToSvgString } from "@/engine";
import { apiClient } from "@/lib/apiClient";
import { BOARD_TEMPLATES, type BoardTemplate } from "@/lib/templatesCatalog";
import { useAuth } from "@/lib/useAuth";
import { useUiStore } from "@/stores/uiStore";

const CATEGORIES = ["All", "Architecture", "Engineering", "Product", "Brainstorm", "Design"] as const;

export default function TemplatesPage() {
  const router = useRouter();
  const { session } = useAuth();
  const theme = useUiStore((s) => s.theme);
  const [category, setCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [previewTpl, setPreviewTpl] = useState<BoardTemplate | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);

  const previews = useMemo(() => {
    const out: Record<string, { dataUrl: string; count: number }> = {};
    for (const tpl of BOARD_TEMPLATES) {
      const elements = tpl.buildElements();
      const svg = exportSceneToSvgString({
        elements,
        theme,
        transparentBackground: true,
        padding: 20,
      });
      out[tpl.id] = {
        dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        count: elements.length,
      };
    }
    return out;
  }, [theme]);

  const filtered = BOARD_TEMPLATES.filter((t) => {
    const matchesCat = category === "All" || t.category === category;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q));
    return matchesCat && matchesSearch;
  });

  const handleUseTemplate = async (tpl: BoardTemplate) => {
    // Zero-signup instant isolated live studio room for guests & portfolio reviewers
    if (!session) {
      const freshRoom = `live-${crypto.randomUUID().slice(0, 8)}`;
      router.push(`/board?id=${encodeURIComponent(freshRoom)}&template=${encodeURIComponent(tpl.id)}`);
      return;
    }
    setCreatingId(tpl.id);
    try {
      const elements = tpl.buildElements();
      const res = await apiClient.createBoard({
        title: tpl.title,
        initialScene: {
          schemaVersion: 1,
          elements,
          appState: DEFAULT_APP_STATE,
          files: {},
        },
      });
      router.push(`/board?id=${encodeURIComponent(res.board.id)}`);
    } catch {
      router.push(`/board?id=sandbox&template=${encodeURIComponent(tpl.id)}`);
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <WorkspaceShell>
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-2 lg:h-14 lg:py-0">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold">Pro Blueprints Gallery</h1>
          <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
            {filtered.length} blueprints
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <Input
              controlSize="sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Kafka, RAG, ERD..."
              className="w-48 pl-8"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`t-interactive inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium ${
                  category === cat
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="space-y-5 p-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tpl) => {
            const meta = previews[tpl.id];
            return (
              <div
                key={tpl.id}
                data-testid={`template-${tpl.id}`}
                className="t-interactive group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-island)]"
              >
                <div className="flex h-52 items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  {meta?.dataUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={meta.dataUrl}
                      alt={tpl.title}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>{tpl.category}</span>
                      <span className="tabular-nums">{meta?.count ?? 0} nodes</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                      {tpl.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={creatingId === tpl.id}
                      data-testid={`use-template-${tpl.id}`}
                      onClick={() => handleUseTemplate(tpl)}
                    >
                      {creatingId === tpl.id
                        ? "Creating..."
                        : session
                          ? "Use Template"
                          : "Open in Studio"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      data-testid={`preview-template-${tpl.id}`}
                      onClick={() => {
                        setPreviewZoom(1);
                        setPreviewTpl(tpl);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Interactive Zoomable Blueprint Preview Modal */}
      <Dialog open={Boolean(previewTpl)} onOpenChange={(v) => !v && setPreviewTpl(null)}>
        <DialogContent className="max-w-4xl">
          {previewTpl && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div>
                    <DialogTitle>{previewTpl.title}</DialogTitle>
                    <DialogDescription>{previewTpl.description}</DialogDescription>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.max(0.6, +(z - 0.25).toFixed(2)))}
                      className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--bg-muted)]"
                      title="Zoom out"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-11 text-center text-[11px] font-medium tabular-nums">
                      {Math.round(previewZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.min(2.25, +(z + 0.25).toFixed(2)))}
                      className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--bg-muted)]"
                      title="Zoom in"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(1)}
                      className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--bg-muted)]"
                      title="Reset zoom"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </DialogHeader>

              <div className="mt-2 h-[430px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] bg-[radial-gradient(var(--border-strong)_0.75px,transparent_0.75px)] p-6 [background-size:16px_16px]">
                <div className="flex min-h-full min-w-full items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previews[previewTpl.id]?.dataUrl}
                    alt={previewTpl.title}
                    style={{ transform: `scale(${previewZoom})`, transformOrigin: "center center" }}
                    className="max-h-full max-w-full object-contain transition-transform duration-150"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                  <span className="tabular-nums">{previews[previewTpl.id]?.count ?? 0} editable elements</span>
                  <span>·</span>
                  <span>{previewTpl.complexity}</span>
                  <span>·</span>
                  <span>{previewTpl.tags.join(" · ")}</span>
                </div>
                <Button size="sm" onClick={() => handleUseTemplate(previewTpl)}>
                  {session ? "Create Editable Board" : "Open Live in Studio"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </WorkspaceShell>
  );
}
