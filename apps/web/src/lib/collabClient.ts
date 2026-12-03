import {
  DEFAULT_ROOM_POLICY,
  reconcileElements,
  WsServerMessageSchema,
  type CanvasElement,
  type CollaboratorPresence,
  type RoomPolicy,
  type ScenePageMeta,
  type TimerSyncState,
  type WsClientMessage,
} from "@unamed/shared";
import { useCanvasStore } from "@/stores/canvasStore";
import { useCollabStore } from "@/stores/collabStore";
import { useViewportStore } from "@/stores/viewportStore";
import { localDraftCache } from "./draftCache";

const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL ??
  (typeof window !== "undefined"
    ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`
    : "ws://localhost:8787");

export type SyncStatus = "local" | "saved" | "syncing" | "offline" | "connecting";

export interface CollabClientOptions {
  boardId: string;
  userId: string;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
  color: string;
  shareToken?: string | null;
  mode?: "view" | "edit" | null;
  onStatusChange?: (status: SyncStatus) => void;
  onErrorNotice?: (msg: string) => void;
  onInfoNotice?: (msg: string) => void;
  onPresenceChange?: (collaborators: CollaboratorPresence[]) => void;
  onVoiceSignal?: (fromClientId: string, signalType: "offer" | "answer" | "ice", payload: unknown) => void;
  onHostForceMute?: () => void;
  onKicked?: (reason: string) => void;
}

export class CollabClient {
  private socket: WebSocket | null = null;
  private closedManually = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private lastCursorSentAt = 0;
  private lastSentVersions = new Map<string, number>();

  constructor(private readonly options: CollabClientOptions) {}

  connect() {
    this.closedManually = false;
    this.openSocket();
  }

  private openSocket() {
    if (this.closedManually) return;
    this.options.onStatusChange?.("connecting");

    const qs = new URLSearchParams({
      userId: this.options.userId,
      name: this.options.name,
      color: this.options.color,
    });
    if (this.options.username) {
      qs.set("username", this.options.username);
    }
    if (this.options.avatarUrl) {
      qs.set("avatarUrl", this.options.avatarUrl);
    }
    if (this.options.shareToken) {
      qs.set("token", this.options.shareToken);
    }
    if (this.options.mode === "view") {
      qs.set("mode", "view");
    }

    const ws = new WebSocket(
      `${WS_BASE}/ws/board/${encodeURIComponent(this.options.boardId)}?${qs.toString()}`,
    );

    ws.addEventListener("open", () => {
      this.reconnectAttempt = 0;
      useCollabStore.getState().setConnected(true);
      this.options.onStatusChange?.("saved");
    });

    ws.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      let raw: unknown;
      try {
        raw = JSON.parse(event.data);
      } catch {
        return;
      }
      const parsed = WsServerMessageSchema.safeParse(raw);
      if (!parsed.success) return;

      const msg = parsed.data;
      const collab = useCollabStore.getState();
      const canvas = useCanvasStore.getState();

      switch (msg.type) {
        case "room-init": {
          collab.setClientId(msg.clientId);
          collab.setLocalRole(msg.role ?? (msg.readOnly ? "viewer" : "editor"));
          collab.setRoomPolicy(msg.policy ?? { ...DEFAULT_ROOM_POLICY });
          collab.setCollaborators(msg.collaborators);
          collab.setChatHistory(msg.chatHistory ?? []);
          canvas.setBoardMeta({ boardId: msg.boardId, readOnly: msg.readOnly });
          if (msg.pages && msg.pages.length > 0) {
            canvas.setPages(msg.pages);
          }
          if (msg.timer) {
            collab.setTimer(msg.timer);
          }

          const merged = reconcileElements(canvas.elements, msg.elements);
          canvas.replaceElementsTransient(merged);
          for (const el of merged) {
            this.lastSentVersions.set(el.id, el.version);
          }

          const unsynced = merged.filter((localEl) => {
            const remoteEl = msg.elements.find((r) => r.id === localEl.id);
            return !remoteEl || localEl.version > remoteEl.version;
          });
          if (unsynced.length > 0 && !msg.readOnly) {
            this.sendDelta(unsynced);
          }
          this.options.onPresenceChange?.(msg.collaborators);
          break;
        }

        case "presence": {
          collab.setCollaborators(msg.collaborators);
          this.options.onPresenceChange?.(msg.collaborators);
          break;
        }

        case "cursor": {
          collab.updateCursor(msg.clientId, msg.cursor);
          if (msg.selectedElementIds) {
            collab.setCollaborators(
              collab.collaborators.map((c) =>
                c.clientId === msg.clientId
                  ? { ...c, selectedElementIds: msg.selectedElementIds! }
                  : c,
              ),
            );
          }
          break;
        }

        case "scene-delta": {
          const merged = reconcileElements(canvas.elements, msg.elements);
          canvas.replaceElementsTransient(merged);
          for (const el of msg.elements) {
            this.lastSentVersions.set(el.id, el.version);
          }
          void localDraftCache.saveDraft(this.options.boardId, merged);
          break;
        }

        case "ack": {
          this.options.onStatusChange?.("saved");
          break;
        }

        case "viewport": {
          if (collab.followingClientId === msg.clientId) {
            useViewportStore.getState().setViewport({
              scrollX: msg.scrollX,
              scrollY: msg.scrollY,
              zoom: msg.zoom,
            });
          }
          break;
        }

        case "spotlight": {
          collab.setSpotlightHostName(msg.active ? msg.presenterName : null);
          if (msg.active) {
            useViewportStore.getState().setViewport({
              scrollX: msg.scrollX,
              scrollY: msg.scrollY,
              zoom: msg.zoom,
            });
          }
          break;
        }

        case "laser": {
          collab.pushRemoteLaser(msg.clientId, msg.points);
          break;
        }

        case "timer-sync": {
          collab.setTimer(msg.timer);
          break;
        }

        case "pages-update": {
          canvas.setPages(msg.pages);
          break;
        }

        case "comment-event": {
          collab.bumpCommentVersion();
          break;
        }

        case "room-policy": {
          const prevLocked = collab.roomPolicy.locked;
          collab.setRoomPolicy(msg.policy);
          if (msg.effectiveReadOnly !== undefined) {
            canvas.setBoardMeta({ boardId: canvas.boardId, readOnly: msg.effectiveReadOnly });
          }
          if (msg.policy.locked !== prevLocked) {
            this.options.onInfoNotice?.(
              msg.policy.locked
                ? `Canvas locked by ${msg.policy.lockedByName ?? "Host"}`
                : "Canvas unlocked — editing enabled",
            );
          }
          break;
        }

        case "role-updated": {
          collab.setLocalRole(msg.role);
          canvas.setBoardMeta({ boardId: canvas.boardId, readOnly: msg.readOnly });
          if (msg.forceMute) {
            this.options.onHostForceMute?.();
          }
          if (msg.reason) {
            this.options.onInfoNotice?.(msg.reason);
          }
          break;
        }

        case "kicked": {
          this.closedManually = true;
          collab.setKickedReason(msg.reason);
          this.options.onKicked?.(msg.reason);
          break;
        }

        case "chat-message": {
          const isLocal = msg.message.senderClientId === collab.clientId;
          collab.appendChatMessage(msg.message, isLocal);
          collab.setTypingUser(msg.message.senderClientId, msg.message.name, false);
          break;
        }

        case "chat-reaction": {
          collab.updateChatReaction(msg.messageId, msg.reactions);
          break;
        }

        case "chat-typing": {
          collab.setTypingUser(msg.clientId, msg.name, msg.isTyping);
          break;
        }

        case "voice-signal": {
          this.options.onVoiceSignal?.(msg.fromClientId, msg.signalType, msg.payload);
          break;
        }

        case "error": {
          this.options.onErrorNotice?.(msg.message);
          break;
        }
      }
    });

    ws.addEventListener("close", () => {
      useCollabStore.getState().setConnected(false);
      this.options.onStatusChange?.("offline");
      if (!this.closedManually) {
        const delay = Math.min(15_000, 1000 * Math.pow(2, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = setTimeout(() => this.openSocket(), delay);
      }
    });

    this.socket = ws;
  }

  private send(msg: WsClientMessage) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  sendCursor(
    x: number,
    y: number,
    pointerDown: boolean,
    selectedElementIds?: string[],
    cursorChat?: string,
  ) {
    const now = performance.now();
    if (!cursorChat && now - this.lastCursorSentAt < 32) return;
    this.lastCursorSentAt = now;
    this.send({
      type: "cursor",
      cursor: { x, y, pointerDown, ...(cursorChat !== undefined ? { cursorChat } : {}) },
      selectedElementIds,
    });
  }

  sendViewport(scrollX: number, scrollY: number, zoom: number) {
    this.send({ type: "viewport", scrollX, scrollY, zoom });
  }

  sendSpotlight(active: boolean, scrollX: number, scrollY: number, zoom: number) {
    this.send({ type: "spotlight", active, scrollX, scrollY, zoom });
  }

  sendLaser(points: Array<{ x: number; y: number; ts: number }>) {
    this.send({ type: "laser", points });
  }

  sendTimerSync(timer: TimerSyncState) {
    this.send({ type: "timer-sync", timer });
  }

  sendPagesUpdate(pages: ScenePageMeta[]) {
    this.send({ type: "pages-update", pages });
  }

  sendCommentEvent(action: "created" | "updated" | "deleted", commentId: string) {
    this.send({ type: "comment-event", action, commentId });
  }

  sendFollowUser(targetClientId: string | null) {
    useCollabStore.getState().setFollowingClientId(targetClientId);
    this.send({ type: "follow-user", targetClientId });
  }

  followUser(targetClientId: string | null) {
    this.sendFollowUser(targetClientId);
  }

  sendChat(text: string, elementRef?: { id: string; label: string } | null) {
    return this.send({
      type: "chat-send",
      text,
      elementRefId: elementRef?.id ?? null,
      elementRefLabel: elementRef?.label ?? null,
    });
  }

  reactChat(messageId: string, emoji: string) {
    return this.send({ type: "chat-react", messageId, emoji });
  }

  sendTyping(isTyping: boolean) {
    return this.send({ type: "chat-typing", isTyping });
  }

  updateRoomPolicy(patch: Partial<Pick<RoomPolicy, "locked" | "allowGuestVoice" | "allowGuestChat" | "defaultGuestRole">>) {
    return this.send({
      type: "room-policy-update",
      ...patch,
    });
  }

  updateMemberRole(
    targetClientId: string,
    opts: { role?: "editor" | "viewer"; forceMute?: boolean; kick?: boolean },
  ) {
    return this.send({
      type: "member-role-update",
      targetClientId,
      ...opts,
    });
  }

  sendVoiceJoin(muted: boolean, listenOnly: boolean) {
    return this.send({ type: "voice-join", muted, listenOnly });
  }

  sendVoiceLeave() {
    return this.send({ type: "voice-leave" });
  }

  sendVoiceState(muted: boolean, speaking: boolean, listenOnly?: boolean) {
    return this.send({ type: "voice-state", muted, speaking, listenOnly });
  }

  sendVoiceSignal(
    targetClientId: string,
    signalType: "offer" | "answer" | "ice",
    payload: unknown,
  ) {
    return this.send({
      type: "voice-signal",
      targetClientId,
      signalType,
      payload,
    });
  }

  sendDelta(elements: CanvasElement[]) {
    const changed = elements.filter((el) => {
      const prevVersion = this.lastSentVersions.get(el.id);
      return prevVersion === undefined || el.version > prevVersion;
    });
    if (changed.length === 0) return;

    for (const el of changed) {
      this.lastSentVersions.set(el.id, el.version);
    }

    this.seq += 1;
    this.options.onStatusChange?.("syncing");
    const sent = this.send({
      type: "scene-delta",
      seq: this.seq,
      elements: changed,
    });
    if (!sent) {
      this.options.onStatusChange?.("offline");
    }
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    useCollabStore.getState().setConnected(false);
  }
}
