import type { MiddlewareHandler } from "hono";
import { BRAND } from "@unamed/shared";
import { createDb } from "../db/index.js";
import { JwtAuthAdapter } from "../adapters/jwtAuth.js";
import { ConsoleEmailAdapter } from "../adapters/consoleEmail.js";
import { BrevoEmailAdapter } from "../adapters/brevoEmail.js";
import { ResendEmailAdapter } from "../adapters/resendEmail.js";
import type { AppEnv, EnvBindings } from "../types.js";

function resolveJwtSecret(env: EnvBindings): string {
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 16) {
    return env.AUTH_SECRET;
  }
  if (env.APP_ENV === "development" || env.APP_ENV === "test") {
    return "arcdraw-local-dev-jwt-secret-change-in-production";
  }
  throw new Error("AUTH_SECRET binding (min 16 chars) is required in non-development environments.");
}

export const authContextMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const db = createDb(c.env.DB);
  const authAdapter = new JwtAuthAdapter(db, c.env.KV, resolveJwtSecret(c.env));
  const fromEmail = c.env.EMAIL_FROM || BRAND.supportEmail;
  const fromName = c.env.EMAIL_FROM_NAME || BRAND.name;

  const emailAdapter = c.env.BREVO_API_KEY
    ? new BrevoEmailAdapter(c.env.BREVO_API_KEY, fromEmail, fromName, db)
    : c.env.RESEND_API_KEY
      ? new ResendEmailAdapter(c.env.RESEND_API_KEY, fromEmail, fromName, db)
      : new ConsoleEmailAdapter(db);

  c.set("requestId", crypto.randomUUID());
  c.set("authAdapter", authAdapter);
  c.set("emailAdapter", emailAdapter);

  const session = await authAdapter.getSession(
    c.req.header("Authorization"),
    c.req.header("Cookie"),
  );
  c.set("session", session);

  await next();
};

export const requireAuthMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = c.get("session");
  if (!session) {
    return c.json({ error: "UNAUTHORIZED", message: "Authentication required" }, 401);
  }
  await next();
};
