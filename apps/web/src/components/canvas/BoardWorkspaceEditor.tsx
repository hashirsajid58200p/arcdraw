"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { harmonizeAvatarColor, type BoardAccessLevel, type CanvasElement } from "@unamed/shared";
import { TOUR_STORAGE_KEY, WorkspaceTourGuide } from "@/components/brand";
import { InteractiveCanvas } from "./InteractiveCanvas";
import { CanvasTopLeftBar } from "./CanvasTopLeftBar";
import { CanvasDynamicIsland } from "./CanvasDynamicIsland";
import { CanvasToolbar } from "./CanvasToolbar";
import { StyleInspector } from "./StyleInspector";
import { CanvasZoomBar } from "./CanvasZoomBar";
import { CanvasMinimap } from "./CanvasMinimap";
import { CanvasContextMenu } from "./CanvasContextMenu";
import { CommentLayer } from "./CommentLayer";
import { PageTabsBar } from "./PageTabsBar";
import { CommandPalette } from "./CommandPalette";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { VersionHistoryDrawer } from "./VersionHistoryDrawer";
import { ShareDialog } from "./ShareDialog";
import { MermaidDialog } from "./MermaidDialog";
import { ExportDialog } from "./ExportDialog";
import { AiStudioDrawer } from "./AiStudioDrawer";
import { LibraryDrawer } from "./LibraryDrawer";
import { PresentationBar } from "./PresentationBar";
import { LiveStudioCapsule } from "./LiveStudioCapsule";
import { CollabDrawer } from "./CollabDrawer";
import { Button } from "@/components/ui/button";
import { exportSceneToPngBlob, getCommonBounds, zoomToFitBounds } from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useCollabStore } from "@/stores/collabStore";
import { useViewportStore } from "@/stores/viewportStore";
import { useUiStore } from "@/stores/uiStore";
import { apiClient } from "@/lib/apiClient";
import { CollabClient, type SyncStatus } from "@/lib/collabClient";
import { VoiceHuddleClient } from "@/lib/voiceHuddleClient";
import { localDraftCache } from "@/lib/draftCache";
import { getLocalProfile } from "@/lib/localProfile";
import { BOARD_TEMPLATES } from "@/lib/templatesCatalog";

function generateUniqueRoomId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]!);
  return `live-${chars.slice(0, 4).join("")}-${chars.slice(4, 8).join("")}-${chars.slice(8, 12).join("")}`;
}

