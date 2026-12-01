import type { ErrorHandler } from "hono";
import type { AppEnv } from "../types.js";

export const apiErrorHandler: ErrorHandler<AppEnv> = (err, c) => {
  console.error(`[API Error] ${c.req.method} ${c.req.path}:`, err);
  return c.json(
    {
      error: "INTERNAL_ERROR",
      message: err instanceof Error ? err.message : "Unexpected server error",
      requestId: c.get("requestId") ?? null,
    },
    500,
  );
};
