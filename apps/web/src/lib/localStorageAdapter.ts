import { openDB, type IDBPDatabase } from "idb";
import { BRAND, type StorageAdapter, type StoredAsset } from "@unamed/shared";

const DB_NAME = `${BRAND.storagePrefix}-assets`;
const STORE_NAME = "blobs";

interface AssetRecord {
  fileId: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: number;
}

/**
 * Browser IndexedDB implementation of StorageAdapter for zero-cost local asset storage.
 * Can be swapped to R2 / Cloudinary later without touching canvas or UI consumers.
 */
export class LocalStorageAdapter implements StorageAdapter {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  private objectUrlCache = new Map<string, string>();

  private getDb() {
    if (!this.dbPromise) {
      this.dbPromise = openDB(DB_NAME, 1, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "fileId" });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async upload(file: Blob, fileId = `asset-${crypto.randomUUID()}`): Promise<StoredAsset> {
    const db = await this.getDb();
    const record: AssetRecord = {
      fileId,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      blob: file,
      createdAt: Date.now(),
    };
    await db.put(STORE_NAME, record);
    const url = URL.createObjectURL(file);
    this.objectUrlCache.set(fileId, url);
    return {
      fileId,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      url,
    };
  }

  async getUrl(fileId: string): Promise<string | null> {
    const cached = this.objectUrlCache.get(fileId);
    if (cached) return cached;

    const db = await this.getDb();
    const record = (await db.get(STORE_NAME, fileId)) as AssetRecord | undefined;
    if (!record) return null;

    const url = URL.createObjectURL(record.blob);
    this.objectUrlCache.set(fileId, url);
    return url;
  }

  async delete(fileId: string): Promise<void> {
    const cached = this.objectUrlCache.get(fileId);
    if (cached) {
      URL.revokeObjectURL(cached);
      this.objectUrlCache.delete(fileId);
    }
    const db = await this.getDb();
    await db.delete(STORE_NAME, fileId);
  }
}

export const localStorageAdapter = new LocalStorageAdapter();
