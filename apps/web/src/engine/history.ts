import type { CanvasElement } from "@unamed/shared";

const MAX_HISTORY_ENTRIES = 100;

export interface HistorySnapshot {
  elements: CanvasElement[];
  timestamp: number;
}

export class SceneHistory {
  private undoStack: HistorySnapshot[] = [];
  private redoStack: HistorySnapshot[] = [];

  push(elements: CanvasElement[]) {
    this.undoStack.push({ elements: structuredClone(elements), timestamp: Date.now() });
    if (this.undoStack.length > MAX_HISTORY_ENTRIES) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  canRedo() {
    return this.redoStack.length > 0;
  }

  undo(current: CanvasElement[]): CanvasElement[] | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push({ elements: structuredClone(current), timestamp: Date.now() });
    return prev.elements;
  }

  redo(current: CanvasElement[]): CanvasElement[] | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push({ elements: structuredClone(current), timestamp: Date.now() });
    return next.elements;
  }

  clear() {
    this.undoStack = [];
    this.redoStack = [];
  }
}
