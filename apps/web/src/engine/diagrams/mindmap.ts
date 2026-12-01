import type { CanvasElement, MindmapNodeElement } from "@unamed/shared";
import { bumpElementVersion, createElement } from "../elementFactory";

const BRANCH_COLORS = [
  "#2563EB",
  "#059669",
  "#D97706",
  "#7C3AED",
  "#E11D48",
  "#0891B2",
];

const H_GAP = 72;
const V_GAP = 18;

interface TreeNode {
  el: MindmapNodeElement;
  children: TreeNode[];
  subtreeHeight: number;
}

function buildTree(
  nodes: MindmapNodeElement[],
  rootId: string,
): TreeNode | null {
  const map = new Map<string, TreeNode>();
  for (const el of nodes) {
    if (el.rootId === rootId && !el.isDeleted) {
      map.set(el.id, { el, children: [], subtreeHeight: el.height });
    }
  }
  const root = map.get(rootId);
  if (!root) return null;

  for (const item of map.values()) {
    if (item.el.parentId && map.has(item.el.parentId)) {
      map.get(item.el.parentId)!.children.push(item);
    }
  }

  const measure = (node: TreeNode): number => {
    if (node.el.collapsed || node.children.length === 0) {
      node.subtreeHeight = node.el.height;
      return node.subtreeHeight;
    }
    const childrenHeight =
      node.children.reduce((acc, c) => acc + measure(c), 0) +
      V_GAP * Math.max(0, node.children.length - 1);
    node.subtreeHeight = Math.max(node.el.height, childrenHeight);
    return node.subtreeHeight;
  };

  measure(root);
  return root;
}

export function layoutMindmapTree(
  elements: CanvasElement[],
  rootId: string,
): CanvasElement[] {
  const mindNodes = elements.filter(
    (e): e is MindmapNodeElement => e.type === "mindmap-node" && !e.isDeleted,
  );
  const tree = buildTree(mindNodes, rootId);
  if (!tree) return elements;

  const updates = new Map<string, { x: number; y: number; side: "left" | "right" | "center" }>();

  const placeSubtree = (
    node: TreeNode,
    x: number,
    centerY: number,
    direction: "left" | "right",
  ) => {
    updates.set(node.el.id, {
      x,
      y: centerY - node.el.height / 2,
      side: direction,
    });

    if (node.el.collapsed || node.children.length === 0) return;

    const totalH =
      node.children.reduce((s, c) => s + c.subtreeHeight, 0) +
      V_GAP * Math.max(0, node.children.length - 1);
    let cursorY = centerY - totalH / 2;

    for (const child of node.children) {
      const childCenterY = cursorY + child.subtreeHeight / 2;
      const childX =
        direction === "right"
          ? x + node.el.width + H_GAP
          : x - H_GAP - child.el.width;
      placeSubtree(child, childX, childCenterY, direction);
      cursorY += child.subtreeHeight + V_GAP;
    }
  };

  const rootCenterY = tree.el.y + tree.el.height / 2;
  updates.set(tree.el.id, { x: tree.el.x, y: tree.el.y, side: "center" });

  if (!tree.el.collapsed && tree.children.length > 0) {
    const dir = tree.el.layoutDirection;
    if (dir === "both" && tree.children.length > 1) {
      const rightChildren = tree.children.filter((_, idx) => idx % 2 === 0);
      const leftChildren = tree.children.filter((_, idx) => idx % 2 === 1);

      const layoutSide = (list: TreeNode[], side: "left" | "right") => {
        const totalH =
          list.reduce((s, c) => s + c.subtreeHeight, 0) +
          V_GAP * Math.max(0, list.length - 1);
        let cursorY = rootCenterY - totalH / 2;
        for (const child of list) {
          const childCenterY = cursorY + child.subtreeHeight / 2;
          const childX =
            side === "right"
              ? tree.el.x + tree.el.width + H_GAP
              : tree.el.x - H_GAP - child.el.width;
          placeSubtree(child, childX, childCenterY, side);
          cursorY += child.subtreeHeight + V_GAP;
        }
      };
      layoutSide(rightChildren, "right");
      layoutSide(leftChildren, "left");
    } else {
      const side: "left" | "right" = dir === "left" ? "left" : "right";
      const totalH =
        tree.children.reduce((s, c) => s + c.subtreeHeight, 0) +
        V_GAP * Math.max(0, tree.children.length - 1);
      let cursorY = rootCenterY - totalH / 2;
      for (const child of tree.children) {
        const childCenterY = cursorY + child.subtreeHeight / 2;
        const childX =
          side === "right"
            ? tree.el.x + tree.el.width + H_GAP
            : tree.el.x - H_GAP - child.el.width;
        placeSubtree(child, childX, childCenterY, side);
        cursorY += child.subtreeHeight + V_GAP;
      }
    }
  }

  return elements.map((el) => {
    const pos = updates.get(el.id);
    if (!pos || el.type !== "mindmap-node") return el;
    return bumpElementVersion({ ...el, x: pos.x, y: pos.y, side: pos.side });
  });
}

export function addMindmapChild(
  elements: CanvasElement[],
  parentId: string,
  text = "Subtopic",
): { elements: CanvasElement[]; newNodeId: string } {
  const parent = elements.find(
    (e): e is MindmapNodeElement => e.id === parentId && e.type === "mindmap-node",
  );
  if (!parent) return { elements, newNodeId: "" };

  const siblingCount = elements.filter(
    (e) => e.type === "mindmap-node" && !e.isDeleted && e.parentId === parentId,
  ).length;
  const color =
    parent.parentId === null
      ? BRANCH_COLORS[siblingCount % BRANCH_COLORS.length]!
      : parent.branchColor;

  const child = createElement("mindmap-node", {
    x: parent.x + parent.width + H_GAP,
    y: parent.y,
    width: Math.max(120, Math.min(240, text.length * 9 + 36)),
    height: 40,
    text,
    ...(parent.pageId ? { pageId: parent.pageId } : {}),
  }) as MindmapNodeElement;

  child.parentId = parent.id;
  child.rootId = parent.rootId;
  child.side = parent.side === "left" ? "left" : "right";
  child.branchColor = color;
  child.strokeColor = color;
  child.fontSize = 14;

  const uncollapsed = elements.map((el) =>
    el.id === parent.id && el.type === "mindmap-node" && el.collapsed
      ? bumpElementVersion({ ...el, collapsed: false })
      : el,
  );

  const next = layoutMindmapTree([...uncollapsed, child], parent.rootId);
  return { elements: next, newNodeId: child.id };
}

export function addMindmapSibling(
  elements: CanvasElement[],
  nodeId: string,
  text = "Sibling Topic",
): { elements: CanvasElement[]; newNodeId: string } {
  const node = elements.find(
    (e): e is MindmapNodeElement => e.id === nodeId && e.type === "mindmap-node",
  );
  if (!node) return { elements, newNodeId: "" };
  const targetParentId = node.parentId ?? node.id;
  return addMindmapChild(elements, targetParentId, text);
}

export function toggleMindmapCollapse(
  elements: CanvasElement[],
  nodeId: string,
): CanvasElement[] {
  const target = elements.find(
    (e): e is MindmapNodeElement => e.id === nodeId && e.type === "mindmap-node",
  );
  if (!target) return elements;
  const toggled = elements.map((el) =>
    el.id === nodeId && el.type === "mindmap-node"
      ? bumpElementVersion({ ...el, collapsed: !el.collapsed })
      : el,
  );
  return layoutMindmapTree(toggled, target.rootId);
}
