import { Hono, type Context } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { BRAND, LoginInputSchema, VerifyEmailInputSchema } from "@unamed/shared";
import { JwtAuthAdapter } from "../adapters/jwtAuth";
import { createDb } from "../db/index";
import { users } from "../db/schema";
import { SESSION_TTL_SECONDS } from "../lib/crypto";
import type { AppEnv } from "../types";

export const authRoute = new Hono<AppEnv>();

const RegisterSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80),
  password: z.string().min(6).max(128),
});

const EmailOnlySchema = z.object({
  email: z.string().email(),
});

const ResetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(12),
  newPassword: z.string().min(6).max(128),
});

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  avatarColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

function setSessionCookie(c: Context<AppEnv>, token: string) {
  const isHttps = new URL(c.req.url).protocol === "https:";
  const secureFlag = isHttps ? "; Secure" : "";
  c.header(
    "Set-Cookie",
    `${BRAND.storagePrefix}_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secureFlag}`,
  );
}

function clearSessionCookie(c: Context<AppEnv>) {
  const isHttps = new URL(c.req.url).protocol === "https:";
  const secureFlag = isHttps ? "; Secure" : "";
  c.header(
    "Set-Cookie",
    `${BRAND.storagePrefix}_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`,
  );
}

function getWebOrigin(c: Context<AppEnv>): string {
  return c.env.WEB_ORIGIN || c.env.APP_ORIGIN || new URL(c.req.url).origin;
}

function getApiOrigin(c: Context<AppEnv>): string {
  return c.env.APP_ORIGIN || new URL(c.req.url).origin;
}

authRoute.get("/providers", (c) => {
  return c.json({
    google: Boolean(c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET),
    github: Boolean(c.env.GITHUB_CLIENT_ID && c.env.GITHUB_CLIENT_SECRET),
    email: Boolean(c.env.BREVO_API_KEY || c.env.RESEND_API_KEY),
  });
});

authRoute.get("/me", (c) => {
  const session = c.get("session");
  return c.json({ session, user: session?.user ?? null });
});

authRoute.patch("/me", async (c) => {
  const session = c.get("session");
  if (!session) {
    return c.json({ error: "UNAUTHORIZED", message: "Authentication required" }, 401);
  }
  const body = await c.req.json().catch(() => ({}));
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const updates: { name?: string; avatarColor?: string } = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.avatarColor !== undefined) updates.avatarColor = parsed.data.avatarColor.toUpperCase();
  if (Object.keys(updates).length === 0) {
    return c.json({ user: session.user });
  }

  const db = createDb(c.env.DB);
  await db.update(users).set(updates).where(eq(users.id, session.user.id));
  const row = await db.select().from(users).where(eq(users.id, session.user.id)).get();
  if (!row) {
    return c.json({ error: "NOT_FOUND" }, 404);
  }
  return c.json({
    user: {
      id: row.id,
      email: row.email,
      name: row.name,
      avatarColor: row.avatarColor,
      isDummy: false,
      emailVerified: row.emailVerified,
      oauthProvider: row.oauthProvider ?? null,
      createdAt: row.createdAt,
    },
  });
});

authRoute.get("/session", (c) => {
  const session = c.get("session");
  return c.json({ session });
});

authRoute.post("/register", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  try {
    const session = await adapter.register(parsed.data);
    let verificationSent = false;

    const code = await adapter.issueEmailOtp(session.user.email, "verify");
    const mailRes = await c.get("emailAdapter").send({
      to: session.user.email,
      subject: `Verify your ${BRAND.name} account — ${code}`,
      text: `Hi ${session.user.name},\n\nYour ${BRAND.name} verification code is: ${code}\nIt expires in 30 minutes.`,
      html: `<div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E4E4E7;border-radius:16px;">
        <h2 style="color:#09090B;margin-bottom:8px;">Welcome to ${BRAND.name}</h2>
        <p style="color:#52525B;">Hi ${session.user.name}, enter this verification code to confirm your account:</p>
        <div style="font-size:28px;font-weight:700;letter-spacing:6px;background:#FEF3C7;border:1px solid #EB9B16;color:#09090B;padding:16px 20px;border-radius:12px;text-align:center;margin:16px 0;">${code}</div>
        <p style="color:#52525B;font-size:13px;">This code expires in 30 minutes.</p>
      </div>`,
    });
    verificationSent = mailRes.delivered;

    setSessionCookie(c, session.token);
    return c.json({ session, verificationSent }, 201);
  } catch (err) {
    if (err instanceof Error && err.message === "EMAIL_EXISTS") {
      return c.json({ error: "EMAIL_EXISTS", message: "An account with this email already exists." }, 409);
    }
    throw err;
  }
});

