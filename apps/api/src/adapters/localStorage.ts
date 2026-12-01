import { eq } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { boardAssets } from "../db/schema.js";

const MAX_INLINE_ASSET_BYTES = 256 * 1024; // 256 KiB cap for optional D1 cross-tab thumbnail sync

/**
 * Server-side metadata & small inline-thumbnail store complementing the
 * browser IndexedDB StorageAdapter. Easily swappable to Cloudflare R2 later.
 */
export class LocalAssetMetadataAdapter {
  constructor(private readonly db: Database) {}

  async saveMetadata(input: {
    id: string;
    boardId: string;
    mimeType: string;
    sizeBytes: number;
    inlineDataUrl?: string;
  }) {
    if (input.inlineDataUrl && input.sizeBytes > MAX_INLINE_ASSET_BYTES) {
      throw new Error(`Inline asset exceeds ${MAX_INLINE_ASSET_BYTES} bytes cap`);
    }

    const createdAt = new Date().toISOString();
    await this.db
      .insert(boardAssets)
      .values({
        id: input.id,
        boardId: input.boardId,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        inlineDataUrl: input.inlineDataUrl ?? null,
        createdAt,
      })
      .onConflictDoNothing();

    return { id: input.id, mimeType: input.mimeType, sizeBytes: input.sizeBytes, createdAt };
  }

  async getById(id: string) {
    return this.db.select().from(boardAssets).where(eq(boardAssets.id, id)).get();
  }
}
