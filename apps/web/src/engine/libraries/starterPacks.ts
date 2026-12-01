import type { CanvasElement, TextElement } from "@unamed/shared";
import { createElement } from "../elementFactory";

export interface StencilPack {
  id: string;
  name: string;
  description: string;
  buildElements: (x: number, y: number) => CanvasElement[];
}

function createLabeledBox(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill: string,
  shape: "rectangle" | "ellipse" | "diamond" = "rectangle",
): CanvasElement[] {
  const box = createElement(shape, { x, y, width: w, height: h });
  box.backgroundColor = fill;
  box.strokeColor = "#09090B";

  const txt = createElement("text", {
    x,
    y,
    width: w,
    height: h,
    text: label,
  }) as TextElement;
  txt.containerId = box.id;
  txt.fontSize = 14;
  txt.textAlign = "center";
  txt.verticalAlign = "middle";
  txt.autoResize = false;

  box.boundElements = [{ id: txt.id, type: "text" }];
  return [box, txt];
}

export const STARTER_STENCIL_PACKS: StencilPack[] = [
  {
    id: "pack-sys-api",
    name: "API & Worker Service",
    description: "Edge API + D1 database block",
    buildElements: (x, y) => [
      ...createLabeledBox(x, y, 160, 72, "Edge Worker", "#EFF6FF", "rectangle"),
      ...createLabeledBox(x + 220, y, 150, 72, "D1 SQLite", "#ECFDF5", "ellipse"),
    ],
  },
  {
    id: "pack-flow-decision",
    name: "Decision Branch",
    description: "Diamond condition + outcome box",
    buildElements: (x, y) => [
      ...createLabeledBox(x, y, 140, 100, "Valid?", "#FEF3C7", "diamond"),
      ...createLabeledBox(x + 200, y + 14, 150, 72, "Process", "#EFF6FF", "rectangle"),
    ],
  },
  {
    id: "pack-wireframe-card",
    name: "Wireframe Card",
    description: "Clean UI surface + CTA block",
    buildElements: (x, y) => [
      ...createLabeledBox(x, y, 240, 140, "Card Container", "#F4F4F5", "rectangle"),
      ...createLabeledBox(x + 20, y + 88, 110, 34, "Action", "#EFF6FF", "rectangle"),
    ],
  },
  {
    id: "pack-sticky-cluster",
    name: "Retro Sticky Pair",
    description: "Two sticky notes for brainstorming",
    buildElements: (x, y) => [
      createElement("sticky", { x, y, width: 160, height: 140, text: "What went well" }),
      createElement("sticky", { x: x + 180, y, width: 160, height: 140, text: "Action items" }),
    ],
  },
];
