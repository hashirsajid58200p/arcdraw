import { describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  DurableObject: class {},
}));

import app from "../apps/api/src/index";
import {
  SESSION_TTL_SECONDS,
  hashPassword,
  signJwt,
  verifyJwt,
  verifyPassword,
} from "../apps/api/src/lib/crypto";

function createMockEnv(overrides: Partial<Record<string, unknown>> = {}) {
  const kvStore = new Map<string, string>();
  return {
    APP_ENV: "test",
    AUTH_SECRET: "unit-test-hmac-secret-at-least-32-chars",
    ASSETS: {
      fetch: async () => new Response("OK", { status: 200 }),
    },
    DB: {
      prepare: () => ({
        first: async () => ({ 1: 1 }),
        all: async () => ({ results: [], success: true, meta: {} }),
        raw: async () => [],
        run: async () => ({ results: [], success: true, meta: {} }),
        bind: () => ({
          first: async () => null,
          all: async () => ({ results: [], success: true, meta: {} }),
          raw: async () => [],
          run: async () => ({ results: [], success: true, meta: {} }),
        }),
      }),
    },
    KV: {
      get: async (key: string) => kvStore.get(key) ?? null,
      put: async (key: string, val: string) => {
        kvStore.set(key, val);
      },
      delete: async (key: string) => {
        kvStore.delete(key);
      },
    },
    BOARD_ROOM: {
      idFromName: (name: string) => name,
      get: () => ({
        fetch: async () => new Response("not-ws", { status: 426 }),
      }),
    },
    _kvStore: kvStore,
    ...overrides,
  };
}