authRoute.post("/login", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = LoginInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const session = await adapter.loginWithPassword(parsed.data.email, parsed.data.password);
  if (!session) {
    return c.json({ error: "INVALID_CREDENTIALS", message: "Invalid email or password." }, 401);
  }

  setSessionCookie(c, session.token);
  return c.json({ session });
});

authRoute.post("/verify-email", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = VerifyEmailInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const user = await adapter.verifyEmailOtp(parsed.data.email, parsed.data.code);
  if (!user) {
    return c.json({ error: "INVALID_CODE", message: "Verification code is invalid or expired." }, 400);
  }
  return c.json({ ok: true, user });
});

authRoute.post("/resend-verification", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = EmailOnlySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db.select().from(users).where(eq(users.email, parsed.data.email.trim().toLowerCase())).get();
  if (!existing) {
    return c.json({ error: "NOT_FOUND", message: "Account not found." }, 404);
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const code = await adapter.issueEmailOtp(existing.email, "verify");
  const mailRes = await c.get("emailAdapter").send({
    to: existing.email,
    subject: `${BRAND.name} verification code: ${code}`,
    text: `Your ${BRAND.name} verification code is: ${code}`,
    html: `<div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E4E4E7;border-radius:16px;">
      <h2 style="color:#09090B;margin-bottom:8px;">Verify your email</h2>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;background:#FEF3C7;border:1px solid #EB9B16;color:#09090B;padding:16px 20px;border-radius:12px;text-align:center;margin:16px 0;">${code}</div>
    </div>`,
  });
  return c.json({ ok: true, delivered: mailRes.delivered });
});

authRoute.post("/forgot-password", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = EmailOnlySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }
  const normalized = parsed.data.email.trim().toLowerCase();
  const db = createDb(c.env.DB);
  const existing = await db.select().from(users).where(eq(users.email, normalized)).get();
  if (existing) {
    const adapter = c.get("authAdapter") as JwtAuthAdapter;
    const code = await adapter.issueEmailOtp(normalized, "reset");
    await c.get("emailAdapter").send({
      to: normalized,
      subject: `Reset your ${BRAND.name} password — ${code}`,
      text: `Use this code to reset your ${BRAND.name} password: ${code}`,
    });
  }
  return c.json({ ok: true });
});

authRoute.post("/reset-password", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }
  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const ok = await adapter.resetPasswordWithOtp(
    parsed.data.email,
    parsed.data.code,
    parsed.data.newPassword,
  );
  if (!ok) {
    return c.json({ error: "INVALID_CODE", message: "Reset code is invalid or expired." }, 400);
  }
  return c.json({ ok: true });
});

