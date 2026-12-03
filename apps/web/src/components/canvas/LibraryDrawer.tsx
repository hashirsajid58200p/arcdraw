"use client";

import React, { useEffect, useState } from "react";
import { Blocks, Layers, Plus } from "lucide-react";
import { BRAND, type CanvasElement, type CustomLibraryDto } from "@unamed/shared";
import { Button } from "@/components/ui/button";
import { StudioSidePanel } from "@/components/ui/sheet";
import {
  cloneElementsWithNewIds,
  getCommonBounds,
  screenToScene,
  STARTER_STENCIL_PACKS,
  zoomToFitBounds,
} from "@/engine";
import { BOARD_TEMPLATES, type BoardTemplate } from "@/lib/templatesCatalog";
import { useCanvasStore } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";

const LOCAL_LIBS_KEY = `${BRAND.storagePrefix}_custom_libraries`;

function loadLocalLibs(): CustomLibraryDto[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_LIBS_KEY);
    return raw ? (JSON.parse(raw) as CustomLibraryDto[]) : [];
  } catch {
    return [];
  }
}

export function LibraryDrawer({
  open,
  onClose,
  onNotice,
  onSceneCommitted,
}: {
  open: boolean;
  onClose: () => void;
  onNotice?: (msg: string) => void;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}) {
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const [tab, setTab] = useState<"blueprints" | "stencils">("blueprints");
  const [customLibs, setCustomLibs] = useState<CustomLibraryDto[]>([]);

  useEffect(() => {
    if (!open) return;
    setCustomLibs(loadLocalLibs());
  }, [open]);

  const insertBlueprint = (tpl: BoardTemplate) => {
    const st = useCanvasStore.getState();
    const rawItems = tpl.buildElements();
    const tagged =
      st.activePageId === "page-1"
        ? rawItems
        : rawItems.map((el) => ({ ...el, pageId: st.activePageId }));
    const next = [...st.elements, ...tagged];
    st.setElements(next, true);
    st.setSelectedIds(tagged.map((el) => el.id));
    onSceneCommitted?.(next);
    const bounds = getCommonBounds(tagged);
    if (bounds && typeof window !== "undefined") {
      useViewportStore
        .getState()
        .setViewport(zoomToFitBounds(bounds, window.innerWidth, window.innerHeight, 96));
    }
    onNotice?.(`Inserted ${tpl.title} (${tagged.length} nodes)`);
  };

  const insertPack = (packId: string) => {
    const pack = STARTER_STENCIL_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    const vp = useViewportStore.getState();
    const [cx, cy] = screenToScene(window.innerWidth / 2, window.innerHeight / 2, vp);
    const st = useCanvasStore.getState();
    const items = pack
      .buildElements(cx - 140, cy - 60)
      .map((el) => (st.activePageId === "page-1" ? el : { ...el, pageId: st.activePageId }));
    const next = [...st.elements, ...items];
    st.setElements(next, true);
    st.setSelectedIds(items.map((i) => i.id));
    onSceneCommitted?.(next);
    onNotice?.(`Inserted ${pack.name}`);
  };

  const handleSaveSelection = () => {
    const st = useCanvasStore.getState();
    const sel = st.elements.filter((el) => !el.isDeleted && st.selectedIds.includes(el.id));
    if (sel.length === 0) return;

    const newLib: CustomLibraryDto = {
      id: `lib-${crypto.randomUUID().slice(0, 8)}`,
      userId: "local",
      name: `Stencil (${sel.length} items)`,
      items: [
        {
          id: `item-${crypto.randomUUID().slice(0, 8)}`,
          name: `Saved ${new Date().toLocaleTimeString()}`,
          elements: cloneElementsWithNewIds(sel, 0, 0),
          created: Date.now(),
        },
      ],
      createdAt: new Date().toISOString(),
    };
    const next = [newLib, ...customLibs];
    setCustomLibs(next);
    try {
      window.localStorage.setItem(LOCAL_LIBS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    onNotice?.("Saved selection to My Library");
  };

  return (
    <StudioSidePanel
      open={open}
      onClose={onClose}
      side="right"
      testId="library-drawer"
      className="w-88"
      title="Blueprints & Library"
      subtitle="Insert complex systems or reusable packs"
      icon={<Blocks className="h-4 w-4 text-[var(--accent)]" />}
    >
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1 text-xs">
        <button
          type="button"
          onClick={() => setTab("blueprints")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium ${
            tab === "blueprints"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Blueprints ({BOARD_TEMPLATES.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("stencils")}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium ${
            tab === "stencils"
              ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Blocks className="h-3.5 w-3.5" />
          Stencils
        </button>
      </div>

      {tab === "blueprints" ? (
        <div className="scrollbar-thin max-h-[calc(100vh-220px)] space-y-2 overflow-y-auto pr-1">
          {BOARD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              data-testid={`drawer-insert-${tpl.id}`}
              onClick={() => insertBlueprint(tpl)}
              className="t-interactive flex w-full flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-left hover:border-[var(--accent)]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="rounded bg-[var(--bg-active-tool)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-accent)]">
                  {tpl.category}
                </span>
                <span className="text-[10px] tabular-nums text-[var(--text-muted)]">
                  {tpl.complexity}
                </span>
              </div>
              <span className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">
                {tpl.title}
              </span>
              <span className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {tpl.description}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {STARTER_STENCIL_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => insertPack(pack.id)}
                className="t-interactive flex w-full flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-left hover:border-[var(--accent)]"
              >
                <span className="text-xs font-semibold text-[var(--text-primary)]">{pack.name}</span>
                <span className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {pack.description}
                </span>
              </button>
            ))}
          </div>

          {selectedIds.length > 0 && (
            <Button variant="outline" size="sm" className="mt-3 w-full" onClick={handleSaveSelection}>
              <Plus className="h-3.5 w-3.5" />
              Save Selection to Library
            </Button>
          )}

          {customLibs.length > 0 && (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                My Libraries
              </p>
              <div className="space-y-1.5">
                {customLibs.map((lib) => (
                  <button
                    key={lib.id}
                    type="button"
                    onClick={() => {
                      const first = lib.items[0];
                      if (!first) return;
                      const cloned = cloneElementsWithNewIds(first.elements, 40, 40);
                      const st = useCanvasStore.getState();
                      const next = [...st.elements, ...cloned];
                      st.setElements(next, true);
                      st.setSelectedIds(cloned.map((c) => c.id));
                      onSceneCommitted?.(next);
                    }}
                    className="t-interactive w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-left text-xs font-medium hover:bg-[var(--bg-muted)]"
                  >
                    {lib.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </StudioSidePanel>
  );
}
