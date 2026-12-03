import { DurableObject } from "cloudflare:workers";
import { desc, eq } from "drizzle-orm";
import {
  BRAND,
  DEFAULT_ROOM_POLICY,
  DEFAULT_SCENE_DATA,
  shouldDiscardRemoteElement,
  type CanvasElement,
  type CollaboratorPresence,
  type RoomChatMessage,
  type RoomPolicy,
  type RoomRole,
  type SceneData,
  type ScenePageMeta,
  type TimerSyncState,
  WsClientMessageSchema,
  type WsServerMessage,
} from "@unamed/shared";
import { createDb } from "../db/index";
import { boardSnapshots, boards } from "../db/schema";
import type { EnvBindings } from "../types";

interface SocketAttachment {
  clientId: string;
  userId: string;
  name: string;
  username: string | null;
  color: string;
  avatarUrl: string | null;
  role: RoomRole;
  readOnly: boolean;
  viaShareLink: boolean;
  inVoice: boolean;
  isMuted: boolean;
  isSpeaking: boolean;
  listenOnly: boolean;
  joinedAt: number;
  selectedElementIds: string[];
  followingClientId: string | null;
}

const PERSIST_ALARM_DELAY_MS = 5000;
const MAX_CHAT_HISTORY = 200;

/**
 * Durable Object coordinating real-time multiplayer state per board/room.
 * Uses SQLite-backed DO storage + WebSocket Hibernation API + Alarm-throttled D1 flushes.
 * Powers real-time canvas sync, room chat, host lock/permissions, and WebRTC audio signaling.
 */
export class BoardRoomDO extends DurableObject<EnvBindings> {
  private sqlInitialized = false;