export function BoardWorkspaceEditor({
  boardId,
  shareToken = null,
  initialMode = null,
  templateId = null,
}: {
  boardId: string;
  shareToken?: string | null;
  initialMode?: "view" | "edit" | null;
  templateId?: string | null;
}) {
  const readOnly = useCanvasStore((s) => s.readOnly);
  const collaborators = useCollabStore((s) => s.collaborators);
  const localClientId = useCollabStore((s) => s.clientId);
  const localRole = useCollabStore((s) => s.localRole);
  const roomPolicy = useCollabStore((s) => s.roomPolicy);
  const followingClientId = useCollabStore((s) => s.followingClientId);
  const spotlightHostName = useCollabStore((s) => s.spotlightHostName);
  const timer = useCollabStore((s) => s.timer);
  const voiceState = useCollabStore((s) => s.voiceState);
  const unreadChatCount = useCollabStore((s) => s.unreadChatCount);
  const kickedReason = useCollabStore((s) => s.kickedReason);

  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const commandPaletteOpen = useUiStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);

  const [resolvedBoardId, setResolvedBoardId] = useState(boardId);
  const [accessLevel, setAccessLevel] = useState<BoardAccessLevel>("private");
  const [boardShareToken, setBoardShareToken] = useState<string | null>(shareToken);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    boardId === "sandbox" || boardId.startsWith("local-") ? "local" : "connecting",
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [mermaidOpen, setMermaidOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [collabTab, setCollabTab] = useState<"chat" | "people">("chat");
  const [presenting, setPresenting] = useState(false);
  const [spotlightActive, setSpotlightActive] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [draftCommentPin, setDraftCommentPin] = useState<{ x: number; y: number } | null>(null);
  const [contextMenuPos, setContextMenuPos] = useState<{
    x: number;
    y: number;
    sceneX: number;
    sceneY: number;
  } | null>(null);

  const collabRef = useRef<CollabClient | null>(null);
  const voiceRef = useRef<VoiceHuddleClient | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 2800);
  }, []);

  useEffect(() => {
    useCollabStore.getState().setChatDrawerOpen(collabOpen);
  }, [collabOpen]);

  useEffect(() => {
    try {
      if (
        !window.localStorage.getItem(TOUR_STORAGE_KEY) &&
        !shareToken &&
        !boardId.startsWith("live-") &&
        !templateId
      ) {
        setTourOpen(true);
      }
    } catch {
      // Ignore storage failures
    }
  }, [shareToken, boardId, templateId]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const st = useCanvasStore.getState();
      st.resetHistory();

      if (shareToken) {
        try {
          const res = await apiClient.resolveShare(shareToken);
          if (cancelled) return;
          setResolvedBoardId(res.board.id);
          setAccessLevel(res.board.accessLevel);
          setBoardShareToken(shareToken);
          st.setBoardMeta({
            boardId: res.board.id,
            boardTitle: res.board.title,
            readOnly: res.permission === "view",
          });
          if (res.board.scene.pages && res.board.scene.pages.length > 0) {
            st.setPages(res.board.scene.pages);
          }
          st.replaceElementsTransient(res.board.scene.elements ?? []);
          return;
        } catch (err) {
          showNotice(err instanceof Error ? err.message : "Share link invalid");
          return;
        }
      }

      setResolvedBoardId(boardId);

      // Zero-signup template preview/launch directly into studio canvas
      if (templateId) {
        const tpl = BOARD_TEMPLATES.find((t) => t.id === templateId);
        if (tpl && !cancelled) {
          const elements = tpl.buildElements();
          const defaultPages = [{ id: "page-1", name: "Page 1" }];
          st.setPages(defaultPages);
          st.setActivePageId("page-1");
          st.setBoardMeta({
            boardId,
            boardTitle: tpl.title,
            readOnly: initialMode === "view",
          });
          st.replaceElementsTransient(elements);
          if (initialMode !== "view") {
            void localDraftCache.saveFullDraft(boardId, {
              elements,
              pages: defaultPages,
              activePageId: "page-1",
              title: tpl.title,
            });
          }
          const b = getCommonBounds(elements);
          if (b && typeof window !== "undefined") {
            useViewportStore
              .getState()
              .setViewport(zoomToFitBounds(b, window.innerWidth, window.innerHeight, 96));
          }
          return;
        }
      }

      if (boardId.startsWith("live-")) {
        const draft = await localDraftCache.loadFullDraft(boardId);
        if (draft && !cancelled) {
          if (draft.pages && draft.pages.length > 0) st.setPages(draft.pages);
          if (draft.activePageId) st.setActivePageId(draft.activePageId);
          st.replaceElementsTransient(draft.elements);
        }
        st.setBoardMeta({
          boardId,
          boardTitle: draft?.title || "Untitled Board",
          readOnly: initialMode === "view",
        });
        return;
      }

      const draft = await localDraftCache.loadFullDraft(boardId);
      if (draft && !cancelled) {
        if (draft.pages && draft.pages.length > 0) st.setPages(draft.pages);
        if (draft.activePageId) st.setActivePageId(draft.activePageId);
        st.replaceElementsTransient(draft.elements);
      }

      if (boardId === "sandbox" || boardId.startsWith("local-")) {
        st.setBoardMeta({
          boardId,
          boardTitle: draft?.title || "Untitled Board",
          readOnly: initialMode === "view",
        });
        return;
      }

      try {
        const res = await apiClient.getBoard(boardId);
        if (cancelled) return;
        setAccessLevel(res.board.accessLevel);
        setBoardShareToken(res.board.shareToken);
        st.setBoardMeta({
          boardId: res.board.id,
          boardTitle: res.board.title,
          readOnly: initialMode === "view",
        });
        if (res.board.scene.pages && res.board.scene.pages.length > 0) {
          st.setPages(res.board.scene.pages);
        }
        if (!draft || draft.elements.length === 0) {
          st.replaceElementsTransient(res.board.scene.elements ?? []);
        }
      } catch {
        st.setBoardMeta({
          boardId,
          boardTitle: draft?.title || "Untitled Board",
          readOnly: initialMode === "view",
        });
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [boardId, shareToken, initialMode, templateId, showNotice]);

  useEffect(() => {
    if (!resolvedBoardId || resolvedBoardId === "pending") return;

    useCollabStore.getState().resetRoomState();

    // Keep local boards strictly on-device until the user chooses Go Live
    if ((resolvedBoardId === "sandbox" || resolvedBoardId.startsWith("local-")) && !shareToken) {
      setSyncStatus("local");
      return;
    }

    const guestSuffix = Math.floor(100 + Math.random() * 899);
    const localProfile = getLocalProfile();
    const user = {
      id: localProfile.id,
      name:
        localProfile.name.trim() ||
        (initialMode === "view"
          ? `Viewer ${guestSuffix}`
          : shareToken || resolvedBoardId.startsWith("live-")
            ? `Guest ${guestSuffix}`
            : "Host"),
      username: localProfile.username,
      avatarUrl: localProfile.avatarUrl,
      avatarColor: harmonizeAvatarColor(localProfile.avatarColor),
    };

    const voice = new VoiceHuddleClient(() => collabRef.current, showNotice);
    voiceRef.current = voice;

    const client = new CollabClient({
      boardId: resolvedBoardId,
      userId: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      color: harmonizeAvatarColor(user.avatarColor),
      shareToken,
      mode: initialMode,
      onStatusChange: setSyncStatus,
      onErrorNotice: showNotice,
      onInfoNotice: showNotice,
      onPresenceChange: (list) => voice.syncPeers(list),
      onVoiceSignal: (fromId, sigType, payload) => {
        void voice.handleSignal(fromId, sigType, payload);
      },
      onHostForceMute: () => voice.applyHostForceMute(),
      onKicked: (reason) => {
        voice.leave(false);
        showNotice(reason);
      },
    });
    collabRef.current = client;
    client.connect();

    return () => {
      voice.leave(false);
      voiceRef.current = null;
      client.disconnect();
      collabRef.current = null;
    };
  }, [resolvedBoardId, shareToken, initialMode, showNotice]);

  const scrollX = useViewportStore((s) => s.scrollX);
  const scrollY = useViewportStore((s) => s.scrollY);
  const zoom = useViewportStore((s) => s.zoom);
  useEffect(() => {
    collabRef.current?.sendViewport(scrollX, scrollY, zoom);
    if (spotlightActive) {
      collabRef.current?.sendSpotlight(true, scrollX, scrollY, zoom);
    }
  }, [scrollX, scrollY, zoom, spotlightActive]);

  const persistThumbnailAndScene = useCallback(
    (nextElements: CanvasElement[]) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (
        useCanvasStore.getState().readOnly ||
        !resolvedBoardId ||
        resolvedBoardId === "pending" ||
        resolvedBoardId === "sandbox" ||
        resolvedBoardId.startsWith("local-") ||
        resolvedBoardId.startsWith("live-")
      ) {
        return;
      }
      saveTimerRef.current = setTimeout(async () => {
        try {
          const st = useCanvasStore.getState();
          let thumbnailDataUrl: string | undefined;
          if (nextElements.some((e) => !e.isDeleted)) {
            const blob = await exportSceneToPngBlob({
              elements: nextElements,
              scale: 1,
              theme: "light",
              padding: 16,
            });
            if (blob.size < 90_000) {
              thumbnailDataUrl = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result ?? ""));
                reader.readAsDataURL(blob);
              });
            }
          }
          await apiClient.saveBoardScene(resolvedBoardId, {
            scene: {
              schemaVersion: 1,
              elements: nextElements,
              pages: st.pages,
              activePageId: st.activePageId,
              appState: st.appState,
              files: {},
            },
            thumbnailDataUrl,
          });
        } catch {
          // Offline or guest session — IndexedDB draft already saved
        }
      }, 1500);
    },
    [resolvedBoardId],
  );

  const handleSceneCommitted = useCallback(
    (nextElements: CanvasElement[]) => {
      const st = useCanvasStore.getState();
      if (resolvedBoardId && resolvedBoardId !== "pending" && !st.readOnly) {
        void localDraftCache.saveFullDraft(resolvedBoardId, {
          elements: nextElements,
          pages: st.pages,
          activePageId: st.activePageId,
          title: st.boardTitle,
        });
      }
      collabRef.current?.sendDelta(nextElements);
      persistThumbnailAndScene(nextElements);
    },
    [persistThumbnailAndScene, resolvedBoardId],
  );

  const handleStartLiveRoom = useCallback(() => {
    const roomId = generateUniqueRoomId();
    const st = useCanvasStore.getState();
    const liveTitle = st.boardTitle || "Untitled Board";
    void localDraftCache.saveFullDraft(roomId, {
      elements: st.elements,
      pages: st.pages,
      activePageId: st.activePageId,
      title: liveTitle,
    });
    st.setBoardMeta({
      boardId: roomId,
      boardTitle: liveTitle,
      readOnly: false,
    });
    setResolvedBoardId(roomId);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `/board?id=${encodeURIComponent(roomId)}`);
    }
    showNotice("You’re live — copy a link to invite people.");
    return roomId;
  }, [showNotice]);

  const handleJumpToElement = useCallback(
    (elementId: string) => {
      const st = useCanvasStore.getState();
      const target = st.elements.find((e) => !e.isDeleted && e.id === elementId);
      if (!target) {
        showNotice("Referenced shape was removed or is on another page");
        return;
      }
      if (target.pageId && target.pageId !== st.activePageId) {
        st.setActivePageId(target.pageId);
      }
      st.setSelectedIds([target.id]);
      const bounds = getCommonBounds([target]);
      if (bounds && typeof window !== "undefined") {
        useViewportStore
          .getState()
          .setViewport(zoomToFitBounds(bounds, window.innerWidth, window.innerHeight, 180));
      }
    },
    [showNotice],
  );

  const openRightPanel = (panel: "ai" | "library" | "versions" | "collab", tab?: "chat" | "people") => {
    setAiOpen(panel === "ai" ? !aiOpen : false);
    setLibraryOpen(panel === "library" ? !libraryOpen : false);
    setVersionsOpen(panel === "versions" ? !versionsOpen : false);
    if (panel === "collab") {
      if (tab) setCollabTab(tab);
      setCollabOpen((prev) => (tab && tab !== collabTab ? true : !prev));
    } else {
      setCollabOpen(false);
    }
  };

  const followingUser = collaborators.find((c) => c.clientId === followingClientId);
  const voicePeers = collaborators.filter((c) => c.inVoice);
  const activeSpeaker = voicePeers.find((c) => c.isSpeaking);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-canvas)]">
      <InteractiveCanvas
        currentUserId={getLocalProfile().id}
        hideSelectionBar={presenting}
        onCursorMove={(x, y, down, chat) =>
          collabRef.current?.sendCursor(x, y, down, useCanvasStore.getState().selectedIds, chat)
        }
        onLaserTrail={(points) => collabRef.current?.sendLaser(points)}
        onDropCommentPin={(x, y) => setDraftCommentPin({ x, y })}
        onOpenTour={() => setTourOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onContextMenu={(pos) => setContextMenuPos(pos)}
        onSceneCommitted={handleSceneCommitted}
      />

      <CommentLayer
        boardId={resolvedBoardId}
        draftPin={draftCommentPin}
        onClearDraft={() => setDraftCommentPin(null)}
        onCommentEvent={(action, id) => collabRef.current?.sendCommentEvent(action, id)}
      />

      {!presenting && (
        <>
          {/* Wide-open top HUD sky: Top-Left Nav/Title + Top-Right Live Collaboration Capsule (zero center toolbar collision!) */}
          <div className="pointer-events-none absolute inset-x-4 top-3.5 z-20 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto">
              <CanvasTopLeftBar
                boardId={resolvedBoardId}
                onOpenExport={() => setExportOpen(true)}
                onOpenDiagrams={() => setMermaidOpen(true)}
                onSceneCommitted={handleSceneCommitted}
                onOpenVersions={() => openRightPanel("versions")}
                onOpenShortcuts={() => setShortcutsOpen(true)}
                onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              />
            </div>

            {/* Signature Arcdraw Live Collaboration Capsule (Avatars + Voice Huddle + Room Chat + Lock + Share) */}
            <div>
              <LiveStudioCapsule
                isLocalOnly={
                  (resolvedBoardId === "sandbox" || resolvedBoardId.startsWith("local-")) &&
                  !shareToken
                }
                collaborators={collaborators}
                localClientId={localClientId}
                localRole={localRole}
                roomPolicy={roomPolicy}
                followingClientId={followingClientId}
                voiceState={voiceState}
                unreadChatCount={unreadChatCount}
                chatOpen={collabOpen}
                spotlightActive={spotlightActive}
                libraryOpen={libraryOpen}
                tourOpen={tourOpen}
                theme={theme}
                readOnly={readOnly}
                shareToken={shareToken}
                onFollowClient={(cid) => collabRef.current?.followUser(cid)}
                onJoinVoice={() => void voiceRef.current?.join()}
                onLeaveVoice={() => voiceRef.current?.leave(true)}
                onToggleMute={() => voiceRef.current?.setMuted(!voiceState.muted)}
                onUnlockAudio={() => voiceRef.current?.unlockAutoplay()}
                onToggleChatDrawer={(tab) => openRightPanel("collab", tab ?? "chat")}
                onToggleLock={() =>
                  collabRef.current?.updateRoomPolicy({ locked: !roomPolicy.locked })
                }
                onToggleLibrary={() => openRightPanel("library")}
                onStartPresenting={() => setPresenting(true)}
                onToggleSpotlight={() => {
                  const next = !spotlightActive;
                  setSpotlightActive(next);
                  const vp = useViewportStore.getState();
                  collabRef.current?.sendSpotlight(next, vp.scrollX, vp.scrollY, vp.zoom);
                  showNotice(next ? "Spotlight active for peers" : "Spotlight ended");
                }}
                onToggleTour={() => setTourOpen((v) => !v)}
                onToggleTheme={() => setTheme(theme === "light" ? "dark" : "light")}
                onOpenShare={() => setShareOpen(true)}
              />
            </div>
          </div>

          {/* Original Arcdraw Left Vertical Drafting Rail */}
          {!readOnly && (
            <div
              data-testid="left-drafting-rail-slot"
              className="pointer-events-none absolute left-4 top-1/2 z-20 -translate-y-1/2"
            >
              <CanvasToolbar
                onOpenDiagrams={() => setMermaidOpen(true)}
                onInsertImageClick={() =>
                  window.dispatchEvent(new CustomEvent("arcdraw:insert-image"))
                }
                onToggleAi={() => openRightPanel("ai")}
              />
            </div>
          )}

          {/* Sleek centered status & timer pill cleanly nestled in the open top center */}
          <div
            data-testid="top-center-island-slot"
            className="pointer-events-auto absolute left-1/2 top-16 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 xl:top-3.5"
          >
            <CanvasDynamicIsland
              syncStatus={syncStatus}
              collaboratorCount={collaborators.length}
              followingName={followingUser?.name ?? null}
              spotlightHostName={spotlightHostName}
              timer={timer}
              notice={notice}
              readOnly={readOnly}
              voiceJoined={voiceState.inVoice}
              voiceMuted={voiceState.muted}
              voiceCount={voicePeers.length}
              activeSpeakerName={activeSpeaker?.name ?? null}
              roomLocked={roomPolicy.locked}
              onStopFollowing={() => collabRef.current?.followUser(null)}
              onTimerChange={(nextTimer) => collabRef.current?.sendTimerSync(nextTimer)}
            />

            {readOnly && (
              <div
                data-testid="canvas-locked-banner"
                className="flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-[var(--bg-surface)]/95 px-3 py-1 text-[11px] font-medium text-amber-700 shadow-xs backdrop-blur-md dark:text-amber-300"
              >
                <Lock className="h-3 w-3 shrink-0" />
                <span>
                  {roomPolicy.locked
                    ? `Locked by ${roomPolicy.lockedByName ?? "Host"} — Watch only`
                    : "Watch only — editing disabled"}
                </span>
              </div>
            )}
          </div>

          <StyleInspector
            onSceneCommitted={handleSceneCommitted}
          />

          {/* Clean unified bottom bar: merged Pages + Zoom left dock, Minimap + Shortcuts right dock */}
          <div className="pointer-events-none absolute inset-x-4 bottom-3.5 z-20 flex items-end justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <PageTabsBar
                onPagesChanged={(nextPages) => {
                  const st = useCanvasStore.getState();
                  if (resolvedBoardId && resolvedBoardId !== "pending" && !st.readOnly) {
                    void localDraftCache.saveFullDraft(resolvedBoardId, {
                      elements: st.elements,
                      pages: nextPages,
                      activePageId: st.activePageId,
                      title: st.boardTitle,
                    });
                  }
                  collabRef.current?.sendPagesUpdate(nextPages);
                  persistThumbnailAndScene(st.elements);
                }}
              />
              <CanvasZoomBar />
            </div>

            <div className="pointer-events-auto">
              <CanvasMinimap
                syncStatus={syncStatus}
                readOnly={readOnly}
                onOpenShortcuts={() => setShortcutsOpen(true)}
              />
            </div>
          </div>
        </>
      )}

      {kickedReason && (
        <div
          data-testid="kicked-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6 backdrop-blur-xs"
        >
          <div className="max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Disconnected from Live Room
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              {kickedReason}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Link href="/board?id=sandbox">
                <Button size="sm">Open Sandbox</Button>
              </Link>
              <Link href="/dashboard">
                <Button size="sm" variant="outline">
                  Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      )}

      <WorkspaceTourGuide open={tourOpen} onClose={() => setTourOpen(false)} />

      <CanvasContextMenu
        position={contextMenuPos}
        onClose={() => setContextMenuPos(null)}
        onNotice={showNotice}
        onOpenAi={() => openRightPanel("ai")}
        onSceneCommitted={handleSceneCommitted}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onOpenExport={() => setExportOpen(true)}
        onOpenDiagrams={() => setMermaidOpen(true)}
        onOpenVersions={() => openRightPanel("versions")}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenAi={() => openRightPanel("ai")}
      />

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      <VersionHistoryDrawer
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        boardId={resolvedBoardId}
        onRestored={(els) => {
          handleSceneCommitted(els);
          showNotice("Restored version");
        }}
      />

      <MermaidDialog
        open={mermaidOpen}
        onOpenChange={setMermaidOpen}
        onInserted={(msg) => {
          showNotice(msg);
          handleSceneCommitted(useCanvasStore.getState().elements);
        }}
      />

      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} onNotice={showNotice} />

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        boardId={resolvedBoardId}
        initialAccessLevel={accessLevel}
        initialShareToken={boardShareToken}
        onStartLiveRoom={handleStartLiveRoom}
        onUpdated={(lvl, tok) => {
          setAccessLevel(lvl);
          setBoardShareToken(tok);
          showNotice(lvl === "private" ? "Link access disabled" : "Share link updated live");
        }}
      />

      <CollabDrawer
        open={collabOpen}
        initialTab={collabTab}
        onClose={() => setCollabOpen(false)}
        onSendChat={(text, ref) => collabRef.current?.sendChat(text, ref)}
        onReactChat={(msgId, emoji) => collabRef.current?.reactChat(msgId, emoji)}
        onTyping={(isTyping) => collabRef.current?.sendTyping(isTyping)}
        onUpdatePolicy={(patch) => collabRef.current?.updateRoomPolicy(patch)}
        onUpdateMemberRole={(targetId, opts) => collabRef.current?.updateMemberRole(targetId, opts)}
        onFollowClient={(cid) => collabRef.current?.followUser(cid)}
        onJumpToElement={handleJumpToElement}
      />

      <AiStudioDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onStatus={showNotice}
        onSceneCommitted={handleSceneCommitted}
      />
      <LibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onNotice={showNotice}
        onSceneCommitted={handleSceneCommitted}
      />
      <PresentationBar active={presenting} onExit={() => setPresenting(false)} />
    </main>
  );
}
