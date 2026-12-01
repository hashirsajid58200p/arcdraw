import { Hono } from "hono";
import { and, desc, eq, like } from "drizzle-orm";
import { z } from "zod";
import {
  CreateBoardInputSchema,
  DEFAULT_SCENE_DATA,
  SaveBoardSceneInputSchema,
  ShareBoardInputSchema,
  UpdateBoardInputSchema,
} from "@unamed/shared";
import { createDb } from "../db/index";
import { boardSnapshots, boards } from "../db/schema";
import { resolveUserWorkspaceId } from "../lib/workspaceAccess";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const boardsRoute = new Hono<AppEnv>();

boardsRoute.use("*", requireAuthMiddleware);

const CreateVersionBodySchema = z.object({
  label: z.string().min(1).max(80).optional(),
  scene: SaveBoardSceneInputSchema.shape.scene.optional(),
});

async function getLatestSnapshot(db: ReturnType<typeof createDb>, boardId: string) {
  return db
    .select()
    .from(boardSnapshots)
    .where(eq(boardSnapshots.boardId, boardId))
    .orderBy(desc(boardSnapshots.version))
    .limit(1)
    .get();
}

boardsRoute.get("/", async (c) => {
  const session = c.get("session")!;
  const requestedWsId = c.req.query("workspaceId");
  const filter = c.req.query("filter") ?? "all";
  const folderId = c.req.query("folderId");
  const query = c.req.query("q")?.trim();

  const db = createDb(c.env.DB);
  const workspaceId = await resolveUserWorkspaceId(db, session.user.id, session.user.name, requestedWsId);
  if (!workspaceId) {
    return c.json({ error: "FORBIDDEN", message: "Workspace access denied" }, 403);
  }
  const conditions = [eq(boards.workspaceId, workspaceId)];

  if (filter === "trash") {
    conditions.push(eq(boards.isTrashed, true));
  } else {
    conditions.push(eq(boards.isTrashed, false));
    if (filter === "starred") {
      conditions.push(eq(boards.isStarred, true));
    }
  }

  if (folderId) {
    conditions.push(eq(boards.folderId, folderId));
  }

  if (query) {
    conditions.push(like(boards.title, `%${query}%`));
  }

  const list = await db
    .select({
      id: boards.id,
      workspaceId: boards.workspaceId,
      folderId: boards.folderId,
      title: boards.title,
      thumbnailDataUrl: boards.thumbnailDataUrl,
      isStarred: boards.isStarred,
      isTrashed: boards.isTrashed,
      trashedAt: boards.trashedAt,
      accessLevel: boards.accessLevel,
      shareToken: boards.shareToken,
      elementCount: boards.elementCount,
      createdBy: boards.createdBy,
      updatedAt: boards.updatedAt,
      createdAt: boards.createdAt,
    })
    .from(boards)
    .where(and(...conditions))
    .orderBy(desc(boards.updatedAt))
    .limit(filter === "recent" ? 12 : 200)
    .all();

  return c.json({ boards: list });
});

boardsRoute.post("/", async (c) => {
  const session = c.get("session")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateBoardInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const now = new Date().toISOString();
  const workspaceId = await resolveUserWorkspaceId(
    db,
    session.user.id,
    session.user.name,
    parsed.data.workspaceId,
  );
  if (!workspaceId) {
    return c.json({ error: "FORBIDDEN", message: "Workspace not found or access denied" }, 403);
  }

  const id = `board-${crypto.randomUUID()}`;
  const scene = parsed.data.initialScene ?? DEFAULT_SCENE_DATA;
  const activeCount = scene.elements.filter((el) => !el.isDeleted).length;

  await db.insert(boards).values({
    id,
    workspaceId,
    folderId: parsed.data.folderId ?? null,
    title: parsed.data.title,
    thumbnailDataUrl: null,
    isStarred: false,
    isTrashed: false,
    trashedAt: null,
    accessLevel: "private",
    shareToken: null,
    elementCount: activeCount,
    createdBy: session.user.id,
    updatedAt: now,
    createdAt: now,
  });

  await db.insert(boardSnapshots).values({
    id: `snap-${crypto.randomUUID()}`,
    boardId: id,
    version: 1,
    sceneJson: JSON.stringify(scene),
    createdBy: session.user.id,
    label: "Initial version",
    createdAt: now,
  });

  return c.json(
    {
      board: {
        id,
        workspaceId: parsed.data.workspaceId,
        folderId: parsed.data.folderId ?? null,
        title: parsed.data.title,
        thumbnailDataUrl: null,
        isStarred: false,
        isTrashed: false,
        trashedAt: null,
        accessLevel: "private",
        shareToken: null,
        elementCount: activeCount,
        createdBy: session.user.id,
        updatedAt: now,
        createdAt: now,
        scene,
      },
    },
    201,
  );
});