  private ensureSql() {
    if (this.sqlInitialized) return;
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS room_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS room_elements (
        id TEXT PRIMARY KEY,
        version INTEGER NOT NULL,
        version_nonce INTEGER NOT NULL,
        data TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS room_chat (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    this.sqlInitialized = true;
  }

  private getMeta(key: string): string | null {
    this.ensureSql();
    const rows = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM room_meta WHERE key = ?", key)
      .toArray();
    return rows[0]?.value ?? null;
  }

  private setMeta(key: string, value: string) {
    this.ensureSql();
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_meta (key, value) VALUES (?, ?)",
      key,
      value,
    );
  }

  private getBoardId(): string {
    return this.getMeta("boardId") ?? "unknown";
  }

  private getRevision(): number {
    return Number(this.getMeta("revision") ?? "0");
  }

  private bumpRevision(): number {
    const next = this.getRevision() + 1;
    this.setMeta("revision", String(next));
    return next;
  }

  private loadPolicy(): RoomPolicy {
    const raw = this.getMeta("policy");
    if (!raw) return { ...DEFAULT_ROOM_POLICY };
    try {
      return { ...DEFAULT_ROOM_POLICY, ...(JSON.parse(raw) as Partial<RoomPolicy>) };
    } catch {
      return { ...DEFAULT_ROOM_POLICY };
    }
  }

  private savePolicy(policy: RoomPolicy) {
    this.setMeta("policy", JSON.stringify(policy));
  }

  private computeEffectiveReadOnly(att: Pick<SocketAttachment, "role">, policy: RoomPolicy): boolean {
    if (att.role === "host") return false;
    if (att.role === "viewer") return true;
    return policy.locked;
  }

  private loadChatHistory(): RoomChatMessage[] {
    this.ensureSql();
    const rows = this.ctx.storage.sql
      .exec<{ data: string }>(
        "SELECT data FROM room_chat ORDER BY created_at ASC LIMIT ?",
        MAX_CHAT_HISTORY,
      )
      .toArray();
    const out: RoomChatMessage[] = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(r.data) as RoomChatMessage);
      } catch {
        // Skip corrupt row
      }
    }
    return out;
  }

  private appendChatMessage(message: RoomChatMessage) {
    this.ensureSql();
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_chat (id, data, created_at) VALUES (?, ?, ?)",
      message.id,
      JSON.stringify(message),
      message.createdAt,
    );
    this.ctx.storage.sql.exec(
      `DELETE FROM room_chat WHERE id NOT IN (
        SELECT id FROM room_chat ORDER BY created_at DESC LIMIT ?
      )`,
      MAX_CHAT_HISTORY,
    );
  }

  private toggleChatReaction(
    messageId: string,
    emoji: string,
    actorId: string,
  ): Record<string, string[]> | null {
    this.ensureSql();
    const row = this.ctx.storage.sql
      .exec<{ data: string }>("SELECT data FROM room_chat WHERE id = ?", messageId)
      .toArray()[0];
    if (!row) return null;
    try {
      const msg = JSON.parse(row.data) as RoomChatMessage;
      const reactions = { ...(msg.reactions ?? {}) };
      const existing = new Set(reactions[emoji] ?? []);
      if (existing.has(actorId)) {
        existing.delete(actorId);
      } else {
        existing.add(actorId);
      }
      if (existing.size === 0) {
        delete reactions[emoji];
      } else {
        reactions[emoji] = Array.from(existing);
      }
      const nextMsg: RoomChatMessage = { ...msg, reactions };
      this.ctx.storage.sql.exec(
        "UPDATE room_chat SET data = ? WHERE id = ?",
        JSON.stringify(nextMsg),
        messageId,
      );
      return reactions;
    } catch {
      return null;
    }
  }

  private async ensureHydratedFromD1(boardId: string) {
    if (this.getMeta("hydrated") === "1") return;
    this.setMeta("boardId", boardId);

    const existingCount =
      this.ctx.storage.sql
        .exec<{ cnt: number }>("SELECT COUNT(*) as cnt FROM room_elements")
        .toArray()[0]?.cnt ?? 0;

    if (existingCount === 0 && this.env.DB && !boardId.startsWith("live-") && boardId !== "sandbox") {
      try {
        const db = createDb(this.env.DB);
        const latest = await db
          .select()
          .from(boardSnapshots)
          .where(eq(boardSnapshots.boardId, boardId))
          .orderBy(desc(boardSnapshots.version))
          .limit(1)
          .get();

        if (latest) {
          const parsed = JSON.parse(latest.sceneJson) as SceneData;
          if (Array.isArray(parsed.pages) && parsed.pages.length > 0) {
            this.setMeta("pages", JSON.stringify(parsed.pages));
          }
          for (const el of parsed.elements ?? []) {
            this.ctx.storage.sql.exec(
              "INSERT OR IGNORE INTO room_elements (id, version, version_nonce, data) VALUES (?, ?, ?, ?)",
              el.id,
              el.version,
              el.versionNonce,
              JSON.stringify(el),
            );
          }
        }
      } catch {
        // Proceed with empty room if D1 row is absent
      }
    }

    this.setMeta("hydrated", "1");
  }

  private loadPages(): ScenePageMeta[] {
    const raw = this.getMeta("pages");
    if (!raw) return [{ id: "page-1", name: "Page 1" }];
    try {
      const parsed = JSON.parse(raw) as ScenePageMeta[];
      return Array.isArray(parsed) && parsed.length > 0
        ? parsed
        : [{ id: "page-1", name: "Page 1" }];
    } catch {
      return [{ id: "page-1", name: "Page 1" }];
    }
  }

  private loadTimer(): TimerSyncState {
    const raw = this.getMeta("timer");
    if (!raw) {
      return { status: "idle", durationSec: 300, remainingSec: 300, endsAt: null, startedBy: null };
    }
    try {
      return JSON.parse(raw) as TimerSyncState;
    } catch {
      return { status: "idle", durationSec: 300, remainingSec: 300, endsAt: null, startedBy: null };
    }
  }

  private loadElements(): CanvasElement[] {
    this.ensureSql();
    const rows = this.ctx.storage.sql
      .exec<{ data: string }>("SELECT data FROM room_elements")
      .toArray();
    return rows.map((row) => JSON.parse(row.data) as CanvasElement);
  }

  private upsertElements(incoming: CanvasElement[]): CanvasElement[] {
    this.ensureSql();
    const accepted: CanvasElement[] = [];

    for (const el of incoming) {
      const existingRow = this.ctx.storage.sql
        .exec<{ data: string }>("SELECT data FROM room_elements WHERE id = ?", el.id)
        .toArray()[0];

      const existing = existingRow ? (JSON.parse(existingRow.data) as CanvasElement) : undefined;
      if (!shouldDiscardRemoteElement(existing, el)) {
        this.ctx.storage.sql.exec(
          "INSERT OR REPLACE INTO room_elements (id, version, version_nonce, data) VALUES (?, ?, ?, ?)",
          el.id,
          el.version,
          el.versionNonce,
          JSON.stringify(el),
        );
        accepted.push(el);
      }
    }

    return accepted;
  }

  private async scheduleD1Flush() {
    const boardId = this.getBoardId();
    if (boardId === "sandbox" || boardId.startsWith("live-")) return;
    this.setMeta("dirty", "1");
    const existingAlarm = await this.ctx.storage.getAlarm();
    if (!existingAlarm) {
      await this.ctx.storage.setAlarm(Date.now() + PERSIST_ALARM_DELAY_MS);
    }
  }

  override async alarm(): Promise<void> {
    if (this.getMeta("dirty") !== "1" || !this.env.DB) return;
    const boardId = this.getBoardId();
    if (boardId === "sandbox" || boardId.startsWith("live-")) {
      this.setMeta("dirty", "0");
      return;
    }
    const elements = this.loadElements();

    try {
      const db = createDb(this.env.DB);
      const board = await db.select().from(boards).where(eq(boards.id, boardId)).get();
      if (!board) {
        this.setMeta("dirty", "0");
        return;
      }

      const latest = await db
        .select()
        .from(boardSnapshots)
        .where(eq(boardSnapshots.boardId, boardId))
        .orderBy(desc(boardSnapshots.version))
        .limit(1)
        .get();

      const baseScene: SceneData = latest
        ? (JSON.parse(latest.sceneJson) as SceneData)
        : DEFAULT_SCENE_DATA;
      const nextScene: SceneData = {
        ...baseScene,
        pages: this.loadPages(),
        elements,
      };
      const sceneJson = JSON.stringify(nextScene);
      const now = new Date().toISOString();
      const activeCount = elements.filter((el) => !el.isDeleted).length;

      if (latest && latest.label === null) {
        await db
          .update(boardSnapshots)
          .set({ sceneJson, createdAt: now })
          .where(eq(boardSnapshots.id, latest.id));
      } else {
        await db.insert(boardSnapshots).values({
          id: `snap-${crypto.randomUUID()}`,
          boardId,
          version: (latest?.version ?? 0) + 1,
          sceneJson,
          createdBy: board.createdBy,
          label: null,
          createdAt: now,
        });
      }

      await db
        .update(boards)
        .set({ elementCount: activeCount, updatedAt: now })
        .where(eq(boards.id, boardId));

      this.setMeta("dirty", "0");
    } catch {
      await this.ctx.storage.setAlarm(Date.now() + PERSIST_ALARM_DELAY_MS * 2);
    }
  }

  private getCollaborators(excludeWs?: WebSocket): CollaboratorPresence[] {
    const list: CollaboratorPresence[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs) continue;
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      list.push({
        clientId: att.clientId,
        userId: att.userId,
        name: att.name,
        username: att.username ?? null,
        avatarUrl: att.avatarUrl,
        color: att.color,
        role: att.role ?? (att.readOnly ? "viewer" : "editor"),
        inVoice: Boolean(att.inVoice),
        isMuted: att.isMuted ?? true,
        isSpeaking: Boolean(att.isSpeaking),
        listenOnly: Boolean(att.listenOnly),
        selectedElementIds: att.selectedElementIds ?? [],
        followingClientId: att.followingClientId ?? null,
      });
    }
    return list;
  }

  private findSocketByClientId(clientId: string): WebSocket | null {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att?.clientId === clientId) return ws;
    }
    return null;
  }

  private hasActiveHost(excludeWs?: WebSocket): boolean {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs) continue;
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att?.role === "host") return true;
    }
    return false;
  }

  private ensureHostAfterLeave(leavingWs: WebSocket) {
    if (this.hasActiveHost(leavingWs)) return;

    const candidates: Array<{ ws: WebSocket; att: SocketAttachment }> = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === leavingWs) continue;
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att) candidates.push({ ws, att });
    }
    if (candidates.length === 0) return;

    candidates.sort((a, b) => {
      const rank = (r: RoomRole) => (r === "host" ? 0 : r === "editor" ? 1 : 2);
      const diff = rank(a.att.role) - rank(b.att.role);
      if (diff !== 0) return diff;
      return (a.att.joinedAt ?? 0) - (b.att.joinedAt ?? 0);
    });

    const promoted = candidates[0]!;
    promoted.att.role = "host";
    promoted.att.readOnly = false;
    promoted.ws.serializeAttachment(promoted.att);
    this.send(promoted.ws, {
      type: "role-updated",
      role: "host",
      readOnly: false,
      reason: "Previous host left — you are now the room host.",
    });
  }

  private send(ws: WebSocket, msg: WsServerMessage) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Closed socket cleaned up on close
    }
  }

  private broadcast(msg: WsServerMessage, excludeWs?: WebSocket) {
    const payload = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs) continue;
      try {
        ws.send(payload);
      } catch {
        // Ignore stale socket
      }
    }
  }

  private broadcastPolicyToAll(policy: RoomPolicy) {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (!att) continue;
      const effectiveReadOnly = this.computeEffectiveReadOnly(att, policy);
      att.readOnly = effectiveReadOnly;
      if (!policy.allowGuestVoice && att.role !== "host" && att.inVoice) {
        att.inVoice = false;
        att.isMuted = true;
        att.isSpeaking = false;
        att.listenOnly = false;
      }
      ws.serializeAttachment(att);
      this.send(ws, {
        type: "room-policy",
        policy,
        effectiveReadOnly,
      });
    }
    this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
  }

  override async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Internal control webhook called by Hono API when ShareDialog updates board accessLevel
    if (url.pathname === "/internal/share-policy" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as {
        accessLevel?: "private" | "link_view" | "link_edit";
      };
      const policy = this.loadPolicy();
      for (const ws of this.ctx.getWebSockets()) {
        const att = ws.deserializeAttachment() as SocketAttachment | null;
        if (!att || !att.viaShareLink) continue;

        if (body.accessLevel === "private") {
          this.send(ws, {
            type: "kicked",
            reason: "Share link was revoked by the board owner.",
          });
          try {
            ws.close(4003, "Share link revoked");
          } catch {
            // Ignore
          }
        } else if (body.accessLevel === "link_view") {
          att.role = "viewer";
          att.readOnly = true;
          ws.serializeAttachment(att);
          this.send(ws, {
            type: "role-updated",
            role: "viewer",
            readOnly: true,
            reason: "Share link changed to View Only.",
          });
        } else if (body.accessLevel === "link_edit") {
          att.role = "editor";
          att.readOnly = this.computeEffectiveReadOnly(att, policy);
          ws.serializeAttachment(att);
          this.send(ws, {
            type: "role-updated",
            role: "editor",
            readOnly: att.readOnly,
            reason: "Share link upgraded to Live Edit.",
          });
        }
      }
      this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
      return Response.json({ ok: true });
    }

    const boardId = url.searchParams.get("boardId") ?? "default";
    await this.ensureHydratedFromD1(boardId);

    if (request.headers.get("Upgrade") !== "websocket") {
      return Response.json({
        boardId: this.getBoardId(),
        revision: this.getRevision(),
        collaborators: this.getCollaborators().length,
        policy: this.loadPolicy(),
      });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

    const policy = this.loadPolicy();
    const isOwnerParam = url.searchParams.get("isOwner") === "true";
    const viaShareLink = url.searchParams.get("viaShareLink") === "true";
    const explicitReadOnly =
      url.searchParams.get("readOnly") === "true" || url.searchParams.get("mode") === "view";

    let assignedRole: RoomRole;
    if (isOwnerParam) {
      assignedRole = "host";
    } else if (explicitReadOnly) {
      assignedRole = "viewer";
    } else if (!viaShareLink && !this.hasActiveHost()) {
      assignedRole = "host";
    } else {
      assignedRole = viaShareLink ? "editor" : policy.defaultGuestRole;
    }

    const clientId = crypto.randomUUID();
    const effectiveReadOnly = this.computeEffectiveReadOnly({ role: assignedRole }, policy);

    const rawAvatar = url.searchParams.get("avatarUrl")?.trim() ?? null;
    const safeAvatarUrl =
      rawAvatar && (rawAvatar.startsWith("/avatars/") || rawAvatar.startsWith("https://"))
        ? rawAvatar
        : null;
    const rawUsername = url.searchParams.get("username")?.trim() || null;

    const initialAttachment: SocketAttachment = {
      clientId,
      userId: url.searchParams.get("userId") ?? "anonymous",
      name: url.searchParams.get("name") ?? "Guest",
      username: rawUsername,
      color: url.searchParams.get("color") ?? BRAND.avatarPalette[0],
      avatarUrl: safeAvatarUrl,
      role: assignedRole,
      readOnly: effectiveReadOnly,
      viaShareLink,
      inVoice: false,
      isMuted: true,
      isSpeaking: false,
      listenOnly: false,
      joinedAt: Date.now(),
      selectedElementIds: [],
      followingClientId: null,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(initialAttachment);

    this.send(server, {
      type: "room-init",
      clientId,
      boardId: this.getBoardId(),
      revision: this.getRevision(),
      readOnly: effectiveReadOnly,
      role: assignedRole,
      policy,
      elements: this.loadElements(),
      collaborators: this.getCollaborators(),
      pages: this.loadPages(),
      timer: this.loadTimer(),
      chatHistory: this.loadChatHistory(),
    });

    this.broadcast(
      {
        type: "presence",
        collaborators: this.getCollaborators(),
      },
      server,
    );

    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== "string") return;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      this.send(ws, { type: "error", code: "INVALID_JSON", message: "Malformed JSON message" });
      return;
    }

    const result = WsClientMessageSchema.safeParse(parsedJson);
    if (!result.success) {
      this.send(ws, {
        type: "error",
        code: "INVALID_MESSAGE",
        message: result.error.issues[0]?.message ?? "Invalid protocol payload",
      });
      return;
    }

    const msg = result.data;
    const attachment = (ws.deserializeAttachment() as SocketAttachment | null) ?? {
      clientId: crypto.randomUUID(),
      userId: "anonymous",
      name: "Guest",
      username: null,
      color: BRAND.avatarPalette[0],
      avatarUrl: null,
      role: "editor" as RoomRole,
      readOnly: false,
      viaShareLink: false,
      inVoice: false,
      isMuted: true,
      isSpeaking: false,
      listenOnly: false,
      joinedAt: Date.now(),
      selectedElementIds: [],
      followingClientId: null,
    };
    const policy = this.loadPolicy();
    const effectiveReadOnly = this.computeEffectiveReadOnly(attachment, policy);

    switch (msg.type) {
      case "join": {
        attachment.userId = msg.user.userId;
        attachment.name = msg.user.name;
        attachment.color = msg.user.color;
        attachment.avatarUrl = msg.user.avatarUrl;
        ws.serializeAttachment(attachment);
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "cursor": {
        if (msg.selectedElementIds) {
          attachment.selectedElementIds = msg.selectedElementIds;
          ws.serializeAttachment(attachment);
        }
        this.broadcast(
          {
            type: "cursor",
            clientId: attachment.clientId,
            cursor: msg.cursor,
            selectedElementIds: msg.selectedElementIds,
          },
          ws,
        );
        break;
      }

      case "scene-delta": {
        if (effectiveReadOnly) {
          this.send(ws, {
            type: "error",
            code: "READ_ONLY",
            message: policy.locked
              ? "Canvas is locked by the room host."
              : "View-only access cannot edit this board.",
          });
          return;
        }
        const accepted = this.upsertElements(msg.elements);
        const revision = accepted.length > 0 ? this.bumpRevision() : this.getRevision();
        this.send(ws, { type: "ack", seq: msg.seq, revision });
        if (accepted.length > 0) {
          await this.scheduleD1Flush();
          this.broadcast(
            {
              type: "scene-delta",
              senderClientId: attachment.clientId,
              revision,
              elements: accepted,
            },
            ws,
          );
        }
        break;
      }

      case "scene-request-sync": {
        this.send(ws, {
          type: "room-init",
          clientId: attachment.clientId,
          boardId: this.getBoardId(),
          revision: this.getRevision(),
          readOnly: effectiveReadOnly,
          role: attachment.role,
          policy,
          elements: this.loadElements(),
          collaborators: this.getCollaborators(),
          pages: this.loadPages(),
          timer: this.loadTimer(),
          chatHistory: this.loadChatHistory(),
        });
        break;
      }

      case "follow-user": {
        attachment.followingClientId = msg.targetClientId;
        ws.serializeAttachment(attachment);
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "viewport": {
        this.broadcast(
          {
            type: "viewport",
            clientId: attachment.clientId,
            scrollX: msg.scrollX,
            scrollY: msg.scrollY,
            zoom: msg.zoom,
          },
          ws,
        );
        break;
      }

      case "laser": {
        this.broadcast(
          {
            type: "laser",
            clientId: attachment.clientId,
            points: msg.points,
          },
          ws,
        );
        break;
      }

      case "timer-sync": {
        if (effectiveReadOnly) return;
        this.setMeta("timer", JSON.stringify(msg.timer));
        this.broadcast({ type: "timer-sync", timer: msg.timer }, ws);
        break;
      }

      case "spotlight": {
        this.broadcast(
          {
            type: "spotlight",
            clientId: attachment.clientId,
            presenterName: attachment.name,
            active: msg.active,
            scrollX: msg.scrollX,
            scrollY: msg.scrollY,
            zoom: msg.zoom,
          },
          ws,
        );
        break;
      }

      case "pages-update": {
        if (effectiveReadOnly) return;
        this.setMeta("pages", JSON.stringify(msg.pages));
        await this.scheduleD1Flush();
        this.broadcast(
          {
            type: "pages-update",
            senderClientId: attachment.clientId,
            pages: msg.pages,
          },
          ws,
        );
        break;
      }

      case "comment-event": {
        this.broadcast(
          {
            type: "comment-event",
            senderClientId: attachment.clientId,
            action: msg.action,
            commentId: msg.commentId,
          },
          ws,
        );
        break;
      }

      case "chat-send": {
        if (!policy.allowGuestChat && attachment.role !== "host") {
          this.send(ws, {
            type: "error",
            code: "CHAT_DISABLED",
            message: "Room chat is currently muted by the host.",
          });
          return;
        }
        const trimmed = msg.text.trim();
        if (!trimmed) return;
        const chatMsg: RoomChatMessage = {
          id: `chat-${crypto.randomUUID()}`,
          senderClientId: attachment.clientId,
          userId: attachment.userId,
          name: attachment.name,
          username: attachment.username ?? null,
          avatarUrl: attachment.avatarUrl ?? null,
          color: attachment.color,
          text: trimmed,
          elementRefId: msg.elementRefId ?? null,
          elementRefLabel: msg.elementRefLabel ?? null,
          reactions: {},
          createdAt: new Date().toISOString(),
        };
        this.appendChatMessage(chatMsg);
        this.broadcast({ type: "chat-message", message: chatMsg });
        break;
      }

      case "chat-react": {
        const nextReactions = this.toggleChatReaction(
          msg.messageId,
          msg.emoji,
          attachment.userId || attachment.clientId,
        );
        if (nextReactions) {
          this.broadcast({
            type: "chat-reaction",
            messageId: msg.messageId,
            reactions: nextReactions,
          });
        }
        break;
      }

      case "chat-typing": {
        this.broadcast(
          {
            type: "chat-typing",
            clientId: attachment.clientId,
            name: attachment.name,
            isTyping: msg.isTyping,
          },
          ws,
        );
        break;
      }

      case "room-policy-update": {
        if (attachment.role !== "host") {
          this.send(ws, {
            type: "error",
            code: "FORBIDDEN",
            message: "Only the room host can update room lock or permissions.",
          });
          return;
        }
        const nextPolicy: RoomPolicy = {
          ...policy,
          ...(msg.locked !== undefined
            ? { locked: msg.locked, lockedByName: msg.locked ? attachment.name : null }
            : {}),
          ...(msg.allowGuestVoice !== undefined ? { allowGuestVoice: msg.allowGuestVoice } : {}),
          ...(msg.allowGuestChat !== undefined ? { allowGuestChat: msg.allowGuestChat } : {}),
          ...(msg.defaultGuestRole !== undefined
            ? { defaultGuestRole: msg.defaultGuestRole }
            : {}),
        };
        this.savePolicy(nextPolicy);
        this.broadcastPolicyToAll(nextPolicy);
        break;
      }

      case "member-role-update": {
        if (attachment.role !== "host") {
          this.send(ws, {
            type: "error",
            code: "FORBIDDEN",
            message: "Only the room host can manage participant roles.",
          });
          return;
        }
        const targetWs = this.findSocketByClientId(msg.targetClientId);
        if (!targetWs || targetWs === ws) return;
        const targetAtt = targetWs.deserializeAttachment() as SocketAttachment | null;
        if (!targetAtt || targetAtt.role === "host") return;

        if (msg.kick) {
          this.send(targetWs, {
            type: "kicked",
            reason: `Removed from room by ${attachment.name}.`,
          });
          try {
            targetWs.close(4003, "Removed by host");
          } catch {
            // Ignore
          }
          this.broadcast({
            type: "presence",
            collaborators: this.getCollaborators(targetWs),
          });
          return;
        }

        if (msg.role) {
          targetAtt.role = msg.role;
          targetAtt.readOnly = this.computeEffectiveReadOnly(targetAtt, policy);
        }
        if (msg.forceMute) {
          targetAtt.isMuted = true;
          targetAtt.isSpeaking = false;
        }
        targetWs.serializeAttachment(targetAtt);

        this.send(targetWs, {
          type: "role-updated",
          role: targetAtt.role,
          readOnly: targetAtt.readOnly,
          forceMute: msg.forceMute || undefined,
          reason: msg.forceMute
            ? `Your microphone was muted by ${attachment.name}.`
            : msg.role === "editor"
              ? `${attachment.name} granted you Edit access.`
              : `${attachment.name} switched you to View Only.`,
        });
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "voice-join": {
        if (!policy.allowGuestVoice && attachment.role !== "host") {
          this.send(ws, {
            type: "error",
            code: "VOICE_DISABLED",
            message: "Voice huddle is currently disabled for guests by the host.",
          });
          return;
        }
        attachment.inVoice = true;
        attachment.isMuted = msg.listenOnly ? true : msg.muted;
        attachment.listenOnly = msg.listenOnly;
        attachment.isSpeaking = false;
        ws.serializeAttachment(attachment);
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "voice-leave": {
        attachment.inVoice = false;
        attachment.isMuted = true;
        attachment.isSpeaking = false;
        attachment.listenOnly = false;
        ws.serializeAttachment(attachment);
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "voice-state": {
        attachment.isMuted = msg.muted;
        attachment.isSpeaking = msg.muted ? false : msg.speaking;
        if (msg.listenOnly !== undefined) {
          attachment.listenOnly = msg.listenOnly;
        }
        ws.serializeAttachment(attachment);
        this.broadcast({ type: "presence", collaborators: this.getCollaborators() });
        break;
      }

      case "voice-signal": {
        const targetWs = this.findSocketByClientId(msg.targetClientId);
        if (!targetWs || targetWs === ws) return;
        this.send(targetWs, {
          type: "voice-signal",
          fromClientId: attachment.clientId,
          signalType: msg.signalType,
          payload: msg.payload,
        });
        break;
      }

      case "ping": {
        this.send(ws, { type: "pong", ts: msg.ts });
        break;
      }
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    this.ensureHostAfterLeave(ws);
    try {
      ws.close();
    } catch {
      // Ignore
    }
    this.broadcast({ type: "presence", collaborators: this.getCollaborators(ws) }, ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    this.ensureHostAfterLeave(ws);
    try {
      ws.close();
    } catch {
      // Ignore
    }
    this.broadcast({ type: "presence", collaborators: this.getCollaborators(ws) }, ws);
  }
}
