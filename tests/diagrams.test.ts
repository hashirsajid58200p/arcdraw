import { describe, expect, it } from "vitest";
import { mermaidToCanvasElements } from "@/engine/diagrams/mermaid";
import { markdownToMindmapElements } from "@/engine/diagrams/markdownMindmap";
import { addMindmapChild, addMindmapSibling } from "@/engine/diagrams/mindmap";
import { createElement } from "@/engine/elementFactory";
import type { MindmapNodeElement } from "@unamed/shared";

describe("Mermaid & Markdown Mindmap Converters", () => {
  it("converts Mermaid flowchart syntax into shapes, bound labels, and bound arrows", () => {
    const elements = mermaidToCanvasElements(`
      flowchart TD
        A[Client] -->|HTTPS| B(Edge Worker)
        B --> C{Valid?}
    `);
    const shapes = elements.filter(
      (e) => e.type === "rectangle" || e.type === "ellipse" || e.type === "diamond",
    );
    const arrows = elements.filter((e) => e.type === "arrow");
    expect(shapes).toHaveLength(3);
    expect(arrows).toHaveLength(2);
  });

  it("converts indented Markdown into a laid-out native mindmap tree", () => {
    const nodes = markdownToMindmapElements(`
      # Core Topic
      - Branch A
        - Leaf A1
      - Branch B
    `);
    expect(nodes).toHaveLength(4);
    const root = nodes.find((n) => n.type === "mindmap-node" && n.parentId === null) as MindmapNodeElement;
    expect(root.text).toBe("Core Topic");
  });

  it("adds child and sibling mindmap nodes and re-lays out tree without overlap", () => {
    const root = createElement("mindmap-node", { x: 100, y: 200, text: "Root" });
    const c1 = addMindmapChild([root], root.id, "Child 1");
    expect(c1.elements).toHaveLength(2);
    const c2 = addMindmapSibling(c1.elements, c1.newNodeId, "Child 2");
    expect(c2.elements).toHaveLength(3);
    const nodes = c2.elements as MindmapNodeElement[];
    expect(nodes[1]!.y).not.toBe(nodes[2]!.y);
  });
});
