import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types.js";

/**
 * Lightweight KV-backed rate limiter for expensive endpoints (e.g. Gemini AI, share lookup).
 */
export function kvRateLimiter(options: {
  keyPrefix: string;
  maxRequests: number;
  windowSeconds: number;
}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const ip = c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For") ?? "local";
    const bucket = Math.floor(Date.now() / (options.windowSeconds * 1000));
    const kvKey = `rl:${options.keyPrefix}:${ip}:${bucket}`;

    const raw = await c.env.KV.get(kvKey);
    const count = raw ? Number(raw) : 0;

    if (count >= options.maxRequests) {
      return c.json(
        { error: "RATE_LIMITED", message: "Too many requests, please try again shortly." },
        429,
      );
    }

    await c.env.KV.put(kvKey, String(count + 1), {
      expirationTtl: Math.max(60, options.windowSeconds * 2),
    });

    await next();
  };
}
