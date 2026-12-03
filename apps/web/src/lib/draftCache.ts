import { openDB, type IDBPDatabase } from "idb";
import { BRAND, type CanvasElement, type ScenePageMeta } from "@unamed/shared";

const DB_NAME = `${BRAND.storagePrefix}-drafts`;
const STORE_NAME = "boards";
const SNAPSHOTS_STORE = "snapshots";

export interface BoardDraftRecord {
  boardId: string;
  elements: CanvasElement[];
  title?: string;
  pages?: ScenePageMeta[];
  activePageId?: string;
  updatedAt: number;
}

export interface LocalBoardSnapshot {
  id: string;
  boardId: string;
  version: number;
  label: string;
  elements: CanvasElement[];
  createdAt: string;
}

class LocalDraftCache {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  private persistRequested = false;

  private getDb() {
    if (!this.dbPromise) {
      this.dbPromise = openDB(DB_NAME, 2, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "boardId" });
          }
          if (!db.objectStoreNames.contains(SNAPSHOTS_STORE)) {
            const store = db.createObjectStore(SNAPSHOTS_STORE, { keyPath: "id" });
            store.createIndex("by_board", "boardId");
          }
        },
      });
    }
    return this.dbPromise;
  }

  private ensurePersistentStorage() {
    if (this.persistRequested || typeof navigator === "undefined") return;
    this.persistRequested = true;
    void navigator.storage?.persist?.().catch(() => {});
  }

  async saveFullDraft(
    boardId: string,
    payload: {
      elements?: CanvasElement[];
      title?: string;
      pages?: ScenePageMeta[];
      activePageId?: string;
    },
  ) {
    try {
      this.ensurePersistentStorage();
      const db = await this.getDb();
      const existing = (await db.get(STORE_NAME, boardId)) as BoardDraftRecord | undefined;
      const record: BoardDraftRecord = {
        boardId,
        elements: payload.elements ?? existing?.elements ?? [],
        title: payload.title ?? existing?.title,
        pages: payload.pages ?? existing?.pages,
        activePageId: payload.activePageId ?? existing?.activePageId,
        updatedAt: Date.now(),
      };
      await db.put(STORE_NAME, record);
    } catch {
      // Ignore IndexedDB quota/private-mode errors
    }
  }

  async loadFullDraft(boardId: string): Promise<BoardDraftRecord | null> {
    try {
      const db = await this.getDb();
      const rec = (await db.get(STORE_NAME, boardId)) as BoardDraftRecord | undefined;
      return rec ?? null;
    } catch {
      return null;
    }
  }

  async saveDraft(boardId: string, elements: CanvasElement[]) {
    await this.saveFullDraft(boardId, { elements });
  }

  async loadDraft(boardId: string): Promise<CanvasElement[] | null> {
    const rec = await this.loadFullDraft(boardId);
    return rec?.elements ?? null;
  }

  async listAllDrafts(): Promise<BoardDraftRecord[]> {
    try {
      const db = await this.getDb();
      const all = (await db.getAll(STORE_NAME)) as BoardDraftRecord[];
      return all.sort((a, b) => b.updatedAt - a.updatedAt);
    } catch {
      return [];
    }
  }

  async deleteDraft(boardId: string): Promise<void> {
    try {
      const db = await this.getDb();
      await db.delete(STORE_NAME, boardId);
    } catch {
      // Ignore IndexedDB errors
    }
  }

  async listSnapshots(boardId: string): Promise<LocalBoardSnapshot[]> {
    try {
      const db = await this.getDb();
      const all = (await db.getAllFromIndex(SNAPSHOTS_STORE, "by_board", boardId)) as LocalBoardSnapshot[];
      return all.sort((a, b) => b.version - a.version);
    } catch {
      return [];
    }
  }

  async saveSnapshot(boardId: string, label: string, elements: CanvasElement[]): Promise<LocalBoardSnapshot | null> {
    try {
      this.ensurePersistentStorage();
      const db = await this.getDb();
      const existing = await this.listSnapshots(boardId);
      const nextVersion = (existing[0]?.version ?? 0) + 1;
      const snap: LocalBoardSnapshot = {
        id: `snap-${crypto.randomUUID().slice(0, 8)}`,
        boardId,
        version: nextVersion,
        label: label.trim() || "Checkpoint",
        elements,
        createdAt: new Date().toISOString(),
      };
      await db.put(SNAPSHOTS_STORE, snap);
      return snap;
    } catch {
      return null;
    }
  }
}

export const localDraftCache = new LocalDraftCache();
