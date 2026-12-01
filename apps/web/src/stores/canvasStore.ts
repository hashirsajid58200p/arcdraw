import { create } from "zustand";
import {
  DEFAULT_APP_STATE,
  type AppState,
  type CanvasElement,
  type ScenePageMeta,
} from "@unamed/shared";
import {
  alignElements,
  bumpElementVersion,
  cloneElementsWithNewIds,
  distributeElements,
  groupSelection,
  reorderZIndex,
  SceneHistory,
  tidyLayout,
  toggleLockSelection,
  ungroupSelection,
  updateBoundArrows,
  type AlignmentKind,
  type CopiedStyle,
  type ZOrderDirection,
} from "@/engine";

export type CanvasToolType =
  | "select"
  | "hand"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "freedraw"
  | "text"
  | "sticky"
  | "code-block"
  | "frame"
  | "mindmap"
  | "image"
  | "comment"
  | "eraser"
  | "laser";

interface CanvasStoreState {
  boardId: string | null;
  boardTitle: string;
  readOnly: boolean;
  elements: CanvasElement[];
  pages: ScenePageMeta[];
  activePageId: string;
  selectedIds: string[];
  activeTool: CanvasToolType;
  toolLocked: boolean;
  appState: AppState;
  copiedElements: CanvasElement[];
  copiedStyle: CopiedStyle | null;
  canUndo: boolean;
  canRedo: boolean;
  revision: number;
  setBoardMeta: (meta: { boardId: string | null; boardTitle?: string; readOnly?: boolean }) => void;
  setBoardId: (boardId: string | null) => void;
  setElements: (elements: CanvasElement[], pushHistory?: boolean) => void;
  replaceElementsTransient: (elements: CanvasElement[]) => void;
  pushHistorySnapshot: (prevElements: CanvasElement[]) => void;
  setSelectedIds: (ids: string[]) => void;
  setActiveTool: (tool: CanvasToolType) => void;
  setToolLocked: (locked: boolean) => void;
  updateAppState: (partial: Partial<AppState>) => void;
  undo: () => void;
  redo: () => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteCopied: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  toggleLockSelected: () => void;
  alignSelected: (kind: AlignmentKind) => void;
  distributeSelected: (axis: "horizontal" | "vertical") => void;
  reorderSelectedZIndex: (dir: ZOrderDirection) => void;
  tidySelectionOrPage: () => void;
  toggleStickyVote: (elementId: string, userId: string) => void;
  setPages: (pages: ScenePageMeta[]) => void;
  setActivePageId: (pageId: string) => void;
  addPage: (name?: string) => ScenePageMeta | null;
  renamePage: (pageId: string, name: string) => void;
  deletePage: (pageId: string) => void;
  setCopiedStyle: (style: CopiedStyle | null) => void;
  resetHistory: () => void;
}

const history = new SceneHistory();

