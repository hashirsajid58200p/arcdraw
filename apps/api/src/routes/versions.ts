import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { createDb } from "../db/index";
import { boardSnapshots } from "../db/schema";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const versionsRoute = new Hono<AppEnv>();

versionsRoute.use("*", requireAuthMiddleware);

versionsRoute.get("/", async (c) => {
  const boardId = c.req.query("boardId");
  if (!boardId) {
    return c.json({ error: "INVALID_INPUT", message: "boardId query param required" }, 400);
  }

  const db = createDb(c.env.DB);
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
    .where(eq(boardSnapshots.boardId, boardId))
    .orderBy(desc(boardSnapshots.version))
    .limit(30)
    .all();

  return c.json({ versions: rows });
});