authRoute.get("/oauth/google", async (c) => {
  if (!c.env.GOOGLE_CLIENT_ID) {
    return c.json({ error: "OAUTH_NOT_CONFIGURED", message: "Google OAuth is not configured." }, 503);
  }
  const state = crypto.randomUUID();
  const nextPath = c.req.query("next") || "/dashboard";
  await c.env.KV.put(`oauth:state:${state}`, JSON.stringify({ provider: "google", nextPath }), {
    expirationTtl: 600,
  });

  const redirectUri = `${getApiOrigin(c)}/api/auth/oauth/google/callback`;
  const params = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRoute.get("/oauth/google/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const webOrigin = getWebOrigin(c);
  if (!code || !state || !c.env.GOOGLE_CLIENT_ID || !c.env.GOOGLE_CLIENT_SECRET) {
    return c.redirect(`${webOrigin}/login?error=oauth_failed`);
  }

  const stored = await c.env.KV.get(`oauth:state:${state}`);
  if (!stored) {
    return c.redirect(`${webOrigin}/login?error=oauth_state_expired`);
  }
  await c.env.KV.delete(`oauth:state:${state}`);

  const redirectUri = `${getApiOrigin(c)}/api/auth/oauth/google/callback`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return c.redirect(`${webOrigin}/login?error=google_token_error`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return c.redirect(`${webOrigin}/login?error=google_missing_token`);
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!profileRes.ok) {
    return c.redirect(`${webOrigin}/login?error=google_profile_error`);
  }
  const profile = (await profileRes.json()) as { id?: string; email?: string; name?: string };
  if (!profile.email || !profile.id) {
    return c.redirect(`${webOrigin}/login?error=google_no_email`);
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const session = await adapter.upsertOAuthUser({
    provider: "google",
    subject: profile.id,
    email: profile.email,
    name: profile.name || profile.email.split("@")[0] || "Builder",
  });

  const { nextPath } = JSON.parse(stored) as { nextPath?: string };
  setSessionCookie(c, session.token);
  const target = `${webOrigin}/login?oauthToken=${encodeURIComponent(session.token)}&next=${encodeURIComponent(nextPath || "/dashboard")}`;
  return c.redirect(target);
});

authRoute.get("/oauth/github", async (c) => {
  if (!c.env.GITHUB_CLIENT_ID) {
    return c.json({ error: "OAUTH_NOT_CONFIGURED", message: "GitHub OAuth is not configured." }, 503);
  }
  const state = crypto.randomUUID();
  const nextPath = c.req.query("next") || "/dashboard";
  await c.env.KV.put(`oauth:state:${state}`, JSON.stringify({ provider: "github", nextPath }), {
    expirationTtl: 600,
  });

  const redirectUri = `${getApiOrigin(c)}/api/auth/oauth/github/callback`;
  const params = new URLSearchParams({
    client_id: c.env.GITHUB_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
  });
  return c.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

authRoute.get("/oauth/github/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const webOrigin = getWebOrigin(c);
  if (!code || !state || !c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    return c.redirect(`${webOrigin}/login?error=oauth_failed`);
  }

  const stored = await c.env.KV.get(`oauth:state:${state}`);
  if (!stored) {
    return c.redirect(`${webOrigin}/login?error=oauth_state_expired`);
  }
  await c.env.KV.delete(`oauth:state:${state}`);

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  });
  if (!tokenRes.ok) {
    return c.redirect(`${webOrigin}/login?error=github_token_error`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    return c.redirect(`${webOrigin}/login?error=github_missing_token`);
  }

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      "User-Agent": BRAND.name,
      Accept: "application/vnd.github+json",
    },
  });
  if (!userRes.ok) {
    return c.redirect(`${webOrigin}/login?error=github_profile_error`);
  }
  const ghUser = (await userRes.json()) as {
    id: number;
    login: string;
    name?: string | null;
    email?: string | null;
  };

  let email = ghUser.email ?? "";
  if (!email) {
    const emailsRes = await fetch("https://api.github.com/user/emails", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        "User-Agent": BRAND.name,
        Accept: "application/vnd.github+json",
      },
    });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      email =
        emails.find((e) => e.primary && e.verified)?.email ??
        emails.find((e) => e.verified)?.email ??
        emails[0]?.email ??
        "";
    }
  }
  if (!email) {
    email = `${ghUser.login}@users.noreply.github.com`;
  }

  const adapter = c.get("authAdapter") as JwtAuthAdapter;
  const session = await adapter.upsertOAuthUser({
    provider: "github",
    subject: String(ghUser.id),
    email,
    name: ghUser.name || ghUser.login,
  });

  const { nextPath } = JSON.parse(stored) as { nextPath?: string };
  setSessionCookie(c, session.token);
  const target = `${webOrigin}/login?oauthToken=${encodeURIComponent(session.token)}&next=${encodeURIComponent(nextPath || "/dashboard")}`;
  return c.redirect(target);
});

authRoute.post("/logout", async (c) => {
  const session = c.get("session");
  if (session) {
    await c.get("authAdapter").logout(session.token);
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoute.delete("/session", async (c) => {
  const session = c.get("session");
  if (session) {
    await c.get("authAdapter").logout(session.token);
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});