boardsRoute.get("/:id", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const row = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!row) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  const latest = await getLatestSnapshot(db, id);
  const scene = latest ? JSON.parse(latest.sceneJson) : DEFAULT_SCENE_DATA;

  return c.json({
    board: {
      ...row,
      scene,
      latestVersion: latest?.version ?? 1,
    },
  });
});

boardsRoute.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateBoardInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const existing = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  const now = new Date().toISOString();
  const nextIsTrashed = parsed.data.isTrashed ?? existing.isTrashed;
  const nextTrashedAt =
    parsed.data.isTrashed === true
      ? now
      : parsed.data.isTrashed === false
        ? null
        : existing.trashedAt;

  await db
    .update(boards)
    .set({
      title: parsed.data.title ?? existing.title,
      folderId: parsed.data.folderId !== undefined ? parsed.data.folderId : existing.folderId,
      isStarred: parsed.data.isStarred ?? existing.isStarred,
      isTrashed: nextIsTrashed,
      trashedAt: nextTrashedAt,
      thumbnailDataUrl:
        parsed.data.thumbnailDataUrl !== undefined
          ? parsed.data.thumbnailDataUrl
          : existing.thumbnailDataUrl,
      accessLevel: parsed.data.accessLevel ?? existing.accessLevel,
      updatedAt: now,
    })
    .where(eq(boards.id, id));

  const updated = await db.select().from(boards).where(eq(boards.id, id)).get();
  return c.json({ board: updated });
});

boardsRoute.post("/:id/duplicate", async (c) => {
  const session = c.get("session")!;
  const db = createDb(c.env.DB);
  const sourceId = c.req.param("id");
  const source = await db.select().from(boards).where(eq(boards.id, sourceId)).get();
  if (!source) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  const latest = await getLatestSnapshot(db, sourceId);
  const sceneJson = latest?.sceneJson ?? JSON.stringify(DEFAULT_SCENE_DATA);
  const now = new Date().toISOString();
  const newId = `board-${crypto.randomUUID()}`;
  const newTitle = `${source.title} (Copy)`;

  await db.insert(boards).values({
    id: newId,
    workspaceId: source.workspaceId,
    folderId: source.folderId,
    title: newTitle,
    thumbnailDataUrl: source.thumbnailDataUrl,
    isStarred: false,
    isTrashed: false,
    trashedAt: null,
    accessLevel: "private",
    shareToken: null,
    elementCount: source.elementCount,
    createdBy: session.user.id,
    updatedAt: now,
    createdAt: now,
  });

  await db.insert(boardSnapshots).values({
    id: `snap-${crypto.randomUUID()}`,
    boardId: newId,
    version: 1,
    sceneJson,
    createdBy: session.user.id,
    label: `Duplicated from ${source.title}`,
    createdAt: now,
  });

  const created = await db.select().from(boards).where(eq(boards.id, newId)).get();
  return c.json({ board: created }, 201);
});

boardsRoute.delete("/:id", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const soft = c.req.query("soft") === "true";

  const existing = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  if (soft) {
    const now = new Date().toISOString();
    await db
      .update(boards)
      .set({ isTrashed: true, trashedAt: now, updatedAt: now })
      .where(eq(boards.id, id));
    return c.json({ ok: true, trashed: true });
  }

  if (existing.shareToken) {
    await c.env.KV.delete(`share:${existing.shareToken}`);
  }
  await db.delete(boards).where(eq(boards.id, id));
  return c.json({ ok: true, deleted: true });
});

boardsRoute.get("/:id/scene", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const board = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!board) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  const latest = await getLatestSnapshot(db, id);
  return c.json({
    boardId: id,
    version: latest?.version ?? 1,
    scene: latest ? JSON.parse(latest.sceneJson) : DEFAULT_SCENE_DATA,
    updatedAt: board.updatedAt,
  });
});

boardsRoute.put("/:id/scene", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = SaveBoardSceneInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const board = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!board) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  const now = new Date().toISOString();
  const activeCount = parsed.data.scene.elements.filter((el) => !el.isDeleted).length;
  const sceneJson = JSON.stringify(parsed.data.scene);
  const latest = await getLatestSnapshot(db, id);

  let savedVersion = latest?.version ?? 1;
  if (!latest || parsed.data.createVersionSnapshot || latest.label !== null) {
    savedVersion = (latest?.version ?? 0) + 1;
    await db.insert(boardSnapshots).values({
      id: `snap-${crypto.randomUUID()}`,
      boardId: id,
      version: savedVersion,
      sceneJson,
      createdBy: session.user.id,
      label: parsed.data.label ?? null,
      createdAt: now,
    });
  } else {
    // Reuse latest unlabeled autosave row to keep D1 free-tier row count lean
    await db
      .update(boardSnapshots)
      .set({ sceneJson, createdAt: now, createdBy: session.user.id })
      .where(eq(boardSnapshots.id, latest.id));
  }

  await db
    .update(boards)
    .set({
      elementCount: activeCount,
      thumbnailDataUrl:
        parsed.data.thumbnailDataUrl !== undefined
          ? parsed.data.thumbnailDataUrl
          : board.thumbnailDataUrl,
      updatedAt: now,
    })
    .where(eq(boards.id, id));

  if (board.shareToken) {
    await c.env.KV.delete(`share:${board.shareToken}`);
  }

  return c.json({ ok: true, version: savedVersion, elementCount: activeCount, updatedAt: now });
});

