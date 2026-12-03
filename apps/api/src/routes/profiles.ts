import { eq } from "drizzle-orm";
import { Hono } from "hono";
import {
  ClaimLocalProfileInputSchema,
  DEFAULT_AVATAR_ID,
  UpdateLocalProfileInputSchema,
  isValidAvatarId,
  normalizeUsername,
  resolveAvatarUrl,
  validateUsername,
} from "@unamed/shared";
import { createDb } from "../db/index";
import { localProfiles } from "../db/schema";
import { kvRateLimiter } from "../middleware/rateLimiter";
import type { AppEnv } from "../types";

export const profilesRoute = new Hono<AppEnv>();

profilesRoute.use("*", kvRateLimiter({ keyPrefix: "profiles", maxRequests: 60, windowSeconds: 60 }));

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

profilesRoute.get("/check", async (c) => {
  const rawUsername = c.req.query("username") ?? "";
  const excludeId = c.req.query("excludeId")?.trim();
  const checked = validateUsername(rawUsername);
  if (!checked.ok) {
    return c.json({
      available: false,
      normalized: normalizeUsername(rawUsername),
      reason: checked.reason,
    });
  }

  const db = createDb(c.env.DB);
  const existing = await db
    .select({ id: localProfiles.id, username: localProfiles.username })
    .from(localProfiles)
    .where(eq(localProfiles.username, checked.username))
    .get();

  const available = !existing || (Boolean(excludeId) && existing.id === excludeId);
  return c.json({
    available,
    normalized: checked.username,
    reason: available ? undefined : `@${checked.username} is already taken.`,
  });
});

profilesRoute.post("/claim", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = ClaimLocalProfileInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", message: "Invalid profile details." }, 400);
  }

  const checked = validateUsername(parsed.data.username);
  if (!checked.ok) {
    return c.json({ error: "INVALID_USERNAME", message: checked.reason }, 400);
  }

  const avatarId = isValidAvatarId(parsed.data.avatarId) ? parsed.data.avatarId : DEFAULT_AVATAR_ID;
  const profileId = parsed.data.id?.trim() || `prof-${crypto.randomUUID().slice(0, 12)}`;
  const claimToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  const claimTokenHash = await sha256Hex(claimToken);
  const now = new Date().toISOString();

  const db = createDb(c.env.DB);
  const existingByUsername = await db
    .select({ id: localProfiles.id })
    .from(localProfiles)
    .where(eq(localProfiles.username, checked.username))
    .get();

  if (existingByUsername && existingByUsername.id !== profileId) {
    return c.json(
      { error: "USERNAME_TAKEN", message: `@${checked.username} is already taken.` },
      409,
    );
  }

  try {
    await db.insert(localProfiles).values({
      id: profileId,
      username: checked.username,
      displayName: parsed.data.displayName.trim(),
      avatarId,
      avatarColor: parsed.data.avatarColor,
      claimTokenHash,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    return c.json(
      { error: "USERNAME_TAKEN", message: `@${checked.username} is already taken.` },
      409,
    );
  }

  return c.json(
    {
      profile: {
        id: profileId,
        username: checked.username,
        displayName: parsed.data.displayName.trim(),
        avatarId,
        avatarUrl: resolveAvatarUrl(avatarId),
        avatarColor: parsed.data.avatarColor,
      },
      claimToken,
    },
    201,
  );
});

profilesRoute.patch("/me", async (c) => {
  const claimToken = c.req.header("X-Profile-Token")?.trim();
  const profileId = c.req.header("X-Profile-Id")?.trim();
  if (!claimToken || !profileId) {
    return c.json({ error: "UNAUTHORIZED", message: "Missing profile ownership token." }, 401);
  }

  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateLocalProfileInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", message: "Invalid profile update." }, 400);
  }

  const db = createDb(c.env.DB);
  const current = await db
    .select()
    .from(localProfiles)
    .where(eq(localProfiles.id, profileId))
    .get();

  if (!current) {
    return c.json({ error: "NOT_FOUND", message: "Profile not found." }, 404);
  }

  const providedHash = await sha256Hex(claimToken);
  if (providedHash !== current.claimTokenHash) {
    return c.json({ error: "FORBIDDEN", message: "Invalid profile ownership token." }, 403);
  }

  let nextUsername = current.username;
  if (parsed.data.username !== undefined) {
    const checked = validateUsername(parsed.data.username);
    if (!checked.ok) {
      return c.json({ error: "INVALID_USERNAME", message: checked.reason }, 400);
    }
    if (checked.username !== current.username) {
      const taken = await db
        .select({ id: localProfiles.id })
        .from(localProfiles)
        .where(eq(localProfiles.username, checked.username))
        .get();
      if (taken && taken.id !== current.id) {
        return c.json(
          { error: "USERNAME_TAKEN", message: `@${checked.username} is already taken.` },
          409,
        );
      }
      nextUsername = checked.username;
    }
  }

  const nextDisplayName = parsed.data.displayName?.trim() || current.displayName;
  const nextAvatarId =
    parsed.data.avatarId && isValidAvatarId(parsed.data.avatarId)
      ? parsed.data.avatarId
      : current.avatarId;
  const nextAvatarColor = parsed.data.avatarColor || current.avatarColor;
  const now = new Date().toISOString();

  try {
    await db
      .update(localProfiles)
      .set({
        username: nextUsername,
        displayName: nextDisplayName,
        avatarId: nextAvatarId,
        avatarColor: nextAvatarColor,
        updatedAt: now,
      })
      .where(eq(localProfiles.id, current.id));
  } catch {
    return c.json(
      { error: "USERNAME_TAKEN", message: `@${nextUsername} is already taken.` },
      409,
    );
  }

  return c.json({
    profile: {
      id: current.id,
      username: nextUsername,
      displayName: nextDisplayName,
      avatarId: nextAvatarId,
      avatarUrl: resolveAvatarUrl(nextAvatarId),
      avatarColor: nextAvatarColor,
    },
  });
});
