import { eq } from "drizzle-orm";
import type { AuthAdapter, AuthSession, UserDto } from "@unamed/shared";
import { BRAND } from "@unamed/shared";
import type { Database } from "../db/index";
import { users } from "../db/schema";
import {
  SESSION_TTL_SECONDS,
  generateNumericOtp,
  hashPassword,
  signJwt,
  verifyJwt,
  verifyPassword,
} from "../lib/crypto";
import { ensurePersonalWorkspace } from "../lib/workspaceAccess";

const AVATAR_PALETTE = BRAND.avatarPalette;

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length] ?? BRAND.avatarPalette[0];
}

function parseBearerOrCookie(authHeader?: string | null, cookieHeader?: string | null): string | null {
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length).trim();
  }
  if (cookieHeader) {
    const cookieKey = `${BRAND.storagePrefix}_session=`;
    const match = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(cookieKey));
    if (match) {
      return decodeURIComponent(match.slice(cookieKey.length));
    }
  }
  return null;
}

function toUserDto(row: typeof users.$inferSelect): UserDto {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarColor: row.avatarColor,
    isDummy: false,
    emailVerified: row.emailVerified,
    oauthProvider: row.oauthProvider ?? null,
    createdAt: row.createdAt,
  };
}

/** Production 30-day HMAC-SHA256 JWT auth adapter backed by D1 + KV revocation. */
export class JwtAuthAdapter implements AuthAdapter {
  constructor(
    private readonly db: Database,
    private readonly kv: KVNamespace,
    private readonly jwtSecret: string,
  ) {}

  private async issueJwtSession(user: UserDto): Promise<AuthSession> {
    const jti = crypto.randomUUID();
    const { token, payload } = await signJwt(
      {
        sub: user.id,
        jti,
        email: user.email,
        name: user.name,
      },
      this.jwtSecret,
      SESSION_TTL_SECONDS,
    );
    return {
      token,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      user,
    };
  }

  async getSession(
    authHeader?: string | null,
    cookieHeader?: string | null,
  ): Promise<AuthSession | null> {
    const token = parseBearerOrCookie(authHeader, cookieHeader);
    if (!token) return null;

    const payload = await verifyJwt(token, this.jwtSecret);
    if (!payload) return null;

    const revoked = await this.kv.get(`revoked:${payload.jti}`);
    if (revoked) return null;

    const row = await this.db.select().from(users).where(eq(users.id, payload.sub)).get();
    if (!row) return null;

    return {
      token,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      user: toUserDto(row),
    };
  }

  async register(input: { email: string; name: string; password: string }): Promise<AuthSession> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.db.select().from(users).where(eq(users.email, normalizedEmail)).get();
    if (existing) {
      throw new Error("EMAIL_EXISTS");
    }

    const now = new Date().toISOString();
    const userId = `user-${crypto.randomUUID()}`;
    const avatarColor = pickAvatarColor(normalizedEmail);
    const passwordHash = await hashPassword(input.password);

    await this.db.insert(users).values({
      id: userId,
      email: normalizedEmail,
      name: input.name.trim(),
      avatarColor,
      isDummy: false,
      passwordHash,
      emailVerified: false,
      createdAt: now,
    });

    await ensurePersonalWorkspace(this.db, userId, input.name.trim());

    const created = await this.db.select().from(users).where(eq(users.id, userId)).get();
    const userDto: UserDto = created
      ? toUserDto(created)
      : {
          id: userId,
          email: normalizedEmail,
          name: input.name.trim(),
          avatarColor,
          isDummy: false,
          emailVerified: false,
          oauthProvider: null,
          createdAt: now,
        };

    return this.issueJwtSession(userDto);
  }

  async loginWithPassword(email: string, password: string): Promise<AuthSession | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await this.db.select().from(users).where(eq(users.email, normalizedEmail)).get();
    if (!existing || !existing.passwordHash) return null;

    const valid = await verifyPassword(password, existing.passwordHash);
    if (!valid) return null;

    await ensurePersonalWorkspace(this.db, existing.id, existing.name);
    return this.issueJwtSession(toUserDto(existing));
  }

  async issueEmailOtp(email: string, purpose: "verify" | "reset"): Promise<string> {
    const normalized = email.trim().toLowerCase();
    const code = generateNumericOtp();
    await this.kv.put(`otp:${purpose}:${normalized}`, code, { expirationTtl: 60 * 30 });
    return code;
  }

  async verifyEmailOtp(email: string, code: string): Promise<UserDto | null> {
    const normalized = email.trim().toLowerCase();
    const expected = await this.kv.get(`otp:verify:${normalized}`);
    if (!expected || expected !== code.trim()) return null;

    await this.kv.delete(`otp:verify:${normalized}`);
    await this.db.update(users).set({ emailVerified: true }).where(eq(users.email, normalized));
    const row = await this.db.select().from(users).where(eq(users.email, normalized)).get();
    return row ? toUserDto(row) : null;
  }

  async resetPasswordWithOtp(email: string, code: string, newPassword: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const expected = await this.kv.get(`otp:reset:${normalized}`);
    if (!expected || expected !== code.trim()) return false;

    await this.kv.delete(`otp:reset:${normalized}`);
    const passwordHash = await hashPassword(newPassword);
    await this.db
      .update(users)
      .set({ passwordHash, isDummy: false, emailVerified: true })
      .where(eq(users.email, normalized));
    return true;
  }

  async upsertOAuthUser(input: {
    provider: "google" | "github";
    subject: string;
    email: string;
    name: string;
  }): Promise<AuthSession> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.db.select().from(users).where(eq(users.email, normalizedEmail)).get();
    const now = new Date().toISOString();

    if (existing) {
      await this.db
        .update(users)
        .set({
          emailVerified: true,
          isDummy: false,
          oauthProvider: existing.oauthProvider ?? input.provider,
          oauthSubject: existing.oauthSubject ?? input.subject,
        })
        .where(eq(users.id, existing.id));
      await ensurePersonalWorkspace(this.db, existing.id, existing.name);
      const refreshed = await this.db.select().from(users).where(eq(users.id, existing.id)).get();
      return this.issueJwtSession(toUserDto(refreshed ?? existing));
    }

    const userId = `user-${crypto.randomUUID()}`;
    const avatarColor = pickAvatarColor(normalizedEmail);
    const displayName = input.name.trim() || normalizedEmail.split("@")[0] || "Builder";
    await this.db.insert(users).values({
      id: userId,
      email: normalizedEmail,
      name: displayName,
      avatarColor,
      isDummy: false,
      emailVerified: true,
      oauthProvider: input.provider,
      oauthSubject: input.subject,
      createdAt: now,
    });
    await ensurePersonalWorkspace(this.db, userId, displayName);

    const created = await this.db.select().from(users).where(eq(users.id, userId)).get();
    const userDto: UserDto = created
      ? toUserDto(created)
      : {
          id: userId,
          email: normalizedEmail,
          name: displayName,
          avatarColor,
          isDummy: false,
          emailVerified: true,
          oauthProvider: input.provider,
          createdAt: now,
        };
    return this.issueJwtSession(userDto);
  }

  async logout(token: string): Promise<void> {
    const payload = await verifyJwt(token, this.jwtSecret, { ignoreExpiration: true });
    if (!payload) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const ttl = Math.max(60, Math.min(SESSION_TTL_SECONDS, payload.exp - nowSec));
    await this.kv.put(`revoked:${payload.jti}`, "1", { expirationTtl: ttl });
  }
}
