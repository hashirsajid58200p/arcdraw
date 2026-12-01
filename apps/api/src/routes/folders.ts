import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createDb } from "../db/index";
import { folders } from "../db/schema";
import { resolveUserWorkspaceId } from "../lib/workspaceAccess";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const foldersRoute = new Hono<AppEnv>();

foldersRoute.use("*", requireAuthMiddleware);

const CreateFolderSchema = z.object({
  workspaceId: z.string().min(1).optional(),
  name: z.string().min(1).max(80),
  parentId: z.string().nullable().optional(),
});

const UpdateFolderSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  parentId: z.string().nullable().optional(),
});

foldersRoute.get("/", async (c) => {
  const session = c.get("session")!;
  const requestedWsId = c.req.query("workspaceId");
  const db = createDb(c.env.DB);
  const workspaceId = await resolveUserWorkspaceId(db, session.user.id, session.user.name, requestedWsId);
  if (!workspaceId) {
    return c.json({ error: "FORBIDDEN", message: "Workspace access denied" }, 403);
  }
  const list = await db.select().from(folders).where(eq(folders.workspaceId, workspaceId)).all();
  return c.json({ folders: list });
});

foldersRoute.post("/", async (c) => {
  const session = c.get("session")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateFolderSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const workspaceId = await resolveUserWorkspaceId(
    db,
    session.user.id,
    session.user.name,
    parsed.data.workspaceId,
  );
  if (!workspaceId) {
    return c.json({ error: "FORBIDDEN", message: "Workspace access denied" }, 403);
  }

  const id = `folder-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();

  await db.insert(folders).values({
    id,
    workspaceId,
    name: parsed.data.name,
    parentId: parsed.data.parentId ?? null,
    createdAt,
  });

  return c.json(
    {
      folder: {
        id,
        workspaceId,
        name: parsed.data.name,
        parentId: parsed.data.parentId ?? null,
        createdAt,
      },
    },
    201,
  );
});

foldersRoute.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateFolderSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db.select().from(folders).where(eq(folders.id, id)).get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Folder not found" }, 404);
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextParentId =
    parsed.data.parentId !== undefined ? parsed.data.parentId : existing.parentId;

  await db
    .update(folders)
    .set({ name: nextName, parentId: nextParentId })
    .where(eq(folders.id, id));

  return c.json({
    folder: { ...existing, name: nextName, parentId: nextParentId },
  });
});

foldersRoute.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  await db.delete(folders).where(eq(folders.id, id));
  return c.json({ ok: true });
});
