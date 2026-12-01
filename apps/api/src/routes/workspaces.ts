import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  BRAND,
  CreateInviteInputSchema,
  UpdateMemberRoleInputSchema,
} from "@unamed/shared";
import { createDb } from "../db/index";
import { users, workspaceInvites, workspaceMembers, workspaces } from "../db/schema";
import { requireAuthMiddleware } from "../middleware/authContext";
import type { AppEnv } from "../types";

export const workspacesRoute = new Hono<AppEnv>();

workspacesRoute.use("*", requireAuthMiddleware);

const CreateWorkspaceSchema = z.object({
  name: z.string().min(1).max(80),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
});

const UpdateWorkspaceSchema = z.object({
  name: z.string().min(1).max(80),
});

workspacesRoute.get("/", async (c) => {
  const session = c.get("session")!;
  const db = createDb(c.env.DB);
  const rows = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      ownerId: workspaces.ownerId,
      role: workspaceMembers.role,
      createdAt: workspaces.createdAt,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, session.user.id))
    .all();

  return c.json({ workspaces: rows });
});

workspacesRoute.post("/", async (c) => {
  const session = c.get("session")!;
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const now = new Date().toISOString();
  const id = `ws-${crypto.randomUUID()}`;

  await db.insert(workspaces).values({
    id,
    name: parsed.data.name,
    slug: parsed.data.slug,
    ownerId: session.user.id,
    createdAt: now,
  });

  await db.insert(workspaceMembers).values({
    workspaceId: id,
    userId: session.user.id,
    role: "owner",
    createdAt: now,
  });

  return c.json(
    {
      workspace: {
        id,
        name: parsed.data.name,
        slug: parsed.data.slug,
        ownerId: session.user.id,
        role: "owner",
        createdAt: now,
      },
    },
    201,
  );
});

workspacesRoute.get("/:id", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const db = createDb(c.env.DB);

  const membership = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!membership) {
    return c.json({ error: "NOT_FOUND", message: "Workspace not found" }, 404);
  }

  const ws = await db.select().from(workspaces).where(eq(workspaces.id, id)).get();
  if (!ws) {
    return c.json({ error: "NOT_FOUND", message: "Workspace not found" }, 404);
  }

  const members = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      avatarColor: users.avatarColor,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .where(eq(workspaceMembers.workspaceId, id))
    .all();

  return c.json({ workspace: { ...ws, role: membership.role }, members });
});

workspacesRoute.patch("/:id", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateWorkspaceSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const membership = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!membership) {
    return c.json({ error: "NOT_FOUND", message: "Workspace not found" }, 404);
  }
  if (membership.role !== "owner") {
    return c.json({ error: "FORBIDDEN", message: "Only workspace owners can rename a workspace" }, 403);
  }

  await db.update(workspaces).set({ name: parsed.data.name.trim() }).where(eq(workspaces.id, id));
  const updated = await db.select().from(workspaces).where(eq(workspaces.id, id)).get();
  if (!updated) {
    return c.json({ error: "NOT_FOUND", message: "Workspace not found" }, 404);
  }
  return c.json({ workspace: { ...updated, role: membership.role } });
});

workspacesRoute.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  await db.delete(workspaces).where(eq(workspaces.id, id));
  return c.json({ ok: true });
});

workspacesRoute.get("/:id/invites", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const membership = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!membership) {
    return c.json({ error: "FORBIDDEN", message: "Not a member of this workspace" }, 403);
  }
  const invites = await db
    .select()
    .from(workspaceInvites)
    .where(eq(workspaceInvites.workspaceId, id))
    .all();
  return c.json({ invites });
});

workspacesRoute.post("/:id/invites", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => ({}));
  const parsed = CreateInviteInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const membership = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!membership || membership.role === "viewer") {
    return c.json({ error: "FORBIDDEN", message: "Only owners and editors can invite members" }, 403);
  }

  const ws = await db.select().from(workspaces).where(eq(workspaces.id, id)).get();
  if (!ws) {
    return c.json({ error: "NOT_FOUND", message: "Workspace not found" }, 404);
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const inviteId = `inv-${crypto.randomUUID()}`;
  const token = crypto.randomUUID().replace(/-/g, "");
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  await db.insert(workspaceInvites).values({
    id: inviteId,
    workspaceId: id,
    email: normalizedEmail,
    role: parsed.data.role,
    token,
    invitedBy: session.user.id,
    expiresAt,
    createdAt: now.toISOString(),
  });

  const webOrigin = c.env.WEB_ORIGIN || c.env.APP_ORIGIN || new URL(c.req.url).origin;
  const inviteUrl = `${webOrigin}/login?invite=${encodeURIComponent(token)}`;
  const mail = await c.get("emailAdapter").send({
    to: normalizedEmail,
    subject: `${session.user.name} invited you to ${ws.name} on ${BRAND.name}`,
    text: `You have been invited as a ${parsed.data.role} to "${ws.name}" on ${BRAND.name}.\nAccept your invite here: ${inviteUrl}`,
  });

  return c.json(
    {
      invite: {
        id: inviteId,
        workspaceId: id,
        email: normalizedEmail,
        role: parsed.data.role,
        token,
        invitedBy: session.user.id,
        expiresAt,
        createdAt: now.toISOString(),
      },
      inviteUrl,
      delivered: mail.delivered,
    },
    201,
  );
});

workspacesRoute.post("/invites/:token/accept", async (c) => {
  const session = c.get("session")!;
  const token = c.req.param("token");
  const db = createDb(c.env.DB);

  const invite = await db
    .select()
    .from(workspaceInvites)
    .where(eq(workspaceInvites.token, token))
    .get();
  if (!invite) {
    return c.json({ error: "NOT_FOUND", message: "Invite link is invalid or already used" }, 404);
  }
  if (new Date(invite.expiresAt).getTime() < Date.now()) {
    return c.json({ error: "EXPIRED", message: "Invite link has expired" }, 410);
  }

  await db
    .insert(workspaceMembers)
    .values({
      workspaceId: invite.workspaceId,
      userId: session.user.id,
      role: invite.role,
      createdAt: new Date().toISOString(),
    })
    .onConflictDoNothing();

  await db.delete(workspaceInvites).where(eq(workspaceInvites.id, invite.id));
  return c.json({ ok: true, workspaceId: invite.workspaceId });
});

workspacesRoute.patch("/:id/members/:userId", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const targetUserId = c.req.param("userId");
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateMemberRoleInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const caller = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!caller || caller.role !== "owner") {
    return c.json({ error: "FORBIDDEN", message: "Only workspace owners can update member roles" }, 403);
  }

  await db
    .update(workspaceMembers)
    .set({ role: parsed.data.role })
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, targetUserId)));

  return c.json({ ok: true, role: parsed.data.role });
});

workspacesRoute.delete("/:id/members/:userId", async (c) => {
  const session = c.get("session")!;
  const id = c.req.param("id");
  const targetUserId = c.req.param("userId");
  const db = createDb(c.env.DB);

  const caller = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, session.user.id)))
    .get();
  if (!caller || caller.role !== "owner") {
    return c.json({ error: "FORBIDDEN", message: "Only workspace owners can remove members" }, 403);
  }
  if (targetUserId === session.user.id) {
    return c.json({ error: "INVALID_INPUT", message: "Owner cannot remove themselves" }, 400);
  }

  await db
    .delete(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, id), eq(workspaceMembers.userId, targetUserId)));

  return c.json({ ok: true });
});
