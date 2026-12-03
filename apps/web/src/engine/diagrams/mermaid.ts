import type { ArrowElement, CanvasElement, TextElement } from "@unamed/shared";
import { createElement } from "../elementFactory";
import { computeEdgeAnchorPoint } from "../interactions/bindings";
import { markdownToMindmapElements } from "./markdownMindmap";

interface GraphNodeSpec {
  key: string;
  label: string;
  shape: "rectangle" | "diamond" | "ellipse";
}

interface GraphEdgeSpec {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

function parseNodeToken(raw: string): GraphNodeSpec {
  const trimmed = raw.trim();
  // A[Label] | A(Label) | A((Label)) | A{Label} | A([Label])
  const diamond = trimmed.match(/^([A-Za-z0-9_-]+)\s*\{([^}]+)\}$/);
  if (diamond) {
    return { key: diamond[1]!, label: diamond[2]!.trim().replace(/^["']|["']$/g, ""), shape: "diamond" };
  }
  const circle = trimmed.match(/^([A-Za-z0-9_-]+)\s*\(\(([^)]+)\)\)$/);
  if (circle) {
    return { key: circle[1]!, label: circle[2]!.trim().replace(/^["']|["']$/g, ""), shape: "ellipse" };
  }
  const round = trimmed.match(/^([A-Za-z0-9_-]+)\s*\(([^)]+)\)$/);
  if (round) {
    return { key: round[1]!, label: round[2]!.trim().replace(/^["']|["']$/g, ""), shape: "ellipse" };
  }
  const rect = trimmed.match(/^([A-Za-z0-9_-]+)\s*\[([^\]]+)\]$/);
  if (rect) {
    return { key: rect[1]!, label: rect[2]!.trim().replace(/^["']|["']$/g, ""), shape: "rectangle" };
  }
  const bare = trimmed.match(/^([A-Za-z0-9_-]+)/);
  const key = bare?.[1] ?? trimmed;
  return { key, label: key, shape: "rectangle" };
}

/**
 * Converts Mermaid syntax (`flowchart`, `graph`, `sequenceDiagram`, `mindmap`, `erDiagram`)
 * into native, editable Arcdraw elements with topological layered auto-layout.
 */
export function mermaidToCanvasElements(
  definition: string,
  originX = 120,
  originY = 120,
): CanvasElement[] {
  const clean = definition
    .replace(/^```mermaid\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  if (!clean) return [];

  const firstLine = clean.split("\n")[0]?.trim() ?? "";
  if (firstLine.startsWith("mindmap")) {
    const body = clean
      .split("\n")
      .slice(1)
      .map((l) => l.replace(/^\s{2}/, ""))
      .join("\n");
    return markdownToMindmapElements(body, originX, originY);
  }

  const isHorizontal = /\b(LR|RL)\b/.test(firstLine);
  const nodes = new Map<string, GraphNodeSpec>();
  const edges: GraphEdgeSpec[] = [];

  const registerNode = (token: string): string => {
    const parsed = parseNodeToken(token);
    const existing = nodes.get(parsed.key);
    if (!existing || (existing.label === existing.key && parsed.label !== parsed.key)) {
      nodes.set(parsed.key, parsed);
    }
    return parsed.key;
  };

  const lines = clean.split("\n").slice(1);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (
      !line ||
      line.startsWith("%%") ||
      line.startsWith("subgraph") ||
      line === "end" ||
      line.startsWith("classDef") ||
      line.startsWith("style ")
    ) {
      continue;
    }

    // Sequence diagram message: Alice->>Bob: Hello
    const seqMatch = line.match(/^([A-Za-z0-9_-]+)\s*(->>|-->>|->|-->)\s*([A-Za-z0-9_-]+)\s*:\s*(.+)$/);
    if (seqMatch) {
      const from = registerNode(seqMatch[1]!);
      const to = registerNode(seqMatch[3]!);
      edges.push({
        from,
        to,
        label: seqMatch[4]!.trim(),
        dashed: seqMatch[2]!.startsWith("--"),
      });
      continue;
    }

    // Flowchart edge: A[Start] -->|Yes| B{Check} or A -- label --> B or A --> B
    const edgeWithPipeLabel = line.match(/^(.+?)\s*(-->|-\.->|==>|--)\s*\|([^|]+)\|\s*(.+)$/);
    if (edgeWithPipeLabel) {
      const from = registerNode(edgeWithPipeLabel[1]!);
      const to = registerNode(edgeWithPipeLabel[4]!);
      edges.push({
        from,
        to,
        label: edgeWithPipeLabel[3]!.trim(),
        dashed: edgeWithPipeLabel[2]!.includes("."),
      });
      continue;
    }

    const edgeMatch = line.match(/^(.+?)\s*(-->|-\.->|==>|---)\s*(.+)$/);
    if (edgeMatch) {
      const from = registerNode(edgeMatch[1]!);
      const to = registerNode(edgeMatch[3]!);
      edges.push({
        from,
        to,
        dashed: edgeMatch[2]!.includes("."),
      });
      continue;
    }

    // Standalone node declaration
    if (/^[A-Za-z0-9_-]+[\[\(\{]/.test(line)) {
      registerNode(line);
    }
  }

  if (nodes.size === 0) return [];

  // Layered BFS topological rank assignment
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const key of nodes.keys()) {
    inDegree.set(key, 0);
    adj.set(key, []);
  }
  for (const edge of edges) {
    adj.get(edge.from)?.push(edge.to);
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const [key, deg] of inDegree.entries()) {
    if (deg === 0) {
      rank.set(key, 0);
      queue.push(key);
    }
  }
  if (queue.length === 0) {
    const firstKey = nodes.keys().next().value!;
    rank.set(firstKey, 0);
    queue.push(firstKey);
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currRank = rank.get(curr) ?? 0;
    for (const nxt of adj.get(curr) ?? []) {
      const nextRank = currRank + 1;
      if ((rank.get(nxt) ?? -1) < nextRank && nextRank < nodes.size + 2) {
        rank.set(nxt, nextRank);
        queue.push(nxt);
      }
    }
  }
  for (const key of nodes.keys()) {
    if (!rank.has(key)) rank.set(key, 0);
  }

  const layers = new Map<number, GraphNodeSpec[]>();
  for (const spec of nodes.values()) {
    const r = rank.get(spec.key) ?? 0;
    const bucket = layers.get(r) ?? [];
    bucket.push(spec);
    layers.set(r, bucket);
  }

  const NODE_W = 168;
  const NODE_H = 68;
  const GAP_MAIN = 88;
  const GAP_CROSS = 56;

  const shapeByKey = new Map<string, CanvasElement>();
  const result: CanvasElement[] = [];

  for (const [r, layerNodes] of layers.entries()) {
    layerNodes.forEach((spec, idx) => {
      const w = Math.max(NODE_W, Math.min(260, spec.label.length * 8 + 40));
      const h = spec.shape === "diamond" ? 96 : NODE_H;
      const x = isHorizontal
        ? originX + r * (NODE_W + GAP_MAIN)
        : originX + idx * (NODE_W + GAP_CROSS);
      const y = isHorizontal
        ? originY + idx * (NODE_H + GAP_CROSS)
        : originY + r * (NODE_H + GAP_MAIN);

      const fillByShape: Record<GraphNodeSpec["shape"], string> = {
        rectangle: "#EFF6FF",
        ellipse: "#ECFDF5",
        diamond: "#FEF3C7",
      };

      const shapeEl = createElement(spec.shape, { x, y, width: w, height: h });
      shapeEl.backgroundColor = fillByShape[spec.shape];
      shapeEl.strokeColor = "#09090B";

      const labelEl = createElement("text", {
        x,
        y,
        width: w,
        height: h,
        text: spec.label,
      }) as TextElement;
      labelEl.containerId = shapeEl.id;
      labelEl.fontSize = 14;
      labelEl.textAlign = "center";
      labelEl.verticalAlign = "middle";
      labelEl.autoResize = false;

      shapeEl.boundElements = [{ id: labelEl.id, type: "text" }];
      shapeByKey.set(spec.key, shapeEl);
      result.push(shapeEl, labelEl);
    });
  }

  for (const edge of edges) {
    const fromEl = shapeByKey.get(edge.from);
    const toEl = shapeByKey.get(edge.to);
    if (!fromEl || !toEl) continue;

    const fromCenter = [fromEl.x + fromEl.width / 2, fromEl.y + fromEl.height / 2];
    const toCenter = [toEl.x + toEl.width / 2, toEl.y + toEl.height / 2];
    const startPt = computeEdgeAnchorPoint(fromEl, toCenter[0]!, toCenter[1]!, 6);
    const endPt = computeEdgeAnchorPoint(toEl, fromCenter[0]!, fromCenter[1]!, 6);

    const arrow = createElement("arrow", {
      x: startPt[0],
      y: startPt[1],
      width: Math.abs(endPt[0] - startPt[0]),
      height: Math.abs(endPt[1] - startPt[1]),
      points: [
        [0, 0],
        [endPt[0] - startPt[0], endPt[1] - startPt[1]],
      ],
    }) as ArrowElement;
    arrow.startBinding = { elementId: fromEl.id, focus: 0, gap: 6 };
    arrow.endBinding = { elementId: toEl.id, focus: 0, gap: 6 };
    arrow.strokeStyle = edge.dashed ? "dashed" : "solid";
    arrow.strokeColor = "#2563EB";
    result.push(arrow);

    if (edge.label) {
      const midX = (startPt[0] + endPt[0]) / 2 - 40;
      const midY = (startPt[1] + endPt[1]) / 2 - 14;
      const edgeText = createElement("text", {
        x: midX,
        y: midY,
        width: 80,
        height: 24,
        text: edge.label,
      }) as TextElement;
      edgeText.fontSize = 12;
      edgeText.textAlign = "center";
      edgeText.strokeColor = "#52525B";
      result.push(edgeText);
    }
  }

  return result;
}
