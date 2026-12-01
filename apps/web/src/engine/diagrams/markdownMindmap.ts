import type { CanvasElement, MindmapNodeElement } from "@unamed/shared";
import { createElement } from "../elementFactory";
import { layoutMindmapTree } from "./mindmap";

const BRANCH_COLORS = [
  "#2563EB",
  "#059669",
  "#D97706",
  "#7C3AED",
  "#E11D48",
  "#0891B2",
];

/**
 * Converts indented Markdown headings (#, ##, ###) and bullet lists (-, *, +)
 * directly into an editable native Mindmap tree laid out cleanly on canvas.
 */
export function markdownToMindmapElements(
  markdown: string,
  rootX = 160,
  rootY = 260,
): CanvasElement[] {
  const lines = markdown
    .split("\n")
    .map((line) => line.replace(/\t/g, "  "))
    .filter((line) => line.trim().length > 0);

  if (lines.length === 0) return [];

  interface ParsedItem {
    level: number;
    text: string;
  }

  const parsed: ParsedItem[] = [];
  for (const raw of lines) {
    const headingMatch = raw.trim().match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      parsed.push({
        level: headingMatch[1]!.length - 1,
        text: headingMatch[2]!.trim(),
      });
      continue;
    }

    const bulletMatch = raw.match(/^(\s*)[-*+]\s+(.+)$/);
    if (bulletMatch) {
      const indent = bulletMatch[1]!.length;
      parsed.push({
        level: Math.floor(indent / 2) + 1,
        text: bulletMatch[2]!.trim(),
      });
      continue;
    }

    parsed.push({ level: parsed.length === 0 ? 0 : 1, text: raw.trim() });
  }

  if (parsed.length === 0) return [];

  const nodes: MindmapNodeElement[] = [];
  const stack: Array<{ level: number; id: string; color: string }> = [];

  const first = parsed[0]!;
  const root = createElement("mindmap-node", {
    x: rootX,
    y: rootY,
    width: Math.max(150, Math.min(280, first.text.length * 9 + 44)),
    height: 48,
    text: first.text,
  }) as MindmapNodeElement;
  root.layoutDirection = "right";
  root.side = "center";
  root.branchColor = "#2563EB";
  nodes.push(root);
  stack.push({ level: first.level, id: root.id, color: "#2563EB" });

  let topBranchIndex = 0;

  for (let i = 1; i < parsed.length; i += 1) {
    const item = parsed[i]!;
    while (stack.length > 1 && stack[stack.length - 1]!.level >= item.level) {
      stack.pop();
    }

    const parent = stack[stack.length - 1] ?? stack[0]!;
    const branchColor =
      parent.id === root.id
        ? BRANCH_COLORS[topBranchIndex++ % BRANCH_COLORS.length]!
        : parent.color;

    const child = createElement("mindmap-node", {
      x: rootX + 220,
      y: rootY,
      width: Math.max(120, Math.min(260, item.text.length * 8.5 + 36)),
      height: 40,
      text: item.text,
    }) as MindmapNodeElement;
    child.parentId = parent.id;
    child.rootId = root.id;
    child.side = "right";
    child.branchColor = branchColor;
    child.strokeColor = branchColor;
    child.fontSize = 14;

    nodes.push(child);
    stack.push({ level: item.level, id: child.id, color: branchColor });
  }

  return layoutMindmapTree(nodes, root.id);
}
