"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  Image as ImageIcon,
  Upload,
} from "lucide-react";
import { BRAND } from "@unamed/shared";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  copyPngBlobToClipboard,
  downloadBlob,
  exportSceneToHtmlString,
  exportSceneToPngBlob,
  exportSceneToRasterBlob,
  exportSceneToSvgString,
  exportSceneWithFilesJson,
  importSceneJson,
} from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";

type PreviewTab = "visual" | "svg" | "json";

export function ExportDialog({
  open,
  onOpenChange,
  onNotice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNotice?: (msg: string) => void;
}) {
  const elements = useCanvasStore((s) => s.elements);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const boardTitle = useCanvasStore((s) => s.boardTitle);
  const pages = useCanvasStore((s) => s.pages);
  const activePageId = useCanvasStore((s) => s.activePageId);
  const appState = useCanvasStore((s) => s.appState);
  const theme = useUiStore((s) => s.theme);

  const [previewTab, setPreviewTab] = useState<PreviewTab>("visual");
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [transparentBg, setTransparentBg] = useState(false);
  const [darkExport, setDarkExport] = useState(theme === "dark");
  const [onlySelection, setOnlySelection] = useState(false);
  const [jsonPreview, setJsonPreview] = useState<string>("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const safeSlug = boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || BRAND.slug;

  const activeElements = useMemo(
    () =>
      elements.filter(
        (el) => !el.isDeleted && (!onlySelection || selectedIds.includes(el.id)),
      ),
    [elements, onlySelection, selectedIds],
  );

  const svgString = useMemo(() => {
    if (!open || activeElements.length === 0) return "";
    return exportSceneToSvgString({
      elements,
      selectedIds,
      onlySelection,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
  }, [open, activeElements.length, elements, selectedIds, onlySelection, darkExport, transparentBg]);

  const previewDataUrl = useMemo(() => {
    if (!svgString) return null;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  }, [svgString]);

  useEffect(() => {
    if (!open || previewTab !== "json") return;
    let cancelled = false;
    void exportSceneWithFilesJson({
      schemaVersion: BRAND.sceneVersion,
      elements: activeElements,
      pages,
      activePageId,
      appState,
      files: {},
    }).then((txt) => {
      if (!cancelled) setJsonPreview(txt);
    });
    return () => {
      cancelled = true;
    };
  }, [open, previewTab, activeElements, pages, activePageId, appState]);

  const markCopied = (key: string) => {
    setCopiedCode(key);
    setTimeout(() => setCopiedCode((prev) => (prev === key ? null : prev)), 1600);
  };

  const handleDownloadPng = async () => {
    const blob = await exportSceneToPngBlob({
      elements,
      selectedIds,
      onlySelection,
      scale,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
    downloadBlob(blob, `${safeSlug}-${scale}x.png`);
    onNotice?.(`Exported ${safeSlug}-${scale}x.png`);
  };

  const handleDownloadWebp = async () => {
    const blob = await exportSceneToRasterBlob(
      {
        elements,
        selectedIds,
        onlySelection,
        scale,
        theme: darkExport ? "dark" : "light",
        transparentBackground: transparentBg,
      },
      "image/webp",
    );
    downloadBlob(blob, `${safeSlug}-${scale}x.webp`);
    onNotice?.(`Exported ${safeSlug}-${scale}x.webp`);
  };

  const handleCopyPng = async () => {
    const blob = await exportSceneToPngBlob({
      elements,
      selectedIds,
      onlySelection,
      scale,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
    const ok = await copyPngBlobToClipboard(blob);
    if (ok) markCopied("png");
    onNotice?.(ok ? "Copied PNG to clipboard" : "Clipboard write unavailable in browser");
  };

  const handleDownloadSvg = () => {
    const svg = exportSceneToSvgString({
      elements,
      selectedIds,
      onlySelection,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${safeSlug}.svg`);
    onNotice?.(`Exported ${safeSlug}.svg`);
  };

  const handleCopySvg = async () => {
    const svg = exportSceneToSvgString({
      elements,
      selectedIds,
      onlySelection,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
    await navigator.clipboard.writeText(svg);
    markCopied("svg");
    onNotice?.("Copied SVG to clipboard");
  };

  const buildFullJson = () =>
    exportSceneWithFilesJson({
      schemaVersion: BRAND.sceneVersion,
      elements: activeElements,
      pages,
      activePageId,
      appState,
      files: {},
    });

  const handleDownloadJson = async () => {
    const json = await buildFullJson();
    downloadBlob(new Blob([json], { type: "application/json" }), `${safeSlug}.${BRAND.slug}.json`);
    onNotice?.(`Exported ${safeSlug}.${BRAND.slug}.json`);
  };

  const handleCopyJson = async () => {
    const json = await buildFullJson();
    await navigator.clipboard.writeText(json);
    markCopied("json");
    onNotice?.("Copied JSON to clipboard");
  };

  const handleDownloadHtml = () => {
    const html = exportSceneToHtmlString(
      {
        elements,
        selectedIds,
        onlySelection,
        theme: darkExport ? "dark" : "light",
        transparentBackground: transparentBg,
      },
      boardTitle,
    );
    downloadBlob(new Blob([html], { type: "text/html" }), `${safeSlug}.html`);
    onNotice?.(`Exported ${safeSlug}.html`);
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const scene = await importSceneJson(text);
    useCanvasStore.getState().setElements(scene.elements, true);
    useCanvasStore.getState().updateAppState(scene.appState);
    onNotice?.(`Imported ${scene.elements.length} elements`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Export &amp; Import</DialogTitle>
          <DialogDescription>
            Preview and export PNG, WebP, SVG, JSON, or HTML.
          </DialogDescription>
        </DialogHeader>

        {/* Preview Switcher: Visual / SVG / JSON */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5 text-xs">
            {(
              [
                { id: "visual", label: "Preview", icon: ImageIcon },
                { id: "svg", label: "SVG", icon: FileCode2 },
                { id: "json", label: "JSON", icon: FileJson },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = previewTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`export-tab-${t.id}`}
                  onClick={() => setPreviewTab(t.id)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 font-medium transition-colors ${
                    active
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {previewTab === "svg" && svgString && (
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={handleCopySvg}>
              {copiedCode === "svg" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCode === "svg" ? "Copied" : "Copy SVG"}
            </Button>
          )}
          {previewTab === "json" && jsonPreview && (
            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={handleCopyJson}>
              {copiedCode === "json" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCode === "json" ? "Copied" : "Copy JSON"}
            </Button>
          )}
        </div>

        {/* Live Preview Viewport */}
        {previewTab === "visual" ? (
          <div
            data-testid="export-live-preview"
            className="mt-2 flex h-40 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] p-3"
            style={
              transparentBg
                ? {
                    backgroundImage:
                      "linear-gradient(45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.09) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.09) 75%)",
                    backgroundSize: "14px 14px",
                    backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
                  }
                : {
                    backgroundColor: darkExport ? "#000000" : "#FFFFFF",
                  }
            }
          >
            {previewDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewDataUrl}
                alt="Export preview"
                className="max-h-full max-w-full rounded object-contain"
              />
            ) : (
              <span className="text-[11px] text-[var(--text-muted)]">
                Draw something on the canvas to preview
              </span>
            )}
          </div>
        ) : previewTab === "svg" ? (
          <pre
            data-testid="export-svg-preview"
            className="scrollbar-thin mt-2 h-40 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]"
          >
            {svgString || "<!-- Empty canvas -->"}
          </pre>
        ) : (
          <pre
            data-testid="export-json-preview"
            className="scrollbar-thin mt-2 h-40 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 font-mono text-[11px] leading-relaxed text-[var(--text-primary)]"
          >
            {jsonPreview || "{}"}
          </pre>
        )}

        {/* Export Options */}
        <div className="mt-2.5 space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] px-3 py-2">
            <span className="font-medium">Scale</span>
            <div className="flex gap-1">
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`rounded-md px-2.5 py-0.5 font-medium tabular-nums ${
                    scale === s
                      ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                      : "hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={transparentBg}
              onClick={() => setTransparentBg((v) => !v)}
              className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="font-medium">Transparent</span>
              <span
                className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full transition-colors ${
                  transparentBg ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                    transparentBg ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={darkExport}
              onClick={() => setDarkExport((v) => !v)}
              className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="font-medium">Dark theme</span>
              <span
                className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full transition-colors ${
                  darkExport ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                    darkExport ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          {selectedIds.length > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={onlySelection}
              onClick={() => setOnlySelection((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="font-medium">Selected only ({selectedIds.length})</span>
              <span
                className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full transition-colors ${
                  onlySelection ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform ${
                    onlySelection ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          )}
        </div>

        {/* Multi-format Export Grid */}
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={handleDownloadPng} data-testid="export-png-btn" className="gap-1.5">
              <ImageIcon className="h-4 w-4" />
              PNG ({scale}x)
            </Button>
            <Button variant="outline" onClick={handleCopyPng} className="gap-1.5">
              {copiedCode === "png" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedCode === "png" ? "Copied PNG" : "Copy PNG"}
            </Button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <Button size="sm" variant="outline" onClick={handleDownloadSvg} data-testid="export-svg-btn">
              <Download className="h-3.5 w-3.5" />
              SVG
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadJson} data-testid="export-json-btn">
              <FileJson className="h-3.5 w-3.5" />
              JSON
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadWebp} data-testid="export-webp-btn">
              <ImageIcon className="h-3.5 w-3.5" />
              WebP
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadHtml} data-testid="export-html-btn">
              <Code2 className="h-3.5 w-3.5" />
              HTML
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button size="sm" variant="ghost" onClick={handleCopySvg} className="gap-1.5 text-xs">
              {copiedCode === "svg" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy SVG code
            </Button>
            <Button size="sm" variant="ghost" onClick={handleCopyJson} className="gap-1.5 text-xs">
              {copiedCode === "json" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy JSON data
            </Button>
          </div>
        </div>

        <div className="mt-2 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            data-testid="import-json-btn"
            className="t-interactive flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .{BRAND.slug}.json file
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportJson(f);
              e.target.value = "";
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
