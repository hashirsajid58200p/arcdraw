import { describe, expect, it } from "vitest";
import {
  BRAND,
  CanvasElementSchema,
  DEFAULT_ROOM_POLICY,
  harmonizeAvatarColor,
  reconcileElements,
  SceneDataSchema,
  shouldDiscardRemoteElement,
  WsClientMessageSchema,
  WsServerMessageSchema,
  type CanvasElement,
} from "@unamed/shared";

function makeRect(overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
    id: "rect-1",
    type: "rectangle",
    x: 10,
    y: 20,
    width: 100,
    height: 60,
    angle: 0,
    strokeColor: "#09090B",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    roundness: 8,
    seed: 1,
    version: 1,
    versionNonce: 100,
    isDeleted: false,
    groupIds: [],
    frameId: null,
    boundElements: null,
    locked: false,
    link: null,
    zIndex: "a0",
    updatedAt: 1700000000000,
    ...overrides,
  } as CanvasElement;
}

describe("@unamed/shared schemas & reconciliation", () => {
  it("centralizes brand identity and avatar palette harmony", () => {
    expect(BRAND.name).toBe("Arcdraw");
    expect(BRAND.slug).toBe("arcdraw");
    expect(BRAND.themeStorageKey).toBe("arcdraw_theme");
    expect(harmonizeAvatarColor("#2563EB")).toBe(BRAND.avatarPalette[0]);
    expect(harmonizeAvatarColor(undefined)).toBe(BRAND.avatarPalette[0]);
    expect(harmonizeAvatarColor("#0D9488")).toBe("#0D9488");
  });

  it("validates all specialized element schemas and scene envelope", () => {
    const rect = makeRect();
    expect(CanvasElementSchema.parse(rect).type).toBe("rectangle");

    const scene = SceneDataSchema.parse({
      schemaVersion: 1,
      elements: [rect],
    });
    expect(scene.elements).toHaveLength(1);
    expect(scene.appState.gridEnabled).toBe(true);
  });

  it("validates WebSocket client protocol messages", () => {
    const parsed = WsClientMessageSchema.parse({
      type: "cursor",
      cursor: { x: 120, y: 240, pointerDown: true },
      selectedElementIds: ["rect-1"],
    });
    expect(parsed.type).toBe("cursor");
  });

  it("resolves conflicting concurrent edits deterministically via version + versionNonce", () => {
    const localV2 = makeRect({ version: 2, versionNonce: 500, x: 50 });
    const remoteV1 = makeRect({ version: 1, versionNonce: 999, x: 10 });
    expect(shouldDiscardRemoteElement(localV2, remoteV1)).toBe(true);

    // Equal version: lower versionNonce wins deterministically across all peers
    const localEqualLow = makeRect({ version: 3, versionNonce: 10, x: 100 });
    const remoteEqualHigh = makeRect({ version: 3, versionNonce: 20, x: 200 });
    expect(shouldDiscardRemoteElement(localEqualLow, remoteEqualHigh)).toBe(true);
    expect(shouldDiscardRemoteElement(remoteEqualHigh, localEqualLow)).toBe(false);

    const mergedA = reconcileElements([localEqualLow], [remoteEqualHigh]);
    const mergedB = reconcileElements([remoteEqualHigh], [localEqualLow]);
    expect(mergedA[0]?.x).toBe(100);
    expect(mergedB[0]?.x).toBe(100);
  });

  it("validates Arcdraw v2 schemas: code-block, arrow labels, sticky votes, pages & timer", () => {
    const codeEl = CanvasElementSchema.parse({
      ...makeRect(),
      id: "code-1",
      type: "code-block",
      code: "const x = 1;",
      language: "ts",
    });
    expect(codeEl.type).toBe("code-block");

    const arrowEl = CanvasElementSchema.parse({
      ...makeRect(),
      id: "arr-1",
      type: "arrow",
      points: [
        [0, 0],
        [80, 40],
      ],
      label: "HTTPS",
      elbowed: true,
      routing: "elbowed",
    });
    expect(arrowEl.type === "arrow" && arrowEl.label).toBe("HTTPS");

    const timerMsg = WsClientMessageSchema.parse({
      type: "timer-sync",
      timer: { status: "running", durationSec: 300, remainingSec: 300, endsAt: Date.now() + 300000, startedBy: "Alex" },
    });
    expect(timerMsg.type).toBe("timer-sync");

    const spotlightMsg = WsClientMessageSchema.parse({
      type: "spotlight",
      active: true,
      scrollX: 0,
      scrollY: 0,
      zoom: 1,
    });
    expect(spotlightMsg.type).toBe("spotlight");
  });

  it("validates Arcdraw v7 live collaboration protocol (voice huddle, room chat, lock & roles)", () => {
    expect(
      WsClientMessageSchema.parse({
        type: "chat-send",
        text: "Check @API Gateway latency",
        elementRefId: "el-1",
        elementRefLabel: "API Gateway",
      }).type,
    ).toBe("chat-send");

    expect(
      WsClientMessageSchema.parse({
        type: "room-policy-update",
        locked: true,
        allowGuestVoice: true,
        allowGuestChat: true,
      }).type,
    ).toBe("room-policy-update");

    expect(
      WsClientMessageSchema.parse({
        type: "member-role-update",
        targetClientId: "peer-2",
        role: "viewer",
        forceMute: true,
      }).type,
    ).toBe("member-role-update");

    expect(
      WsClientMessageSchema.parse({
        type: "voice-join",
        muted: false,
        listenOnly: false,
      }).type,
    ).toBe("voice-join");

    expect(
      WsClientMessageSchema.parse({
        type: "voice-signal",
        targetClientId: "peer-2",
        signalType: "offer",
        payload: { type: "offer", sdp: "v=0..." },
      }).type,
    ).toBe("voice-signal");

    const initMsg = WsServerMessageSchema.parse({
      type: "room-init",
      clientId: "c1",
      boardId: "live-1234",
      revision: 2,
      readOnly: false,
      role: "host",
      policy: DEFAULT_ROOM_POLICY,
      elements: [],
      collaborators: [],
      chatHistory: [],
    });
    expect(initMsg.type).toBe("room-init");
  });
});
