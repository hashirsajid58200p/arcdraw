import type {
  ArrowElement,
  CanvasElement,
  FillStyle,
  TextElement,
} from "@unamed/shared";
import {
  bumpElementVersion,
  cleanupBindingsAfterDeletion,
  computeEdgeAnchorPoint,
  createElement,
  getCommonBounds,
  syncBoundTextPositions,
  updateBoundArrows,
  type Bounds,
} from "@/engine";
import type { ToolDefinition } from "./aiProviders";

export interface CanvasToolContext {
  getElements: () => CanvasElement[];
  setElements: (next: CanvasElement[], commitHistory: boolean) => void;
  getSelectedIds: () => string[];
  getActivePageId: () => string;
  getAppState?: () => Record<string, unknown>;
  onFitBounds?: (bounds: Bounds) => void;
  refMap: Map<string, string>;
  touchedIds: string[];
}

export const CANVAS_AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "get_canvas_state",
    description:
      "Inspect existing shapes, labels, coordinates, and occupied bounding box on the active canvas page before drawing or editing.",
    parameters: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          enum: ["page", "selected"],
          description: "Read all elements on the current page or only currently selected elements.",
        },
      },
    },
  },
  {
    name: "create_elements",
    description:
      "Create one or more shapes (rectangle, ellipse, diamond, sticky, frame, code-block, text) with optional bound text labels and styling.",
    parameters: {
      type: "object",
      required: ["elements"],
      properties: {
        elements: {
          type: "array",
          items: {
            type: "object",
            required: ["type", "x", "y"],
            properties: {
              refId: {
                type: "string",
                description: "Short symbolic ID (e.g. 'api', 'db') to reference this shape in connect_elements.",
              },
              type: {
                type: "string",
                enum: ["rectangle", "ellipse", "diamond", "sticky", "frame", "code-block", "text"],
              },
              x: { type: "number" },
              y: { type: "number" },
              width: { type: "number" },
              height: { type: "number" },
              text: { type: "string", description: "Label or content placed cleanly inside the shape." },
              strokeColor: { type: "string" },
              backgroundColor: { type: "string" },
              fillStyle: { type: "string", enum: ["solid", "hachure", "cross-hatch"] },
              roughness: { type: "number" },
              fontSize: { type: "number" },
              frameRefId: { type: "string" },
            },
          },
        },
      },
    },
  },
  {
    name: "connect_elements",
    description:
      "Draw arrows between shapes using either real element IDs or symbolic refIds created earlier.",
    parameters: {
      type: "object",
      required: ["connections"],
      properties: {
        connections: {
          type: "array",
          items: {
            type: "object",
            required: ["fromId", "toId"],
            properties: {
              fromId: { type: "string" },
              toId: { type: "string" },
              label: { type: "string" },
              strokeColor: { type: "string" },
              elbowed: { type: "boolean" },
            },
          },
        },
      },
    },
  },
  {
    name: "create_structured_diagram",
    description:
      "Generate a clean, collision-free auto-laid-out diagram (flowchart, architecture, mindmap, wireframe, or board) from structured nodes and edges.",
    parameters: {
      type: "object",
      required: ["kind", "nodes"],
      properties: {
        kind: {
          type: "string",
          enum: ["flowchart", "architecture", "mindmap", "wireframe"],
        },
        direction: {
          type: "string",
          enum: ["LR", "TB"],
          description: "Left-to-right or top-to-bottom layout.",
        },
        title: { type: "string" },
        nodes: {
          type: "array",
          items: {
            type: "object",
            required: ["refId", "label"],
            properties: {
              refId: { type: "string" },
              label: { type: "string" },
              shape: { type: "string", enum: ["rectangle", "ellipse", "diamond", "sticky"] },
              layer: { type: "number", description: "Optional column/row tier (0, 1, 2...)." },
              color: {
                type: "string",
                enum: ["amber", "teal", "blue", "emerald", "violet", "neutral"],
              },
            },
          },
        },
        edges: {
          type: "array",
          items: {
            type: "object",
            required: ["from", "to"],
            properties: {
              from: { type: "string" },
              to: { type: "string" },
              label: { type: "string" },
            },
          },
        },
      },
    },
  },
  {
    name: "update_elements",
    description: "Move, resize, relabel, or recolor existing shapes on the canvas.",
    parameters: {
      type: "object",
      required: ["updates"],
      properties: {
        updates: {
          type: "array",
          items: {
            type: "object",
            required: ["id"],
            properties: {
              id: { type: "string" },
              x: { type: "number" },
              y: { type: "number" },
              width: { type: "number" },
              height: { type: "number" },
              text: { type: "string" },
              strokeColor: { type: "string" },
              backgroundColor: { type: "string" },
            },
          },
        },
      },
    },
  },
  {
    name: "delete_elements",
    description: "Delete shapes by ID or symbolic refId along with their bound labels/arrows.",
    parameters: {
      type: "object",
      required: ["ids"],
      properties: {
        ids: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "organize_into_frames",
    description: "Group existing sticky notes or shapes into cleanly spaced labeled frames.",
    parameters: {
      type: "object",
      required: ["clusters"],
      properties: {
        clusters: {
          type: "array",
          items: {
            type: "object",
            required: ["title", "elementIds"],
            properties: {
              title: { type: "string" },
              elementIds: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
    },
  },
  {
    name: "fit_viewport",
    description: "Pan and zoom the canvas camera to frame newly generated or specified elements.",
    parameters: {
      type: "object",
      properties: {
        elementIds: { type: "array", items: { type: "string" } },
      },
    },
  },
];

const COLOR_PRESETS: Record<string, { stroke: string; bg: string }> = {
  amber: { stroke: "#B45309", bg: "#FEF3C7" },
  teal: { stroke: "#0F766E", bg: "#CCFBF1" },
  blue: { stroke: "#1D4ED8", bg: "#DBEAFE" },
  emerald: { stroke: "#047857", bg: "#D1FAE5" },
  violet: { stroke: "#6D28D9", bg: "#EDE9FE" },
  neutral: { stroke: "#09090B", bg: "#FFFFFF" },
};

function makeContainerAndLabel(
  spec: {
    type: "rectangle" | "ellipse" | "diamond" | "sticky" | "frame" | "code-block" | "text";
    x: number;
    y: number;
    width?: number;
    height?: number;
    text?: string;
    strokeColor?: string;
    backgroundColor?: string;
    fillStyle?: FillStyle;
    roughness?: number;
    fontSize?: number;
    frameId?: string | null;
  },
  pageId: string,
): CanvasElement[] {
  const width = spec.width ?? (spec.type === "sticky" ? 190 : spec.type === "frame" ? 460 : 176);
  const height = spec.height ?? (spec.type === "sticky" ? 130 : spec.type === "frame" ? 280 : 72);

  if (spec.type === "sticky" || spec.type === "frame" || spec.type === "code-block" || spec.type === "text") {
    const el = createElement(spec.type, {
      x: spec.x,
      y: spec.y,
      width,
      height,
      text: spec.text ?? "",
      pageId,
    });
    el.frameId = spec.frameId ?? null;
    if (spec.strokeColor) el.strokeColor = spec.strokeColor;
    if (spec.backgroundColor) el.backgroundColor = spec.backgroundColor;
    if (spec.fillStyle) el.fillStyle = spec.fillStyle;
    if (spec.roughness !== undefined) el.roughness = spec.roughness;
    if (spec.type === "text" && spec.fontSize) (el as TextElement).fontSize = spec.fontSize;
    return [el];
  }

  const container = createElement(spec.type, {
    x: spec.x,
    y: spec.y,
    width,
    height,
    pageId,
  });
  container.frameId = spec.frameId ?? null;
  if (spec.strokeColor) container.strokeColor = spec.strokeColor;
  if (spec.backgroundColor) container.backgroundColor = spec.backgroundColor;
  if (spec.fillStyle) container.fillStyle = spec.fillStyle;
  if (spec.roughness !== undefined) container.roughness = spec.roughness;

  const label = (spec.text ?? "").trim();
  if (!label) return [container];

  const textEl = createElement("text", {
    x: spec.x,
    y: spec.y,
    width,
    height,
    text: label,
    pageId,
  }) as TextElement;
  textEl.frameId = spec.frameId ?? null;
  textEl.containerId = container.id;
  textEl.textAlign = "center";
  textEl.verticalAlign = "middle";
  textEl.autoResize = false;
  textEl.fontSize = spec.fontSize ?? 15;
  textEl.strokeColor = container.strokeColor;
  container.boundElements = [{ id: textEl.id, type: "text" }];

  return [container, textEl];
}

function buildBoundArrow(
  from: CanvasElement,
  to: CanvasElement,
  pageId: string,
  opts?: { label?: string; strokeColor?: string; elbowed?: boolean },
): { arrow: ArrowElement; labelEl?: TextElement } {
  const fCx = from.x + from.width / 2;
  const fCy = from.y + from.height / 2;
  const tCx = to.x + to.width / 2;
  const tCy = to.y + to.height / 2;
  const [sx, sy] = computeEdgeAnchorPoint(from, tCx, tCy, 6);
  const [ex, ey] = computeEdgeAnchorPoint(to, fCx, fCy, 6);

  const points: Array<[number, number]> = opts?.elbowed
    ? [
        [0, 0],
        [(ex - sx) / 2, 0],
        [(ex - sx) / 2, ey - sy],
        [ex - sx, ey - sy],
      ]
    : [
        [0, 0],
        [ex - sx, ey - sy],
      ];

  const arrow = createElement("arrow", {
    x: sx,
    y: sy,
    width: Math.abs(ex - sx),
    height: Math.abs(ey - sy),
    points,
    pageId,
  }) as ArrowElement;

  arrow.elbowed = Boolean(opts?.elbowed);

  arrow.strokeColor = opts?.strokeColor ?? "#52525B";
  arrow.startBinding = { elementId: from.id, focus: 0, gap: 6 };
  arrow.endBinding = { elementId: to.id, focus: 0, gap: 6 };

  let labelEl: TextElement | undefined;
  const labelText = opts?.label?.trim();
  if (labelText) {
    const mx = (sx + ex) / 2 - 48;
    const my = (sy + ey) / 2 - 14;
    labelEl = createElement("text", {
      x: mx,
      y: my,
      width: 96,
      height: 24,
      text: labelText,
      pageId,
    }) as TextElement;
    labelEl.fontSize = 12;
    labelEl.textAlign = "center";
    labelEl.verticalAlign = "middle";
    labelEl.containerId = arrow.id;
    arrow.boundElements = [{ id: labelEl.id, type: "text" }];
  }

  return { arrow, labelEl };
}

function attachArrowRefs(elements: CanvasElement[], arrowId: string, targets: string[]) {
  const targetSet = new Set(targets);
  return elements.map((el) => {
    if (!targetSet.has(el.id)) return el;
    const prev = el.boundElements ?? [];
    if (prev.some((b) => b.id === arrowId)) return el;
    return bumpElementVersion({
      ...el,
      boundElements: [...prev, { id: arrowId, type: "arrow" }],
    });
  });
}

export function executeCanvasTool(
  name: string,
  rawArgs: Record<string, any>,
  ctx: CanvasToolContext,
): { ok: boolean; summary: string; data: Record<string, unknown> } {
  const pageId = ctx.getActivePageId();
  const resolveId = (idOrRef: string): string => ctx.refMap.get(idOrRef) ?? idOrRef;

  if (name === "get_canvas_state") {
    const allOnPage = ctx
      .getElements()
      .filter((el) => !el.isDeleted && (el.pageId ?? "page-1") === pageId);
    const selSet = new Set(ctx.getSelectedIds());
    const list = rawArgs.scope === "selected" && selSet.size > 0
      ? allOnPage.filter((e) => selSet.has(e.id))
      : allOnPage;

    const childTextByContainer = new Map<string, string>();
    for (const el of allOnPage) {
      if (el.type === "text" && el.containerId) {
        childTextByContainer.set(el.containerId, el.text);
      }
    }

    const bounds = getCommonBounds(allOnPage);
    const summaryList = list
      .filter((e) => !(e.type === "text" && e.containerId))
      .slice(0, 60)
      .map((el) => ({
        id: el.id,
        type: el.type,
        x: Math.round(el.x),
        y: Math.round(el.y),
        width: Math.round(el.width),
        height: Math.round(el.height),
        text:
          ("text" in el ? el.text : undefined) ||
          childTextByContainer.get(el.id) ||
          undefined,
      }));

    return {
      ok: true,
      summary: `Inspected ${summaryList.length} canvas elements`,
      data: {
        pageId,
        count: summaryList.length,
        occupiedBounds: bounds,
        suggestedNextOrigin: bounds
          ? { x: Math.round(bounds.minX), y: Math.round(bounds.maxY + 100) }
          : { x: 140, y: 140 },
        elements: summaryList,
      },
    };
  }

  if (name === "create_elements") {
    const specs = Array.isArray(rawArgs.elements) ? rawArgs.elements : [];
    const created: CanvasElement[] = [];
    const createdRefs: Record<string, string> = {};

    for (const s of specs) {
      const frameId = s.frameRefId ? resolveId(String(s.frameRefId)) : null;
      const items = makeContainerAndLabel(
        {
          type: s.type || "rectangle",
          x: Number(s.x ?? 160),
          y: Number(s.y ?? 160),
          width: s.width !== undefined ? Number(s.width) : undefined,
          height: s.height !== undefined ? Number(s.height) : undefined,
          text: typeof s.text === "string" ? s.text : "",
          strokeColor: s.strokeColor,
          backgroundColor: s.backgroundColor,
          fillStyle: s.fillStyle,
          roughness: s.roughness !== undefined ? Number(s.roughness) : 1,
          fontSize: s.fontSize !== undefined ? Number(s.fontSize) : undefined,
          frameId,
        },
        pageId,
      );
      created.push(...items);
      const primary = items[0]!;
      ctx.touchedIds.push(primary.id);
      if (typeof s.refId === "string" && s.refId.trim()) {
        ctx.refMap.set(s.refId.trim(), primary.id);
        createdRefs[s.refId.trim()] = primary.id;
      }
    }

    const next = [...ctx.getElements(), ...created];
    ctx.setElements(next, true);
    return {
      ok: true,
      summary: `Created ${specs.length} element${specs.length === 1 ? "" : "s"}`,
      data: { createdIds: Object.values(createdRefs), refMap: createdRefs },
    };
  }

  if (name === "connect_elements") {
    const conns = Array.isArray(rawArgs.connections) ? rawArgs.connections : [];
    let next = [...ctx.getElements()];
    const createdArrowIds: string[] = [];

    for (const conn of conns) {
      const fromId = resolveId(String(conn.fromId || ""));
      const toId = resolveId(String(conn.toId || ""));
      const fromEl = next.find((e) => !e.isDeleted && e.id === fromId);
      const toEl = next.find((e) => !e.isDeleted && e.id === toId);
      if (!fromEl || !toEl) continue;

      const { arrow, labelEl } = buildBoundArrow(fromEl, toEl, pageId, {
        label: typeof conn.label === "string" ? conn.label : undefined,
        strokeColor: typeof conn.strokeColor === "string" ? conn.strokeColor : undefined,
        elbowed: Boolean(conn.elbowed),
      });
      next.push(arrow);
      if (labelEl) next.push(labelEl);
      next = attachArrowRefs(next, arrow.id, [fromEl.id, toEl.id]);
      createdArrowIds.push(arrow.id);
      ctx.touchedIds.push(arrow.id);
    }

    ctx.setElements(next, true);
    return {
      ok: true,
      summary: `Connected ${createdArrowIds.length} link${createdArrowIds.length === 1 ? "" : "s"}`,
      data: { createdArrowIds },
    };
  }

  if (name === "create_structured_diagram") {
    const nodes = Array.isArray(rawArgs.nodes) ? rawArgs.nodes : [];
    const edges = Array.isArray(rawArgs.edges) ? rawArgs.edges : [];
    const direction = rawArgs.direction === "TB" ? "TB" : "LR";
    const kind = String(rawArgs.kind || "architecture");
    const existingOnPage = ctx
      .getElements()
      .filter((e) => !e.isDeleted && (e.pageId ?? "page-1") === pageId);
    const existingBounds = getCommonBounds(existingOnPage);

    const baseX = existingBounds ? Math.round(existingBounds.minX) : 140;
    const baseY = existingBounds ? Math.round(existingBounds.maxY + 120) : 140;

    // Assign tiers cleanly from explicit layer or BFS depth over edges
    const layerOf = new Map<string, number>();
    const childrenMap = new Map<string, string[]>();
    const indegree = new Map<string, number>();
    for (const n of nodes) {
      const ref = String(n.refId);
      indegree.set(ref, 0);
      childrenMap.set(ref, []);
      if (typeof n.layer === "number") layerOf.set(ref, Math.max(0, Math.floor(n.layer)));
    }
    for (const edge of edges) {
      const f = String(edge.from);
      const t = String(edge.to);
      if (childrenMap.has(f) && indegree.has(t)) {
        childrenMap.get(f)!.push(t);
        indegree.set(t, (indegree.get(t) ?? 0) + 1);
      }
    }
    const queue = nodes
      .map((n: any) => String(n.refId))
      .filter((id: string) => (indegree.get(id) ?? 0) === 0);
    if (queue.length === 0 && nodes.length > 0) queue.push(String(nodes[0].refId));
    for (const qId of queue) {
      if (!layerOf.has(qId)) layerOf.set(qId, 0);
    }
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curL = layerOf.get(cur) ?? 0;
      for (const nxt of childrenMap.get(cur) ?? []) {
        if (!layerOf.has(nxt)) {
          layerOf.set(nxt, curL + 1);
          queue.push(nxt);
        }
      }
    }
    nodes.forEach((n: any, idx: number) => {
      const ref = String(n.refId);
      if (!layerOf.has(ref)) layerOf.set(ref, idx % 3);
    });

    const buckets = new Map<number, any[]>();
    for (const n of nodes) {
      const tier = layerOf.get(String(n.refId)) ?? 0;
      const arr = buckets.get(tier) ?? [];
      arr.push(n);
      buckets.set(tier, arr);
    }

    const colGap = 250;
    const rowGap = 130;
    const nodeW = 180;
    const nodeH = kind === "mindmap" ? 58 : 74;

    const added: CanvasElement[] = [];
    const createdByRef = new Map<string, CanvasElement>();

    const sortedTiers = Array.from(buckets.keys()).sort((a, b) => a - b);
    const maxBucketSize = Math.max(1, ...Array.from(buckets.values()).map((b) => b.length));

    let titleFrameId: string | null = null;
    if (typeof rawArgs.title === "string" && rawArgs.title.trim()) {
      const fw =
        direction === "LR"
          ? sortedTiers.length * colGap + 80
          : maxBucketSize * colGap + 80;
      const fh =
        direction === "LR"
          ? maxBucketSize * rowGap + 110
          : sortedTiers.length * rowGap + 110;
      const [frame] = makeContainerAndLabel(
        {
          type: "frame",
          x: baseX - 36,
          y: baseY - 52,
          width: Math.max(420, fw),
          height: Math.max(260, fh),
          text: rawArgs.title.trim(),
        },
        pageId,
      );
      added.push(frame!);
      titleFrameId = frame!.id;
      ctx.touchedIds.push(frame!.id);
    }

    for (const tier of sortedTiers) {
      const tierNodes = buckets.get(tier) ?? [];
      const tierOffset = ((maxBucketSize - tierNodes.length) * (direction === "LR" ? rowGap : colGap)) / 2;
      tierNodes.forEach((n, idx) => {
        const ref = String(n.refId);
        const colorKey = COLOR_PRESETS[String(n.color || "")] ? String(n.color) : tier === 0 ? "amber" : tier % 2 === 1 ? "blue" : "emerald";
        const palette = COLOR_PRESETS[colorKey]!;
        const x =
          direction === "LR"
            ? baseX + tier * colGap
            : baseX + tierOffset + idx * colGap;
        const y =
          direction === "LR"
            ? baseY + tierOffset + idx * rowGap
            : baseY + tier * rowGap;

        const shapeType =
          n.shape === "diamond" || n.shape === "ellipse" || n.shape === "sticky"
            ? n.shape
            : kind === "mindmap"
              ? "ellipse"
              : "rectangle";

        const items = makeContainerAndLabel(
          {
            type: shapeType,
            x,
            y,
            width: shapeType === "diamond" ? 170 : nodeW,
            height: shapeType === "diamond" ? 96 : nodeH,
            text: String(n.label || ref),
            strokeColor: palette.stroke,
            backgroundColor: palette.bg,
            fillStyle: "solid",
            roughness: 1,
            frameId: titleFrameId,
          },
          pageId,
        );
        added.push(...items);
        createdByRef.set(ref, items[0]!);
        ctx.refMap.set(ref, items[0]!.id);
        ctx.touchedIds.push(items[0]!.id);
      });
    }

    let next = [...ctx.getElements(), ...added];
    let edgeCount = 0;
    for (const edge of edges) {
      const fromEl = createdByRef.get(String(edge.from));
      const toEl = createdByRef.get(String(edge.to));
      if (!fromEl || !toEl) continue;
      const { arrow, labelEl } = buildBoundArrow(fromEl, toEl, pageId, {
        label: typeof edge.label === "string" ? edge.label : undefined,
      });
      next.push(arrow);
      if (labelEl) next.push(labelEl);
      next = attachArrowRefs(next, arrow.id, [fromEl.id, toEl.id]);
      ctx.touchedIds.push(arrow.id);
      edgeCount += 1;
    }

    ctx.setElements(next, true);
    const fitTarget = next.filter((e) => ctx.touchedIds.includes(e.id));
    const bounds = getCommonBounds(fitTarget);
    if (bounds) ctx.onFitBounds?.(bounds);

    return {
      ok: true,
      summary: `Built ${kind} with ${nodes.length} nodes & ${edgeCount} links`,
      data: {
        nodesCreated: nodes.length,
        edgesCreated: edgeCount,
        refMap: Object.fromEntries(Array.from(createdByRef.entries()).map(([k, v]) => [k, v.id])),
      },
    };
  }

  if (name === "update_elements") {
    const updates = Array.isArray(rawArgs.updates) ? rawArgs.updates : [];
    let next = [...ctx.getElements()];
    let count = 0;

    for (const u of updates) {
      const id = resolveId(String(u.id || ""));
      const target = next.find((e) => !e.isDeleted && e.id === id);
      if (!target) continue;

      const updated: CanvasElement = bumpElementVersion({
        ...target,
        ...(u.x !== undefined ? { x: Number(u.x) } : {}),
        ...(u.y !== undefined ? { y: Number(u.y) } : {}),
        ...(u.width !== undefined ? { width: Number(u.width) } : {}),
        ...(u.height !== undefined ? { height: Number(u.height) } : {}),
        ...(u.strokeColor ? { strokeColor: String(u.strokeColor) } : {}),
        ...(u.backgroundColor ? { backgroundColor: String(u.backgroundColor) } : {}),
        ...(typeof u.text === "string" && "text" in target ? { text: u.text } : {}),
      } as CanvasElement);

      next = next.map((e) => (e.id === id ? updated : e));
      if (typeof u.text === "string" && !("text" in target)) {
        const boundTxt = next.find(
          (e) => !e.isDeleted && e.type === "text" && e.containerId === id,
        );
        if (boundTxt && boundTxt.type === "text") {
          next = next.map((e) =>
            e.id === boundTxt.id ? bumpElementVersion({ ...boundTxt, text: u.text }) : e,
          );
        }
      }
      next = syncBoundTextPositions(next, new Set([id]));
      next = updateBoundArrows(next, new Set([id]));
      count += 1;
    }

    ctx.setElements(next, true);
    return {
      ok: true,
      summary: `Updated ${count} element${count === 1 ? "" : "s"}`,
      data: { updatedCount: count },
    };
  }

  if (name === "delete_elements") {
    const ids = new Set(
      (Array.isArray(rawArgs.ids) ? rawArgs.ids : []).map((id: unknown) => resolveId(String(id))),
    );
    const current = ctx.getElements();
    const withBoundText = new Set(ids);
    for (const el of current) {
      if (el.type === "text" && el.containerId && ids.has(el.containerId)) {
        withBoundText.add(el.id);
      }
    }
    const marked = current.map((el) =>
      withBoundText.has(el.id) ? bumpElementVersion({ ...el, isDeleted: true }) : el,
    );
    const next = cleanupBindingsAfterDeletion(marked, withBoundText);
    ctx.setElements(next, true);
    return {
      ok: true,
      summary: `Removed ${ids.size} element${ids.size === 1 ? "" : "s"}`,
      data: { deletedCount: ids.size },
    };
  }

  if (name === "organize_into_frames") {
    const clusters = Array.isArray(rawArgs.clusters) ? rawArgs.clusters : [];
    let next = [...ctx.getElements()];
    const frameEls: CanvasElement[] = [];

    clusters.forEach((cluster: any, cIdx: number) => {
      const cols = 2;
      const colW = 210;
      const rowH = 160;
      const ids = Array.isArray(cluster.elementIds)
        ? cluster.elementIds.map((id: unknown) => resolveId(String(id)))
        : [];
      const frameX = 120 + cIdx * 480;
      const frameY = 140;
      const frameW = 450;
      const frameH = Math.max(240, Math.ceil(Math.max(1, ids.length) / cols) * rowH + 64);

      const [frame] = makeContainerAndLabel(
        {
          type: "frame",
          x: frameX,
          y: frameY,
          width: frameW,
          height: frameH,
          text: String(cluster.title || `Group ${cIdx + 1}`),
        },
        pageId,
      );
      frameEls.push(frame!);
      ctx.touchedIds.push(frame!.id);

      ids.forEach((elId: string, idx: number) => {
        const target = next.find((e) => !e.isDeleted && e.id === elId);
        if (!target) return;
        const rx = frameX + 20 + (idx % cols) * colW;
        const ry = frameY + 46 + Math.floor(idx / cols) * rowH;
        next = next.map((item) =>
          item.id === elId ? bumpElementVersion({ ...item, x: rx, y: ry, frameId: frame!.id }) : item,
        );
      });
    });

    const finalEls = [...next, ...frameEls];
    ctx.setElements(finalEls, true);
    return {
      ok: true,
      summary: `Organized into ${clusters.length} frame${clusters.length === 1 ? "" : "s"}`,
      data: { frameCount: clusters.length },
    };
  }

  if (name === "fit_viewport") {
    const requestedIds = Array.isArray(rawArgs.elementIds)
      ? rawArgs.elementIds.map((id: unknown) => resolveId(String(id)))
      : ctx.touchedIds;
    const idSet = new Set(requestedIds);
    const allOnPage = ctx
      .getElements()
      .filter((el) => !el.isDeleted && (el.pageId ?? "page-1") === pageId);
    const targets = idSet.size > 0 ? allOnPage.filter((e) => idSet.has(e.id)) : allOnPage;
    const bounds = getCommonBounds(targets.length > 0 ? targets : allOnPage);
    if (bounds) {
      ctx.onFitBounds?.(bounds);
    }
    return {
      ok: true,
      summary: "Centered canvas viewport",
      data: { fitted: Boolean(bounds) },
    };
  }

  return { ok: false, summary: `Unknown tool: ${name}`, data: { error: "UNKNOWN_TOOL" } };
}
