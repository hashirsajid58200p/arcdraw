import { and, eq } from "drizzle-orm";
import type { Database } from "../db/index";
import { workspaceMembers, workspaces } from "../db/schema";

/** Ensure user belongs to at least one workspace, creating a personal studio if needed. */
export async function ensurePersonalWorkspace(
  db: Database,
  userId: string,
  displayName: string,
): Promise<string> {
  const existing = await db
    .select({ workspaceId: workspaceMembers.workspaceId })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.userId, userId))
    .limit(1)
    .get();

  if (existing) {
    return existing.workspaceId;
  }

  const now = new Date().toISOString();
  const wsId = `ws-${crypto.randomUUID().slice(0, 8)}`;
  const firstName = displayName.trim().split(/\s+/)[0] || "My";
  const slugBase =
    firstName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "studio";
  const slug = `${slugBase}-${crypto.randomUUID().slice(0, 4)}`;

  await db.insert(workspaces).values({
    id: wsId,
    name: `${firstName}'s Studio`,
    slug,
    ownerId: userId,
    createdAt: now,
  });

  await db.insert(workspaceMembers).values({
    workspaceId: wsId,
    userId,
    role: "owner",
    createdAt: now,
  });

  return wsId;
}

/** Resolve target workspace for a user: validates requestedWorkspaceId or returns user's default workspace. */
export async function resolveUserWorkspaceId(
  db: Database,
  userId: string,
  displayName: string,
  requestedWorkspaceId?: string | null,
): Promise<string | null> {
  if (requestedWorkspaceId) {
    const membership = await db
      .select({ workspaceId: workspaceMembers.workspaceId })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, requestedWorkspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      )
      .get();
    return membership ? membership.workspaceId : null;
  }

  return ensurePersonalWorkspace(db, userId, displayName);
}