export const useCanvasStore = create<CanvasStoreState>((set, get) => ({
  boardId: null,
  boardTitle: "Untitled Board",
  readOnly: false,
  elements: [],
  pages: [{ id: "page-1", name: "Page 1" }],
  activePageId: "page-1",
  selectedIds: [],
  activeTool: "select",
  toolLocked: false,
  appState: DEFAULT_APP_STATE,
  copiedElements: [],
  copiedStyle: null,
  canUndo: false,
  canRedo: false,
  revision: 0,

  setBoardMeta: ({ boardId, boardTitle, readOnly }) =>
    set((s) => ({
      boardId,
      boardTitle: boardTitle ?? s.boardTitle,
      readOnly: readOnly ?? s.readOnly,
    })),

  setBoardId: (boardId) => set({ boardId }),

  setElements: (nextElements, pushHistory = true) => {
    const prev = get().elements;
    if (pushHistory) {
      history.push(prev);
    }
    set((s) => ({
      elements: nextElements,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  replaceElementsTransient: (elements) => set({ elements }),

  pushHistorySnapshot: (prevElements) => {
    history.push(prevElements);
    set((s) => ({
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  setSelectedIds: (selectedIds) => set({ selectedIds }),

  setActiveTool: (activeTool) => set({ activeTool }),

  setToolLocked: (toolLocked) => set({ toolLocked }),

  updateAppState: (partial) =>
    set((s) => ({ appState: { ...s.appState, ...partial }, revision: s.revision + 1 })),

  undo: () => {
    if (get().readOnly) return;
    const prev = history.undo(get().elements);
    if (!prev) return;
    set((s) => ({
      elements: prev,
      selectedIds: [],
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  redo: () => {
    if (get().readOnly) return;
    const next = history.redo(get().elements);
    if (!next) return;
    set((s) => ({
      elements: next,
      selectedIds: [],
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  deleteSelected: () => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length === 0) return;
    const selSet = new Set(selectedIds);
    // Cascade delete bound text inside deleted containers
    const next = elements.map((el) => {
      const shouldDelete =
        selSet.has(el.id) || (el.type === "text" && el.containerId && selSet.has(el.containerId));
      if (!shouldDelete || el.locked) return el;
      return {
        ...el,
        isDeleted: true,
        version: el.version + 1,
        versionNonce: Math.floor(Math.random() * 2_000_000_000),
        updatedAt: Date.now(),
      };
    });
    history.push(elements);
    set((s) => ({
      elements: next,
      selectedIds: [],
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  duplicateSelected: () => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length === 0) return;
    const selSet = new Set(selectedIds);
    const toClone = elements.filter(
      (el) => !el.isDeleted && (selSet.has(el.id) || (el.type === "text" && el.containerId && selSet.has(el.containerId))),
    );
    const cloned = cloneElementsWithNewIds(toClone, 24, 24);
    history.push(elements);
    set((s) => ({
      elements: [...elements, ...cloned],
      selectedIds: cloned.filter((c) => !(c.type === "text" && c.containerId)).map((c) => c.id),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  copySelected: () => {
    const { elements, selectedIds } = get();
    if (selectedIds.length === 0) return;
    const selSet = new Set(selectedIds);
    const selected = elements.filter(
      (el) => !el.isDeleted && (selSet.has(el.id) || (el.type === "text" && el.containerId && selSet.has(el.containerId))),
    );
    set({ copiedElements: structuredClone(selected) });
  },

  pasteCopied: () => {
    const { copiedElements, elements, readOnly } = get();
    if (readOnly || copiedElements.length === 0) return;
    const cloned = cloneElementsWithNewIds(copiedElements, 28, 28);
    history.push(elements);
    set((s) => ({
      elements: [...elements, ...cloned],
      selectedIds: cloned.filter((c) => !(c.type === "text" && c.containerId)).map((c) => c.id),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  groupSelected: () => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length < 2) return;
    history.push(elements);
    set((s) => ({
      elements: groupSelection(elements, selectedIds),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  ungroupSelected: () => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length === 0) return;
    history.push(elements);
    set((s) => ({
      elements: ungroupSelection(elements, selectedIds),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  toggleLockSelected: () => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length === 0) return;
    history.push(elements);
    set((s) => ({
      elements: toggleLockSelection(elements, selectedIds),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  alignSelected: (kind) => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length < 2) return;
    history.push(elements);
    const aligned = updateBoundArrows(alignElements(elements, selectedIds, kind), new Set(selectedIds));
    set((s) => ({
      elements: aligned,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  distributeSelected: (axis) => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length < 3) return;
    history.push(elements);
    const distributed = updateBoundArrows(
      distributeElements(elements, selectedIds, axis),
      new Set(selectedIds),
    );
    set((s) => ({
      elements: distributed,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  reorderSelectedZIndex: (dir) => {
    const { elements, selectedIds, readOnly } = get();
    if (readOnly || selectedIds.length === 0) return;
    history.push(elements);
    set((s) => ({
      elements: reorderZIndex(elements, selectedIds, dir),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  tidySelectionOrPage: () => {
    const { elements, selectedIds, activePageId, readOnly } = get();
    if (readOnly) return;
    const next = tidyLayout(elements, selectedIds, activePageId);
    if (next === elements) return;
    history.push(elements);
    set((s) => ({
      elements: next,
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  toggleStickyVote: (elementId, userId) => {
    const { elements, readOnly } = get();
    if (readOnly) return;
    const target = elements.find((e) => e.id === elementId && e.type === "sticky");
    if (!target || target.type !== "sticky") return;
    const prevVotes = target.votes ?? [];
    const exists = prevVotes.includes(userId);
    const nextVotes = exists ? prevVotes.filter((v) => v !== userId) : [...prevVotes, userId];
    history.push(elements);
    set((s) => ({
      elements: elements.map((el) =>
        el.id === elementId && el.type === "sticky"
          ? bumpElementVersion({ ...el, votes: nextVotes })
          : el,
      ),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  setPages: (pages) =>
    set((s) => {
      const safe = pages.length > 0 ? pages : [{ id: "page-1", name: "Page 1" }];
      const activeExists = safe.some((p) => p.id === s.activePageId);
      return {
        pages: safe,
        activePageId: activeExists ? s.activePageId : safe[0]!.id,
      };
    }),

  setActivePageId: (activePageId) => set({ activePageId, selectedIds: [] }),

  addPage: (name) => {
    const { pages, readOnly } = get();
    if (readOnly) return null;
    const nextPage: ScenePageMeta = {
      id: `page-${crypto.randomUUID().slice(0, 6)}`,
      name: name?.trim() || `Page ${pages.length + 1}`,
    };
    set({
      pages: [...pages, nextPage],
      activePageId: nextPage.id,
      selectedIds: [],
    });
    return nextPage;
  },

  renamePage: (pageId, name) => {
    const trimmed = name.trim();
    if (!trimmed || get().readOnly) return;
    set((s) => ({
      pages: s.pages.map((p) => (p.id === pageId ? { ...p, name: trimmed } : p)),
    }));
  },

  deletePage: (pageId) => {
    const { pages, elements, activePageId, readOnly } = get();
    if (readOnly || pages.length <= 1) return;
    const remaining = pages.filter((p) => p.id !== pageId);
    const nextActive = activePageId === pageId ? remaining[0]!.id : activePageId;
    history.push(elements);
    set((s) => ({
      pages: remaining,
      activePageId: nextActive,
      selectedIds: [],
      elements: elements.map((el) =>
        (el.pageId ?? "page-1") === pageId
          ? bumpElementVersion({ ...el, isDeleted: true })
          : el,
      ),
      canUndo: history.canUndo(),
      canRedo: history.canRedo(),
      revision: s.revision + 1,
    }));
  },

  setCopiedStyle: (copiedStyle) => set({ copiedStyle }),

  resetHistory: () => {
    history.clear();
    set({ canUndo: false, canRedo: false });
  },
}));
