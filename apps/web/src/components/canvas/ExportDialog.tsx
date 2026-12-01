"use client";

import React, { useMemo, useRef, useState } from "react";
import { Copy, Download, FileJson, Image as ImageIcon, Upload } from "lucide-react";
import { BRAND } from "@unamed/shared";
import { OwlMascot } from "@/components/brand";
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
  exportSceneToPngBlob,
  exportSceneToSvgString,
  exportSceneWithFilesJson,
  importSceneJson,
} from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";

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
  const appState = useCanvasStore((s) => s.appState);
  const theme = useUiStore((s) => s.theme);

  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [transparentBg, setTransparentBg] = useState(false);
  const [darkExport, setDarkExport] = useState(theme === "dark");
  const [onlySelection, setOnlySelection] = useState(false);
  const [exportedOnce, setExportedOnce] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const safeSlug = boardTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || BRAND.slug;

  const activeCount = useMemo(
    () =>
      elements.filter(
        (el) => !el.isDeleted && (!onlySelection || selectedIds.includes(el.id))
      ).length,
    [elements, onlySelection, selectedIds]
  );

  const previewDataUrl = useMemo(() => {
    if (!open || activeCount === 0) return null;
    const svg = exportSceneToSvgString({
      elements,
      selectedIds,
      onlySelection,
      theme: darkExport ? "dark" : "light",
      transparentBackground: transparentBg,
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [open, activeCount, elements, selectedIds, onlySelection, darkExport, transparentBg]);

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
    setExportedOnce(true);
    onNotice?.(`Exported ${safeSlug}-${scale}x.png`);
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
    if (ok) setExportedOnce(true);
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
    setExportedOnce(true);
    onNotice?.(`Exported ${safeSlug}.svg`);
  };

  const handleDownloadJson = async () => {
    const json = await exportSceneWithFilesJson({
      schemaVersion: BRAND.sceneVersion,
      elements,
      pages: useCanvasStore.getState().pages,
      activePageId: useCanvasStore.getState().activePageId,
      appState,
      files: {},
    });
    downloadBlob(new Blob([json], { type: "application/json" }), `${safeSlug}.${BRAND.slug}.json`);
    setExportedOnce(true);
    onNotice?.(`Saved ${safeSlug}.${BRAND.slug}.json`);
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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Export &amp; Import Scene</DialogTitle>
          <DialogDescription>
            Export high-resolution PNG, vector SVG, or portable .{BRAND.slug}.json files.
          </DialogDescription>
        </DialogHeader>

        {exportedOnce && (
          <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-active-tool)] px-3 py-2 text-xs">
            <OwlMascot pose="celebrate" className="h-11 w-11 shrink-0" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">Looking sharp!</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Your {BRAND.name} export is ready to share anywhere.
              </p>
            </div>
          </div>
        )}

        <div
          data-testid="export-live-preview"
          className="mt-3 flex h-36 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] p-3"
          style={
            transparentBg
              ? {
                  backgroundImage:
                    "linear-gradient(45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.09) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.09) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.09) 75%)",
                  backgroundSize: "14px 14px",
                  backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
                }
              : {
                  backgroundColor: darkExport ? "#0E0F12" : "#F8F7F4",
                }
          }
        >
          {previewDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewDataUrl}
              alt="Live export preview"
              className="max-h-full max-w-full rounded object-contain"
            />
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Add objects on canvas to preview export
            </span>
          )}
        </div>

        <div className="mt-3 space-y-3 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] p-2.5">
            <span className="font-medium">PNG Scale</span>
            <div className="flex gap-1">
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScale(s)}
                  className={`rounded-md px-2.5 py-1 font-medium tabular-nums ${
                    scale === s
                      ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                      : "hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={transparentBg}
            onClick={() => setTransparentBg((v) => !v)}
            className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
          >
            <span className="font-medium">Transparent background</span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                transparentBg ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  transparentBg ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={darkExport}
            onClick={() => setDarkExport((v) => !v)}
            className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
          >
            <span className="font-medium">Dark mode palette</span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                darkExport ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  darkExport ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </span>
          </button>

          {selectedIds.length > 0 && (
            <button
              type="button"
              role="switch"
              aria-checked={onlySelection}
              onClick={() => setOnlySelection((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
            >
              <span className="font-medium">Export selection only ({selectedIds.length})</span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  onlySelection ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                    onlySelection ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <Button className="w-full" onClick={handleDownloadPng} data-testid="export-png-btn">
            <ImageIcon className="h-4 w-4" />
            Download PNG ({scale}x)
          </Button>
          <div className="grid grid-cols-3 gap-2">
            <Button size="sm" variant="outline" onClick={handleDownloadSvg} data-testid="export-svg-btn">
              <Download className="h-3.5 w-3.5" />
              SVG
            </Button>
            <Button size="sm" variant="outline" onClick={handleCopyPng}>
              <Copy className="h-3.5 w-3.5" />
              Copy PNG
            </Button>
            <Button size="sm" variant="outline" onClick={handleDownloadJson} data-testid="export-json-btn">
              <FileJson className="h-3.5 w-3.5" />
              JSON
            </Button>
          </div>
        </div>

        <div className="mt-3 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            data-testid="import-json-btn"
            className="t-interactive flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import .{BRAND.slug}.json File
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
