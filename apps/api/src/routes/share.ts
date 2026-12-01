import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { DEFAULT_SCENE_DATA } from "@unamed/shared";
import { createDb } from "../db/index";
import { boardSnapshots, boards } from "../db/schema";
import { kvRateLimiter } from "../middleware/rateLimiter";
import type { AppEnv } from "../types";

export const shareRoute = new Hono<AppEnv>();

shareRoute.get(
  "/:token",
  kvRateLimiter({ keyPrefix: "share", maxRequests: 60, windowSeconds: 60 }),
  async (c) => {
    const token = c.req.param("token");

    const cached = await c.env.KV.get(`share:${token}`);
    if (cached) {
      return c.json(JSON.parse(cached));
    }

    const db = createDb(c.env.DB);
    const board = await db.select().from(boards).where(eq(boards.shareToken, token)).get();
    if (!board || board.isTrashed || board.accessLevel === "private") {
      return c.json({ error: "NOT_FOUND", message: "Invalid or revoked share link" }, 404);
    }

    const latest = await db
      .select()
      .from(boardSnapshots)
      .where(eq(boardSnapshots.boardId, board.id))
      .orderBy(desc(boardSnapshots.version))
      .limit(1)
      .get();

    const payload = {
      permission: board.accessLevel === "link_edit" ? "edit" : "view",
      board: {
        id: board.id,
        title: board.title,
        accessLevel: board.accessLevel,
        scene: latest ? JSON.parse(latest.sceneJson) : DEFAULT_SCENE_DATA,
        updatedAt: board.updatedAt,
      },
    };

    await c.env.KV.put(`share:${token}`, JSON.stringify(payload), { expirationTtl: 300 });
    return c.json(payload);
  },
);
