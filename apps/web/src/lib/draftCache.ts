import { openDB, type IDBPDatabase } from "idb";
import { BRAND, type CanvasElement } from "@unamed/shared";

const DB_NAME = `${BRAND.storagePrefix}-drafts`;
const STORE_NAME = "boards";

interface BoardDraftRecord {
  boardId: string;
  elements: CanvasElement[];
  updatedAt: number;
}

class LocalDraftCache {
  private dbPromise: Promise<IDBPDatabase> | null = null;

  private getDb() {
    if (!this.dbPromise) {
      this.dbPromise = openDB(DB_NAME, 1, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "boardId" });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async saveDraft(boardId: string, elements: CanvasElement[]) {
    try {
      const db = await this.getDb();
      const record: BoardDraftRecord = {
        boardId,
        elements,
        updatedAt: Date.now(),
      };
      await db.put(STORE_NAME, record);
    } catch {
      // Ignore IndexedDB quota/private-mode errors
    }
  }

  async loadDraft(boardId: string): Promise<CanvasElement[] | null> {
    try {
      const db = await this.getDb();
      const rec = (await db.get(STORE_NAME, boardId)) as BoardDraftRecord | undefined;
      return rec?.elements ?? null;
    } catch {
      return null;
    }
  }
}

export const localDraftCache = new LocalDraftCache();