describe("Hono API Worker & 30-day JWT auth checks", () => {
  it("returns 200 OK on GET /api/health", async () => {
    const res = await app.request("/api/health", {}, createMockEnv() as never);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; app: string; services: { d1: string } };
    expect(body.ok).toBe(true);
    expect(body.app).toBe("Arcdraw");
    expect(body.services.d1).toBe("ok");
  });

  it("blocks unauthenticated board access with 401 and removes demo auth endpoints", async () => {
    const env = createMockEnv();
    const unauth = await app.request("/api/boards", {}, env as never);
    expect(unauth.status).toBe(401);

    const demoPost = await app.request("/api/auth/demo-login", { method: "POST" }, env as never);
    expect(demoPost.status).toBe(404);

    const switchPost = await app.request("/api/auth/switch-user", { method: "POST" }, env as never);
    expect(switchPost.status).toBe(404);

    const wsReject = await app.request("/ws/board/test-room", {}, env as never);
    expect(wsReject.status).toBe(426);
  });

  it("hashes passwords and signs/verifies 30-day HS256 JWTs with tamper & expiry checks", async () => {
    const hash = await hashPassword("secret-pass-123");
    expect(hash.startsWith("pbkdf2$")).toBe(true);
    expect(await verifyPassword("secret-pass-123", hash)).toBe(true);
    expect(await verifyPassword("wrong-pass", hash)).toBe(false);

    const secret = "unit-test-hmac-secret-at-least-32-chars";
    const { token, payload } = await signJwt(
      { sub: "user-123", jti: "jti-1", email: "builder@arcdraw.app", name: "Builder" },
      secret,
    );

    expect(SESSION_TTL_SECONDS).toBe(2592000);
    expect(payload.exp - payload.iat).toBe(2592000);

    const verified = await verifyJwt(token, secret);
    expect(verified?.sub).toBe("user-123");
    expect(verified?.jti).toBe("jti-1");

    const wrongSecret = await verifyJwt(token, "wrong-secret-key-at-least-32-characters");
    expect(wrongSecret).toBeNull();

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.tamperedSig`;
    expect(await verifyJwt(tampered, secret)).toBeNull();

    const expired = await signJwt(
      { sub: "user-123", jti: "jti-exp", email: "builder@arcdraw.app", name: "Builder" },
      secret,
      -60,
    );
    expect(await verifyJwt(expired.token, secret)).toBeNull();
  });

  it("rejects revoked JWTs via KV blocklist and excludes demo from /api/auth/providers", async () => {
    const env = createMockEnv();
    const { token, payload } = await signJwt(
      { sub: "user-123", jti: "jti-revoked", email: "builder@arcdraw.app", name: "Builder" },
      env.AUTH_SECRET,
    );
    env._kvStore.set(`revoked:${payload.jti}`, "1");

    const meRes = await app.request(
      "/api/auth/me",
      { headers: { Authorization: `Bearer ${token}` } },
      env as never,
    );
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { session: unknown; user: unknown };
    expect(meBody.session).toBeNull();
    expect(meBody.user).toBeNull();

    const provRes = await app.request("/api/auth/providers", {}, env as never);
    expect(provRes.status).toBe(200);
    const provBody = (await provRes.json()) as Record<string, unknown>;
    expect("demo" in provBody).toBe(false);
    expect(typeof provBody.google).toBe("boolean");
    expect(typeof provBody.github).toBe("boolean");
    expect(typeof provBody.email).toBe("boolean");
  });

  it("requires authentication on PATCH /api/auth/me and PATCH /api/workspaces/:id", async () => {
    const env = createMockEnv();
    const profilePatch = await app.request(
      "/api/auth/me",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated Name" }),
      },
      env as never,
    );
    expect(profilePatch.status).toBe(401);

    const wsPatch = await app.request(
      "/api/workspaces/ws-1",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Renamed Workspace" }),
      },
      env as never,
    );
    expect(wsPatch.status).toBe(401);
  });

  it("reports multi-provider flags on GET /api/ai/providers and returns 503 for unconfigured provider", async () => {
    const userRow = [
      "user-123",
      "builder@arcdraw.app",
      "Builder",
      "#EB9B16",
      0,
      null,
      1,
      null,
      null,
      "2026-01-01T00:00:00.000Z",
    ];
    const env = createMockEnv({
      DB: {
        prepare: () => ({
          first: async () => ({ 1: 1 }),
          all: async () => ({ results: [], success: true, meta: {} }),
          raw: async () => [userRow],
          run: async () => ({ results: [], success: true, meta: {} }),
          bind: () => ({
            first: async () => ({
              id: "user-123",
              email: "builder@arcdraw.app",
              name: "Builder",
              avatar_color: "#EB9B16",
              is_dummy: 0,
              password_hash: null,
              email_verified: 1,
              oauth_provider: null,
              oauth_subject: null,
              created_at: "2026-01-01T00:00:00.000Z",
            }),
            all: async () => ({ results: [], success: true, meta: {} }),
            raw: async () => [userRow],
            run: async () => ({ results: [], success: true, meta: {} }),
          }),
        }),
      },
    });
    const unauth = await app.request("/api/ai/providers", {}, env as never);
    expect(unauth.status).toBe(401);

    const { token } = await signJwt(
      { sub: "user-123", jti: "jti-ai-test", email: "builder@arcdraw.app", name: "Builder" },
      env.AUTH_SECRET,
    );

    const provRes = await app.request(
      "/api/ai/providers",
      { headers: { Authorization: `Bearer ${token}` } },
      env as never,
    );
    expect(provRes.status).toBe(200);
    const provBody = (await provRes.json()) as {
      providers: { auto: boolean; openai: boolean; anthropic: boolean; gemini: boolean };
    };
    expect(typeof provBody.providers.auto).toBe("boolean");
    expect(provBody.providers.openai).toBe(false);
    expect(provBody.providers.anthropic).toBe(false);

    const missingKeyRes = await app.request(
      "/api/ai/diagram",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prompt: "Authentication microservice flow",
          mode: "flowchart",
          provider: "openai",
        }),
      },
      env as never,
    );
    expect(missingKeyRes.status).toBe(503);
    const errBody = (await missingKeyRes.json()) as { error: string; message: string };
    expect(errBody.error).toBe("AI_NOT_CONFIGURED");
    expect(errBody.message.toLowerCase()).not.toContain("gemini");
  });
});
