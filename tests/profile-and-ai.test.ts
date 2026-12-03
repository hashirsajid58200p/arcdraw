import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AVATAR_CATALOG,
  normalizeUsername,
  resolveAvatarUrl,
  validateUsername,
  type CanvasElement,
} from "@unamed/shared";
import { maskApiKey, sanitizeSecret } from "@/lib/aiKeyVault";
import { isPureChatModel, sendProviderToolChat } from "@/lib/aiProviders";
import { executeCanvasTool, type CanvasToolContext } from "@/lib/aiCanvasTools";

function makeToolCtx(initial: CanvasElement[] = []): {
  ctx: CanvasToolContext;
  getState: () => CanvasElement[];
} {
  let state = [...initial];
  const ctx: CanvasToolContext = {
    getElements: () => state,
    setElements: (next) => {
      state = next;
    },
    getSelectedIds: () => [],
    getActivePageId: () => "page-1",
    getAppState: () => ({}),
    refMap: new Map(),
    touchedIds: [],
  };
  return { ctx, getState: () => state };
}

describe("Profile avatars, unique usernames, BYOK vault & AI canvas tools", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("provides 10 yellow-themed avatar presets and validates usernames cleanly", () => {
    expect(AVATAR_CATALOG).toHaveLength(10);
    expect(resolveAvatarUrl("avatar-03")).toBe("/avatars/avatar-03.webp");
    expect(normalizeUsername("  @Hashir_Dev!  ")).toBe("hashir_dev");

    expect(validateUsername("hashir_58")).toEqual({ ok: true, username: "hashir_58" });
    expect(validateUsername("ab").ok).toBe(false);
    expect(validateUsername("guest_1234").ok).toBe(false);
    expect(validateUsername("admin").ok).toBe(false);
  });

  it("masks and sanitizes BYOK API secrets and filters non-chat models", () => {
    const key = "sk-proj-super-secret-value-9988";
    expect(maskApiKey(key)).toBe("sk-p••••9988");
    expect(sanitizeSecret(`Upstream rejected ${key} token`, key)).toBe(
      "Upstream rejected [REDACTED] token",
    );

    expect(isPureChatModel("gpt-4o-mini")).toBe(true);
    expect(isPureChatModel("gemini-2.5-flash")).toBe(true);
    expect(isPureChatModel("whisper-large-v3")).toBe(false);
    expect(isPureChatModel("dall-e-3")).toBe(false);
    expect(isPureChatModel("text-embedding-3-small")).toBe(false);
  });

  it("executes create_elements, connect_elements, update_elements & delete_elements with refIds", () => {
    const { ctx, getState } = makeToolCtx();

    const cRes = executeCanvasTool(
      "create_elements",
      {
        elements: [
          { refId: "gw", type: "rectangle", x: 100, y: 120, text: "API Gateway" },
          { refId: "db", type: "ellipse", x: 420, y: 120, text: "D1 Database" },
        ],
      },
      ctx,
    );
    expect(cRes.ok).toBe(true);
    expect(ctx.refMap.get("gw")).toBeTruthy();

    const connRes = executeCanvasTool(
      "connect_elements",
      {
        connections: [{ fromId: "gw", toId: "db", label: "SQL" }],
      },
      ctx,
    );
    expect(connRes.ok).toBe(true);
    expect(getState().some((e) => e.type === "arrow" && !e.isDeleted)).toBe(true);

    const upRes = executeCanvasTool(
      "update_elements",
      {
        updates: [{ id: "gw", text: "Edge Worker", x: 140 }],
      },
      ctx,
    );
    expect(upRes.ok).toBe(true);
    const gwBoundText = getState().find(
      (e) => e.type === "text" && e.containerId === ctx.refMap.get("gw"),
    );
    expect(gwBoundText && "text" in gwBoundText ? gwBoundText.text : "").toBe("Edge Worker");

    const delRes = executeCanvasTool("delete_elements", { ids: ["db"] }, ctx);
    expect(delRes.ok).toBe(true);
    const dbEl = getState().find((e) => e.id === ctx.refMap.get("db"));
    expect(dbEl?.isDeleted).toBe(true);
  });

  it("builds layered collision-free structured diagrams in 1 tool call", () => {
    const { ctx, getState } = makeToolCtx();
    const res = executeCanvasTool(
      "create_structured_diagram",
      {
        kind: "architecture",
        direction: "LR",
        title: "Checkout Flow",
        nodes: [
          { refId: "web", label: "Web App", color: "amber" },
          { refId: "queue", label: "Kafka Queue", color: "blue" },
          { refId: "pg", label: "Postgres", color: "emerald" },
        ],
        edges: [
          { from: "web", to: "queue", label: "Event" },
          { from: "queue", to: "pg", label: "Persist" },
        ],
      },
      ctx,
    );
    expect(res.ok).toBe(true);
    const active = getState().filter((e) => !e.isDeleted);
    const frames = active.filter((e) => e.type === "frame");
    const arrows = active.filter((e) => e.type === "arrow");
    const rects = active.filter((e) => e.type === "rectangle");
    expect(frames).toHaveLength(1);
    expect(arrows).toHaveLength(2);
    expect(rects).toHaveLength(3);

    // Arrow labels are stored natively on ArrowElement.label for clean pill rendering
    expect(arrows.every((a) => a.type === "arrow" && Boolean(a.label))).toBe(true);
    // Frame strictly encloses all generated nodes with whitespace padding
    const frame = frames[0]!;
    for (const r of rects) {
      expect(r.x).toBeGreaterThan(frame.x);
      expect(r.y).toBeGreaterThan(frame.y);
      expect(r.x + r.width).toBeLessThan(frame.x + frame.width);
      expect(r.y + r.height).toBeLessThan(frame.y + frame.height);
    }
  });

  it("preserves Gemini thoughtSignature parts natively across tool turns & unwraps array errors", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const mockSig = "opaque-sig-abc123";
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                role: "model",
                parts: [
                  {
                    functionCall: { name: "get_canvas_state", args: { scope: "page" } },
                    thoughtSignature: mockSig,
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const turn1 = await sendProviderToolChat({
      provider: "gemini",
      model: "gemini-flash-lite-latest",
      apiKey: "AIzaFakeKey",
      messages: [{ role: "user", content: "Inspect board" }],
      tools: [],
    });

    expect(turn1.toolCalls).toHaveLength(1);
    expect(turn1.rawParts).toBeDefined();

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { role: "model", parts: [{ text: "Board has 0 elements." }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const turn2 = await sendProviderToolChat({
      provider: "gemini",
      model: "gemini-flash-lite-latest",
      apiKey: "AIzaFakeKey",
      messages: [
        { role: "user", content: "Inspect board" },
        { role: "assistant", content: "", toolCalls: turn1.toolCalls, rawParts: turn1.rawParts },
        { role: "tool", toolCallId: turn1.toolCalls[0]!.id, name: "get_canvas_state", content: '{"count":0}' },
      ],
      tools: [],
    });

    expect(turn2.text).toBe("Board has 0 elements.");
    const sentBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(sentBody.contents[1].parts[0].thoughtSignature).toBe(mockSig);
    expect(sentBody.contents[2].role).toBe("function");

    // Array-shaped error payload is unwrapped cleanly instead of dumping JSON
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([{ error: { code: 400, message: "Bad parameter schema." } }]), {
        status: 400,
      }),
    );
    await expect(
      sendProviderToolChat({
        provider: "gemini",
        model: "gemini-flash-lite-latest",
        apiKey: "AIzaFakeKey",
        messages: [{ role: "user", content: "Hi" }],
        tools: [],
      }),
    ).rejects.toThrow("Google Gemini (400): Bad parameter schema.");
  });
});
