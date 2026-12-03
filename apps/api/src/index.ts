import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { apiCorsMiddleware } from "./middleware/cors";
import { authContextMiddleware } from "./middleware/authContext";
import { apiErrorHandler } from "./middleware/errorHandler";
import { createDb } from "./db/index";
import { boards } from "./db/schema";
import { healthRoute } from "./routes/health";
import { authRoute } from "./routes/auth";
import { workspacesRoute } from "./routes/workspaces";
import { foldersRoute } from "./routes/folders";
import { boardsRoute } from "./routes/boards";
import { shareRoute } from "./routes/share";
import { versionsRoute } from "./routes/versions";
import { librariesRoute } from "./routes/libraries";
import { aiRoute } from "./routes/ai";
import { assetsRoute } from "./routes/assets";
import { commentsRoute } from "./routes/comments";
import { profilesRoute } from "./routes/profiles";
import type { AppEnv } from "./types";

export { BoardRoomDO } from "./durable-objects/BoardRoomDO";

const app = new Hono<AppEnv>();

app.onError(apiErrorHandler);

app.use("/api/*", apiCorsMiddleware);
app.use("/api/*", authContextMiddleware);

app.route("/api/health", healthRoute);
app.route("/api/auth", authRoute);
app.route("/api/workspaces", workspacesRoute);
app.route("/api/folders", foldersRoute);
app.route("/api/boards", commentsRoute);
app.route("/api/boards", boardsRoute);
app.route("/api/share", shareRoute);
app.route("/api/versions", versionsRoute);
app.route("/api/libraries", librariesRoute);
app.route("/api/ai", aiRoute);
app.route("/api/assets", assetsRoute);
app.route("/api/profiles", profilesRoute);

// Real-time WebSocket upgrade routed to per-board Durable Object
app.get("/ws/board/:id", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") {
    return c.json({ error: "UPGRADE_REQUIRED", message: "Expected WebSocket upgrade" }, 426);
  }

  const boardId = c.req.param("id");
  const forwardUrl = new URL(c.req.url);
  forwardUrl.searchParams.set("boardId", boardId);

  const shareToken = forwardUrl.searchParams.get("token");
  if (shareToken) {
    const db = createDb(c.env.DB);
    const sharedBoard = await db.select().from(boards).where(eq(boards.shareToken, shareToken)).get();
    if (!sharedBoard || sharedBoard.id !== boardId || sharedBoard.accessLevel === "private") {
      return c.json({ error: "FORBIDDEN", message: "Invalid share token" }, 403);
    }
    forwardUrl.searchParams.set("viaShareLink", "true");
    forwardUrl.searchParams.set("readOnly", sharedBoard.accessLevel === "link_view" ? "true" : "false");
  } else if (!boardId.startsWith("live-") && boardId !== "sandbox" && c.env.DB) {
    try {
      const db = createDb(c.env.DB);
      const userIdParam = forwardUrl.searchParams.get("userId");
      if (userIdParam) {
        const boardRow = await db.select().from(boards).where(eq(boards.id, boardId)).get();
        if (boardRow && boardRow.createdBy === userIdParam) {
          forwardUrl.searchParams.set("isOwner", "true");
        }
      }
    } catch {
      // Fallback to DO default host assignment
    }
  }

  const id = c.env.BOARD_ROOM.idFromName(boardId);
  const stub = c.env.BOARD_ROOM.get(id);
  return stub.fetch(new Request(forwardUrl.toString(), c.req.raw));
});

app.all("/api/*", (c) => {
  return c.json({ error: "NOT_FOUND", message: "API route not found" }, 404);
});

// Serve Next.js static export via Workers Static Assets binding
app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
