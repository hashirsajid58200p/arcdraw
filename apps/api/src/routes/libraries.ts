import { Hono } from "hono";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { CreateCustomLibraryInputSchema, LibraryItemSchema } from "@unamed/shared";
import { createDb } from "../db/index";
import { customLibraries } from "../db/schema";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const librariesRoute = new Hono<AppEnv>();

librariesRoute.use("*", requireAuthMiddleware);

const UpdateLibrarySchema = z.object({
  name: z.string().min(1).max(80).optional(),
  items: z.array(LibraryItemSchema).optional(),
});

librariesRoute.get("/", async (c) => {
  const session = c.get("session")!;
  const db = createDb(c.env.DB);
  const rows = await db
    .select()
    .from(customLibraries)
    .where(eq(customLibraries.userId, session.user.id))
    .orderBy(desc(customLibraries.createdAt))
    .all();

  return c.json({
    libraries: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      items: JSON.parse(row.itemsJson),
      createdAt: row.createdAt,
    })),
  });
});

librariesRoute.post("/", async (c) => {
  const session = c.get("session")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateCustomLibraryInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const id = `lib-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();

  await db.insert(customLibraries).values({
    id,
    userId: session.user.id,
    name: parsed.data.name,
    itemsJson: JSON.stringify(parsed.data.items),
    createdAt,
  });

  return c.json(
    {
      library: {
        id,
        userId: session.user.id,
        name: parsed.data.name,
        items: parsed.data.items,
        createdAt,
      },
    },
    201,
  );
});

librariesRoute.patch("/:id", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateLibrarySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db
    .select()
    .from(customLibraries)
    .where(and(eq(customLibraries.id, id), eq(customLibraries.userId, session.user.id)))
    .get();

  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Library not found" }, 404);
  }

  const nextName = parsed.data.name ?? existing.name;
  const nextItemsJson = parsed.data.items
    ? JSON.stringify(parsed.data.items)
    : existing.itemsJson;

  await db
    .update(customLibraries)
    .set({ name: nextName, itemsJson: nextItemsJson })
    .where(eq(customLibraries.id, id));

  return c.json({
    library: {
      id: existing.id,
      userId: existing.userId,
      name: nextName,
      items: JSON.parse(nextItemsJson),
      createdAt: existing.createdAt,
    },
  });
});

librariesRoute.delete("/:id", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  await db
    .delete(customLibraries)
    .where(and(eq(customLibraries.id, id), eq(customLibraries.userId, session.user.id)));
  return c.json({ ok: true });
});
