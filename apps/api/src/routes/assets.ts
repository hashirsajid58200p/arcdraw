import { Hono } from "hono";
import { z } from "zod";
import { createDb } from "../db/index.js";
import { LocalAssetMetadataAdapter } from "../adapters/localStorage.js";
import { requireAuthMiddleware } from "../middleware/authContext.js";
import type { AppEnv } from "../types.js";

export const assetsRoute = new Hono<AppEnv>();

assetsRoute.use("*", requireAuthMiddleware);

const SaveAssetSchema = z.object({
  id: z.string().min(1),
  boardId: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  inlineDataUrl: z.string().optional(),
});

assetsRoute.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = SaveAssetSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const adapter = new LocalAssetMetadataAdapter(createDb(c.env.DB));
  const saved = await adapter.saveMetadata(parsed.data);
  return c.json({ asset: saved }, 201);
});

assetsRoute.get("/:id", async (c) => {
  const adapter = new LocalAssetMetadataAdapter(createDb(c.env.DB));
  const asset = await adapter.getById(c.req.param("id"));
  if (!asset) {
    return c.json({ error: "NOT_FOUND", message: "Asset not found" }, 404);
  }
  return c.json({ asset });
});
