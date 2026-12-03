"use client";

import React, { useCallback, useEffect, useState } from "react";
import { History, RotateCcw, Save } from "lucide-react";
import type { BoardSnapshotDto, CanvasElement } from "@unamed/shared";
import { BRAND } from "@unamed/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StudioSidePanel } from "@/components/ui/sheet";
import { apiClient } from "@/lib/apiClient";
import { localDraftCache } from "@/lib/draftCache";
import { useCanvasStore } from "@/stores/canvasStore";

export function VersionHistoryDrawer({
  open,
  onClose,
  boardId,
  onRestored,
}: {
  open: boolean;
  onClose: () => void;
  boardId: string;
  onRestored?: (elements: CanvasElement[]) => void;
}) {
  const [versions, setVersions] = useState<BoardSnapshotDto[]>([]);
  const [label, setLabel] = useState("");
  const [loading, setLoading] = useState(false);

  const isLocalOrLive =
    boardId === "sandbox" || boardId.startsWith("local-") || boardId.startsWith("live-");

  const loadVersions = useCallback(async () => {
    setLoading(true);
    try {
      if (isLocalOrLive) {
        const localSnaps = await localDraftCache.listSnapshots(boardId);
        setVersions(
          localSnaps.map((s) => ({
            id: s.id,
            boardId: s.boardId,
            version: s.version,
            label: s.label,
            createdBy: "local",
            createdAt: s.createdAt,
          })),
        );
      } else {
        const res = await apiClient.listBoardVersions(boardId);
        setVersions(res.versions);
      }
    } catch {
      setVersions([]);
    } finally {
      setLoading(false);
    }
  }, [boardId, isLocalOrLive]);

  useEffect(() => {
    if (open) void loadVersions();
  }, [open, loadVersions]);

  const handleSaveSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = useCanvasStore.getState();
    const nextLabel = label.trim() || "Checkpoint";
    if (isLocalOrLive) {
      await localDraftCache.saveSnapshot(boardId, nextLabel, st.elements);
    } else {
      await apiClient.createBoardVersion(boardId, {
        label: nextLabel,
        scene: {
          schemaVersion: BRAND.sceneVersion,
          elements: st.elements,
          appState: st.appState,
          files: {},
        },
      });
    }
    setLabel("");
    await loadVersions();
  };

  const handleRestore = async (versionId: string) => {
    if (isLocalOrLive) {
      const localSnaps = await localDraftCache.listSnapshots(boardId);
      const found = localSnaps.find((s) => s.id === versionId);
      if (found) {
        useCanvasStore.getState().setElements(found.elements, true);
        onRestored?.(found.elements);
      }
      return;
    }
    const res = await apiClient.restoreBoardVersion(boardId, versionId);
    useCanvasStore.getState().setElements(res.scene.elements, true);
    onRestored?.(res.scene.elements);
    await loadVersions();
  };

  return (
    <StudioSidePanel
      open={open}
      onClose={onClose}
      side="right"
      testId="version-history-drawer"
      title="Version History"
      subtitle={isLocalOrLive ? "Saved on this device" : "Saved checkpoints"}
      icon={<History className="h-4 w-4 text-[var(--accent)]" />}
    >
      <form onSubmit={handleSaveSnapshot} className="flex items-center gap-2">
        <Input
          controlSize="sm"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Checkpoint name..."
          className="flex-1"
        />
        <Button type="submit" size="sm" aria-label="Save checkpoint">
          <Save className="h-3.5 w-3.5" />
          Save
        </Button>
      </form>

      <div className="mt-4 space-y-2">
        {loading && <p className="text-xs text-[var(--text-muted)]">Loading checkpoints...</p>}
        {!loading && versions.length === 0 && (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-xs text-[var(--text-muted)]">
            No saved checkpoints yet. Save one above anytime.
          </p>
        )}
        {versions.map((v) => (
          <div
            key={v.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2.5 text-xs"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--text-primary)]">
                v{v.version} — {v.label ?? "Autosave"}
              </p>
              <p className="text-[10px] tabular-nums text-[var(--text-muted)]">
                {new Date(v.createdAt).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleRestore(v.id)}
              title="Restore this version"
              aria-label={`Restore version ${v.version}`}
              className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </StudioSidePanel>
  );
}