boardsRoute.get("/:id/versions", async (c) => {
  const db = createDb(c.env.DB);
  const id = c.req.param("id");
  const rows = await db
    .select({
      id: boardSnapshots.id,
      boardId: boardSnapshots.boardId,
      version: boardSnapshots.version,
      createdBy: boardSnapshots.createdBy,
      label: boardSnapshots.label,
      createdAt: boardSnapshots.createdAt,
    })
    .from(boardSnapshots)
    .where(eq(boardSnapshots.boardId, id))
    .orderBy(desc(boardSnapshots.version))
    .limit(30)
    .all();

  return c.json({ versions: rows });
});

boardsRoute.post("/:id/versions", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateVersionBodySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const latest = await getLatestSnapshot(db, id);
  if (!latest && !parsed.data.scene) {
    return c.json({ error: "NOT_FOUND", message: "Board has no scene to snapshot" }, 404);
  }

  const nextVersion = (latest?.version ?? 0) + 1;
  const now = new Date().toISOString();
  const snapId = `snap-${crypto.randomUUID()}`;
  const sceneJson = parsed.data.scene
    ? JSON.stringify(parsed.data.scene)
    : latest!.sceneJson;

  await db.insert(boardSnapshots).values({
    id: snapId,
    boardId: id,
    version: nextVersion,
    sceneJson,
    createdBy: session.user.id,
    label: parsed.data.label ?? `Snapshot v${nextVersion}`,
    createdAt: now,
  });

  return c.json(
    {
      version: {
        id: snapId,
        boardId: id,
        version: nextVersion,
        createdBy: session.user.id,
        label: parsed.data.label ?? `Snapshot v${nextVersion}`,
        createdAt: now,
      },
    },
    201,
  );
});

boardsRoute.post("/:id/versions/:versionId/restore", async (c) => {
  const session = c.get("session")!;
  const boardId = c.req.param("id");
  const versionId = c.req.param("versionId");
  const db = createDb(c.env.DB);

  const target = await db
    .select()
    .from(boardSnapshots)
    .where(and(eq(boardSnapshots.id, versionId), eq(boardSnapshots.boardId, boardId)))
    .get();
  if (!target) {
    return c.json({ error: "NOT_FOUND", message: "Snapshot version not found" }, 404);
  }

  const latest = await getLatestSnapshot(db, boardId);
  const nextVersion = (latest?.version ?? 0) + 1;
  const now = new Date().toISOString();
  const restoredId = `snap-${crypto.randomUUID()}`;
  const parsedScene = JSON.parse(target.sceneJson) as { elements?: Array<{ isDeleted?: boolean }> };
  const activeCount = (parsedScene.elements ?? []).filter((el) => !el.isDeleted).length;

  await db.insert(boardSnapshots).values({
    id: restoredId,
    boardId,
    version: nextVersion,
    sceneJson: target.sceneJson,
    createdBy: session.user.id,
    label: `Restored from v${target.version}`,
    createdAt: now,
  });

  await db
    .update(boards)
    .set({ elementCount: activeCount, updatedAt: now })
    .where(eq(boards.id, boardId));

  return c.json({
    ok: true,
    version: nextVersion,
    scene: parsedScene,
    updatedAt: now,
  });
});

boardsRoute.post("/:id/share", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = ShareBoardInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db.select().from(boards).where(eq(boards.id, id)).get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Board not found" }, 404);
  }

  if (existing.shareToken) {
    await c.env.KV.delete(`share:${existing.shareToken}`);
  }

  const nextToken =
    parsed.data.accessLevel === "private"
      ? null
      : parsed.data.regenerateToken || !existing.shareToken
        ? crypto.randomUUID().replace(/-/g, "")
        : existing.shareToken;

  const now = new Date().toISOString();
  await db
    .update(boards)
    .set({
      accessLevel: parsed.data.accessLevel,
      shareToken: nextToken,
      updatedAt: now,
    })
    .where(eq(boards.id, id));

  // Push live permission update to connected share-link peers without page reload
  try {
    const doId = c.env.BOARD_ROOM.idFromName(id);
    const stub = c.env.BOARD_ROOM.get(doId);
    await stub.fetch("https://do.internal/internal/share-policy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessLevel: parsed.data.accessLevel, shareToken: nextToken }),
    });
  } catch {
    // Non-fatal if DO has no active room
  }

  return c.json({
    boardId: id,
    accessLevel: parsed.data.accessLevel,
    shareToken: nextToken,
  });
});
