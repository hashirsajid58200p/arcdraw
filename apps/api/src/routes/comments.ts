import { Hono } from "hono";
import { and, asc, eq } from "drizzle-orm";
import { CreateCommentInputSchema, UpdateCommentInputSchema } from "@unamed/shared";
import { createDb } from "../db/index";
import { boardComments } from "../db/schema";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const commentsRoute = new Hono<AppEnv>();

commentsRoute.use("*", requireAuthMiddleware);

commentsRoute.get("/:boardId/comments", async (c) => {
  const boardId = c.req.param("boardId");
  const db = createDb(c.env.DB);
  const rows = await db
    .select()
    .from(boardComments)
    .where(eq(boardComments.boardId, boardId))
    .orderBy(asc(boardComments.createdAt))
    .all();
  return c.json({ comments: rows });
});

commentsRoute.post("/:boardId/comments", async (c) => {
  const boardId = c.req.param("boardId");
  const session = c.get("session")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateCommentInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const id = `cmt-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  const comment = {
    id,
    boardId,
    pageId: parsed.data.pageId,
    x: parsed.data.x,
    y: parsed.data.y,
    authorId: session.user.id,
    authorName: session.user.name,
    authorColor: session.user.avatarColor,
    body: parsed.data.body.trim(),
    parentId: parsed.data.parentId ?? null,
    resolved: false,
    createdAt,
  };

  await db.insert(boardComments).values(comment);
  return c.json({ comment }, 201);
});

commentsRoute.patch("/:boardId/comments/:commentId", async (c) => {
  const boardId = c.req.param("boardId");
  const commentId = c.req.param("commentId");
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateCommentInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db
    .select()
    .from(boardComments)
    .where(and(eq(boardComments.id, commentId), eq(boardComments.boardId, boardId)))
    .get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Comment not found" }, 404);
  }

  const nextResolved = parsed.data.resolved !== undefined ? parsed.data.resolved : existing.resolved;
  const nextBody = parsed.data.body !== undefined ? parsed.data.body.trim() : existing.body;

  await db
    .update(boardComments)
    .set({ resolved: nextResolved, body: nextBody })
    .where(eq(boardComments.id, commentId));

  return c.json({
    comment: { ...existing, resolved: nextResolved, body: nextBody },
  });
});

commentsRoute.delete("/:boardId/comments/:commentId", async (c) => {
  const boardId = c.req.param("boardId");
  const commentId = c.req.param("commentId");
  const db = createDb(c.env.DB);
  await db
    .delete(boardComments)
    .where(and(eq(boardComments.id, commentId), eq(boardComments.boardId, boardId)));
  await db
    .delete(boardComments)
    .where(and(eq(boardComments.parentId, commentId), eq(boardComments.boardId, boardId)));
  return c.json({ ok: true });
});
