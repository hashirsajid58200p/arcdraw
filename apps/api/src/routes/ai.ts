import { Hono } from "hono";
import { z } from "zod";
import { kvRateLimiter } from "../middleware/rateLimiter";
import type { AppEnv } from "../types";

export const aiRoute = new Hono<AppEnv>();

// Rate limit stateless BYOK relay requests; zero server-side API keys are stored or used.
aiRoute.use("*", kvRateLimiter({ keyPrefix: "ai", maxRequests: 30, windowSeconds: 60 }));

const ALLOWED_PROVIDER_HOSTS = new Set([
  "api.groq.com",
  "api.openai.com",
  "generativelanguage.googleapis.com",
  "api.anthropic.com",
  "api.x.ai",
  "api.deepseek.com",
  "api.mistral.ai",
  "openrouter.ai",
  "dashscope-intl.aliyuncs.com",
  "api.together.xyz",
  "api.cerebras.ai",
  "api.fireworks.ai",
  "api.perplexity.ai",
  "api.cohere.com",
  "api.sambanova.ai",
  "models.dev",
]);

function isSafeHttpsUpstream(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const ProxyRequestSchema = z.object({
  url: z.string().url().max(512),
  method: z.enum(["GET", "POST"]).default("POST"),
  headers: z.record(z.string(), z.string()).default({}),
  body: z.string().max(200_000).optional(),
  allowCustomHost: z.boolean().optional(),
});

function sanitizeUpstreamHeaders(input: Record<string, string>): Record<string, string> {
  const allowed = new Set([
    "authorization",
    "content-type",
    "x-api-key",
    "anthropic-version",
    "x-goog-api-key",
    "http-referer",
    "x-title",
    "accept",
  ]);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(input)) {
    if (allowed.has(k.toLowerCase()) && typeof v === "string") {
      out[k] = v;
    }
  }
  return out;
}

aiRoute.get("/providers", (c) => {
  return c.json({
    byokOnly: true,
    providers: {
      auto: false,
      openai: false,
      anthropic: false,
      gemini: false,
    },
  });
});

/**
 * Stateless CORS relay for browser-supplied BYOK LLM requests.
 * Never persists, logs, or supplies any server-side API keys.
 */
aiRoute.post("/proxy", async (c) => {
  const raw = await c.req.json().catch(() => ({}));
  const parsed = ProxyRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: "INVALID_PROXY_REQUEST" }, 400);
  }

  const target = isSafeHttpsUpstream(parsed.data.url);
  if (!target) {
    return c.json({ error: "FORBIDDEN_UPSTREAM", message: "Only public HTTPS endpoints are allowed." }, 403);
  }

  if (!parsed.data.allowCustomHost && !ALLOWED_PROVIDER_HOSTS.has(target.hostname.toLowerCase())) {
    return c.json(
      { error: "UNLISTED_PROVIDER_HOST", message: "Target host requires allowCustomHost flag." },
      403,
    );
  }

  const headers = sanitizeUpstreamHeaders(parsed.data.headers);
  const upstreamRes = await fetch(target.toString(), {
    method: parsed.data.method,
    headers,
    body: parsed.data.method === "POST" ? parsed.data.body : undefined,
  });

  const text = await upstreamRes.text();
  return new Response(text, {
    status: upstreamRes.status,
    headers: {
      "Content-Type": upstreamRes.headers.get("Content-Type") || "application/json",
    },
  });
});

aiRoute.post("/diagram", (c) => {
  return c.json(
    {
      error: "BYOK_CLIENT_REQUIRED",
      message:
        "Server-shared AI keys are disabled. Add your own LLM API key in Settings or the AI Drawer.",
    },
    403,
  );
});
