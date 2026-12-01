import {
  type WsClientMessage,
  type WsServerMessage,
  WsServerMessageSchema,
} from "@unamed/shared";

const WS_BASE =
  process.env.NEXT_PUBLIC_WS_URL ??
  (typeof window !== "undefined"
    ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`
    : "ws://localhost:8787");

export type WsMessageListener = (msg: WsServerMessage) => void;

export class BoardWsClient {
  private socket: WebSocket | null = null;
  private listeners = new Set<WsMessageListener>();

  connect(boardId: string, params?: { userId?: string; name?: string; color?: string }) {
    this.disconnect();
    const qs = new URLSearchParams();
    if (params?.userId) qs.set("userId", params.userId);
    if (params?.name) qs.set("name", params.name);
    if (params?.color) qs.set("color", params.color);

    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    const ws = new WebSocket(`${WS_BASE}/ws/board/${encodeURIComponent(boardId)}${suffix}`);

    ws.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      try {
        const parsed = WsServerMessageSchema.safeParse(JSON.parse(event.data));
        if (parsed.success) {
          this.listeners.forEach((fn) => fn(parsed.data));
        }
      } catch {
        // Ignore malformed server payload
      }
    });

    this.socket = ws;
    return ws;
  }

  send(msg: WsClientMessage) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
    }
  }

  subscribe(listener: WsMessageListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}
