import type { AppState, CanvasElement, CanvasElementType } from "@unamed/shared";
import { DEFAULT_APP_STATE } from "@unamed/shared";

export function randomSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000);
}

export function bumpElementVersion<T extends CanvasElement>(el: T): T {
  return {
    ...el,
    version: el.version + 1,
    versionNonce: randomSeed(),
    updatedAt: Date.now(),
  };
}

export function createBaseFields(
  type: CanvasElementType,
  x: number,
  y: number,
  width: number,
  height: number,
  appState: Partial<AppState> = DEFAULT_APP_STATE,
) {
  return {
    id: `${type}-${crypto.randomUUID().slice(0, 8)}`,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: appState.currentItemStrokeColor ?? "#09090B",
    backgroundColor: appState.currentItemBackgroundColor ?? "transparent",
    fillStyle: appState.currentItemFillStyle ?? "solid",
    strokeWidth: appState.currentItemStrokeWidth ?? 2,
    strokeStyle: appState.currentItemStrokeStyle ?? "solid",
    roughness: appState.currentItemRoughness ?? 1,
    opacity: appState.currentItemOpacity ?? 100,
    roundness: appState.currentItemRoundness ?? 8,
    seed: randomSeed(),
    version: 1,
    versionNonce: randomSeed(),
    isDeleted: false,
    groupIds: [] as string[],
    frameId: null,
    boundElements: null,
    locked: false,
    link: null,
    zIndex: `a${Date.now().toString(36)}`,
    updatedAt: Date.now(),
  };
}

export function createElement(
  type: CanvasElementType,
  opts: {
    x: number;
    y: number;
    width?: number;
    height?: number;
    text?: string;
    fileId?: string;
    points?: [number, number][];
    pageId?: string;
    appState?: Partial<AppState>;
  },
): CanvasElement {
  const base = {
    ...createBaseFields(
      type,
      opts.x,
      opts.y,
      opts.width ?? 120,
      opts.height ?? 80,
      opts.appState,
    ),
    ...(opts.pageId ? { pageId: opts.pageId } : {}),
  };

  switch (type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      return { ...base, type };
    case "sticky":
      return {
        ...base,
        type: "sticky",
        width: opts.width ?? 180,
        height: opts.height ?? 160,
        backgroundColor: "#FEF3C7",
        strokeColor: "#F59E0B",
        text: opts.text ?? "",
        fontSize: 16,
        fontFamily: "hand",
        textAlign: "center",
        verticalAlign: "middle",
        authorName: null,
        votes: [],
      };
    case "line":
      return {
        ...base,
        type: "line",
        width: opts.width ?? 0,
        height: opts.height ?? 0,
        points: opts.points ?? [
          [0, 0],
          [0, 0],
        ],
        startBinding: null,
        endBinding: null,
      };
    case "arrow":
      return {
        ...base,
        type: "arrow",
        width: opts.width ?? 0,
        height: opts.height ?? 0,
        points: opts.points ?? [
          [0, 0],
          [0, 0],
        ],
        startBinding: null,
        endBinding: null,
        startArrowhead: "none",
        endArrowhead: "arrow",
        routing: "straight",
        elbowed: false,
        elbowRadius: 10,
      };
    case "freedraw":
      return {
        ...base,
        type: "freedraw",
        width: opts.width ?? 0,
        height: opts.height ?? 0,
        points: opts.points ?? [[0, 0]],
        pressures: [0.5],
        simulatePressure: true,
      };
    case "text":
      return {
        ...base,
        type: "text",
        width: opts.width ?? 120,
        height: opts.height ?? 28,
        text: opts.text ?? "",
        fontSize: opts.appState?.currentItemFontSize ?? 18,
        fontFamily: opts.appState?.currentItemFontFamily ?? "hand",
        textAlign: opts.appState?.currentItemTextAlign ?? "left",
        verticalAlign: "top",
        lineHeight: 1.35,
        containerId: null,
        autoResize: true,
      };
    case "frame":
      return {
        ...base,
        type: "frame",
        width: opts.width ?? 420,
        height: opts.height ?? 300,
        name: opts.text ?? "Frame 1",
        clipChildren: true,
      };
    case "image":
      return {
        ...base,
        type: "image",
        fileId: opts.fileId ?? "",
        status: "saved",
        scale: [1, 1],
        crop: null,
      };
    case "mindmap-node":
      return {
        ...base,
        type: "mindmap-node",
        width: opts.width ?? 150,
        height: opts.height ?? 44,
        roughness: 0,
        text: opts.text ?? "Central Idea",
        parentId: null,
        rootId: base.id,
        layoutDirection: "right",
        side: "center",
        collapsed: false,
        branchColor: "#EB9B16",
        fontFamily: opts.appState?.currentItemFontFamily ?? "hand",
        fontSize: 15,
      };
    case "code-block":
      return {
        ...base,
        type: "code-block",
        width: opts.width ?? 360,
        height: opts.height ?? 210,
        roughness: 0,
        code:
          opts.text ??
          "// Arcdraw diagram node\nexport async function syncBoard(id: string) {\n  return fetch(`/api/boards/${id}`);\n}",
        language: "ts",
        fontSize: 13,
      };
    case "embed":
      return {
        ...base,
        type: "embed",
        url: "https://example.com",
        title: "Embed",
      };
  }
}
