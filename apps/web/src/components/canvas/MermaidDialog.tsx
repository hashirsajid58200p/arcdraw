"use client";

import React, { useMemo, useState } from "react";
import { GitBranch, Network, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  bumpElementVersion,
  markdownToMindmapElements,
  mermaidToCanvasElements,
  exportSceneToSvgString,
  zoomToFitBounds,
  getCommonBounds,
} from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";
import { useViewportStore } from "@/stores/viewportStore";

const DEFAULT_MERMAID = `flowchart TD
  A[Client Request] -->|HTTPS| B(Edge Worker)
  B --> C{Cache Hit?}
  C -->|Yes| D[KV Store]
  C -->|No| E[D1 Database]`;

const DEFAULT_MARKDOWN = `# Product Launch Plan
- Engineering
  - Canvas Engine
  - Real-Time Sync
- Design
  - Design Tokens
  - Motion Audit
- Growth
  - Templates Gallery`;

export function MermaidDialog({
  open,
  onOpenChange,
  onInserted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInserted?: (label: string) => void;
}) {
  const [tab, setTab] = useState<"mermaid" | "markdown">("mermaid");
  const [mermaidText, setMermaidText] = useState(DEFAULT_MERMAID);
  const [markdownText, setMarkdownText] = useState(DEFAULT_MARKDOWN);
  const [linkedGroupTag, setLinkedGroupTag] = useState<string | null>(null);
  const theme = useUiStore((s) => s.theme);

  const previewElements = useMemo(() => {
    try {
      return tab === "mermaid"
        ? mermaidToCanvasElements(mermaidText, 40, 40)
        : markdownToMindmapElements(markdownText, 40, 140);
    } catch {
      return [];
    }
  }, [tab, mermaidText, markdownText]);

  const previewSvg = useMemo(() => {
    if (previewElements.length === 0) return "";
    return exportSceneToSvgString({
      elements: previewElements,
      theme,
      transparentBackground: true,
      padding: 20,
    });
  }, [previewElements, theme]);

  const handleInsert = (liveUpdate = false) => {
    if (previewElements.length === 0) return;
    const st = useCanvasStore.getState();
    const syncTag = linkedGroupTag ?? `mermaid-sync-${crypto.randomUUID().slice(0, 6)}`;
    const tagged = previewElements.map((e) => ({
      ...e,
      pageId: st.activePageId,
      groupIds: [...e.groupIds, syncTag],
    }));

    let next = st.elements;
    if (liveUpdate && linkedGroupTag) {
      next = st.elements.map((el) =>
        el.groupIds.includes(linkedGroupTag)
          ? bumpElementVersion({ ...el, isDeleted: true })
          : el,
      );
    }

    const committed = [...next, ...tagged];
    st.setElements(committed, true);
    st.setSelectedIds(tagged.map((e) => e.id));
    setLinkedGroupTag(syncTag);

    if (!liveUpdate) {
      const bounds = getCommonBounds(tagged);
      if (bounds && typeof window !== "undefined") {
        useViewportStore
          .getState()
          .setViewport(zoomToFitBounds(bounds, window.innerWidth, window.innerHeight, 96));
      }
      onOpenChange(false);
    }

    onInserted?.(
      liveUpdate
        ? "Synced Mermaid diagram in place"
        : tab === "mermaid"
          ? "Inserted Mermaid Diagram"
          : "Inserted Markdown Mindmap",
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Text-to-Diagram Converter &amp; Live Sync</DialogTitle>
          <DialogDescription>
            Convert Mermaid flowcharts or Markdown outlines into editable canvas elements, and
            live-update linked diagrams without resetting your viewport.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "mermaid" | "markdown")}>
          <TabsList>
            <TabsTrigger value="mermaid" className="gap-1.5">
              <GitBranch className="h-3.5 w-3.5" />
              Mermaid Flowchart
            </TabsTrigger>
            <TabsTrigger value="markdown" className="gap-1.5">
              <Network className="h-3.5 w-3.5" />
              Markdown Mindmap
            </TabsTrigger>
          </TabsList>

          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <TabsContent value="mermaid" className="mt-0">
                <textarea
                  value={mermaidText}
                  onChange={(e) => setMermaidText(e.target.value)}
                  data-testid="mermaid-input"
                  rows={12}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </TabsContent>
              <TabsContent value="markdown" className="mt-0">
                <textarea
                  value={markdownText}
                  onChange={(e) => setMarkdownText(e.target.value)}
                  data-testid="markdown-input"
                  rows={12}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </TabsContent>
            </div>

            <div className="flex h-[264px] flex-col items-center justify-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
              {previewSvg ? (
                <div
                  className="flex h-full w-full items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full"
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              ) : (
                <span className="text-xs text-[var(--text-muted)]">
                  Enter valid syntax to preview
                </span>
              )}
            </div>
          </div>
        </Tabs>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs text-[var(--text-muted)]">
            {previewElements.length} editable elements ready
            {linkedGroupTag ? " — Live link active" : ""}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {linkedGroupTag && (
              <Button
                variant="secondary"
                onClick={() => handleInsert(true)}
                disabled={previewElements.length === 0}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Update Linked Diagram
              </Button>
            )}
            <Button
              onClick={() => handleInsert(false)}
              disabled={previewElements.length === 0}
              data-testid="insert-diagram-btn"
            >
              Insert as Editable Elements
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
