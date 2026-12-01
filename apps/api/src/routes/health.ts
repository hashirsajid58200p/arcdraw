import { Hono } from "hono";
import { BRAND, type HealthResponse } from "@unamed/shared";
import type { AppEnv } from "../types.js";

export const healthRoute = new Hono<AppEnv>();

healthRoute.get("/", async (c) => {
  let d1Status: "ok" | "error" = "ok";
  try {
    await c.env.DB.prepare("SELECT 1").first();
  } catch {
    d1Status = "error";
  }

  const payload: HealthResponse = {
    ok: d1Status === "ok",
    app: BRAND.name,
    environment: c.env.APP_ENV ?? "development",
    timestamp: new Date().toISOString(),
    services: {
      d1: d1Status,
      kv: c.env.KV ? "ok" : "unconfigured",
      durableObjects: c.env.BOARD_ROOM ? "ok" : "unconfigured",
    },
  };

  return c.json(payload, d1Status === "ok" ? 200 : 503);
});
