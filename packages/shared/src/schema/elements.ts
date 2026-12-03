import { z } from "zod";

export const FillStyleSchema = z.enum(["hachure", "cross-hatch", "solid", "dots"]);
export type FillStyle = z.infer<typeof FillStyleSchema>;

export const StrokeStyleSchema = z.enum(["solid", "dashed", "dotted"]);
export type StrokeStyle = z.infer<typeof StrokeStyleSchema>;

export const RoughnessSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export type Roughness = z.infer<typeof RoughnessSchema>;

export const ArrowheadSchema = z.enum([
  "none",
  "arrow",
  "triangle",
  "dot",
  "bar",
  "diamond",
]);
export type Arrowhead = z.infer<typeof ArrowheadSchema>;

export const ArrowRoutingSchema = z.enum(["straight", "curved", "elbowed"]);
export type ArrowRouting = z.infer<typeof ArrowRoutingSchema>;

export const TextAlignSchema = z.enum(["left", "center", "right"]);
export type TextAlign = z.infer<typeof TextAlignSchema>;

export const VerticalAlignSchema = z.enum(["top", "middle", "bottom"]);
export type VerticalAlign = z.infer<typeof VerticalAlignSchema>;

export const FontFamilySchema = z.enum(["hand", "sans", "mono"]);
export type FontFamily = z.infer<typeof FontFamilySchema>;

export const PointSchema = z.tuple([z.number(), z.number()]);
export type Point = z.infer<typeof PointSchema>;

export const BoundElementRefSchema = z.object({
  id: z.string(),
  type: z.enum(["arrow", "line", "text"]),
});
export type BoundElementRef = z.infer<typeof BoundElementRefSchema>;

export const ElementBindingSchema = z.object({
  elementId: z.string(),
  focus: z.number().min(-1).max(1).default(0),
  gap: z.number().min(0).default(4),
  fixedPoint: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
});
export type ElementBinding = z.infer<typeof ElementBindingSchema>;

export const BaseElementSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  angle: z.number().default(0),
  strokeColor: z.string().default("#09090B"),
  backgroundColor: z.string().default("transparent"),
  fillStyle: FillStyleSchema.default("solid"),
  strokeWidth: z.number().min(0.5).max(32).default(2),
  strokeStyle: StrokeStyleSchema.default("solid"),
  roughness: z.number().min(0).max(2).default(1),
  opacity: z.number().min(0).max(100).default(100),
  roundness: z.number().min(0).max(64).default(8),
  seed: z.number().int(),
  version: z.number().int().min(1).default(1),
  versionNonce: z.number().int(),
  isDeleted: z.boolean().default(false),
  groupIds: z.array(z.string()).default([]),
  frameId: z.string().nullable().default(null),
  boundElements: z.array(BoundElementRefSchema).nullable().default(null),
  locked: z.boolean().default(false),
  link: z.string().nullable().default(null),
  zIndex: z.string().default("a0"),
  updatedAt: z.number().int(),
  pageId: z.string().optional(),
});

export const RectangleElementSchema = BaseElementSchema.extend({
  type: z.literal("rectangle"),
});

export const EllipseElementSchema = BaseElementSchema.extend({
  type: z.literal("ellipse"),
});

export const DiamondElementSchema = BaseElementSchema.extend({
  type: z.literal("diamond"),
});

export const StickyElementSchema = BaseElementSchema.extend({
  type: z.literal("sticky"),
  text: z.string().default(""),
  fontSize: z.number().min(10).max(72).default(16),
  fontFamily: FontFamilySchema.default("hand"),
  textAlign: TextAlignSchema.default("center"),
  verticalAlign: VerticalAlignSchema.default("middle"),
  authorName: z.string().nullable().default(null),
  votes: z.array(z.string()).default([]),
});

export const LineElementSchema = BaseElementSchema.extend({
  type: z.literal("line"),
  points: z.array(PointSchema).min(2),
  startBinding: ElementBindingSchema.nullable().default(null),
  endBinding: ElementBindingSchema.nullable().default(null),
});

export const ArrowElementSchema = BaseElementSchema.extend({
  type: z.literal("arrow"),
  points: z.array(PointSchema).min(2),
  startBinding: ElementBindingSchema.nullable().default(null),
  endBinding: ElementBindingSchema.nullable().default(null),
  startArrowhead: ArrowheadSchema.default("none"),
  endArrowhead: ArrowheadSchema.default("arrow"),
  routing: ArrowRoutingSchema.default("straight"),
  elbowed: z.boolean().default(false),
  elbowRadius: z.number().min(0).max(24).default(10),
  label: z.string().optional(),
});

export const FreedrawElementSchema = BaseElementSchema.extend({
  type: z.literal("freedraw"),
  points: z.array(PointSchema).min(1),
  pressures: z.array(z.number().min(0).max(1)).default([]),
  simulatePressure: z.boolean().default(true),
});

export const TextElementSchema = BaseElementSchema.extend({
  type: z.literal("text"),
  text: z.string(),
  fontSize: z.number().min(8).max(200).default(18),
  fontFamily: FontFamilySchema.default("hand"),
  textAlign: TextAlignSchema.default("left"),
  verticalAlign: VerticalAlignSchema.default("top"),
  lineHeight: z.number().min(0.8).max(3).default(1.35),
  containerId: z.string().nullable().default(null),
  autoResize: z.boolean().default(true),
});

export const ImageElementSchema = BaseElementSchema.extend({
  type: z.literal("image"),
  fileId: z.string(),
  status: z.enum(["pending", "saved", "error"]).default("saved"),
  scale: z.tuple([z.number(), z.number()]).default([1, 1]),
  crop: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .nullable()
    .default(null),
});

export const FrameElementSchema = BaseElementSchema.extend({
  type: z.literal("frame"),
  name: z.string().default("Frame"),
  clipChildren: z.boolean().default(true),
});

export const MindmapNodeElementSchema = BaseElementSchema.extend({
  type: z.literal("mindmap-node"),
  text: z.string().default("Topic"),
  parentId: z.string().nullable().default(null),
  rootId: z.string(),
  layoutDirection: z.enum(["left", "right", "both"]).default("right"),
  side: z.enum(["left", "right", "center"]).default("right"),
  collapsed: z.boolean().default(false),
  branchColor: z.string().default("#EB9B16"),
  fontFamily: FontFamilySchema.default("hand"),
  fontSize: z.number().min(10).max(48).default(15),
});

export const CodeBlockLanguageSchema = z.enum(["ts", "sql", "json", "mermaid", "bash"]);
export type CodeBlockLanguage = z.infer<typeof CodeBlockLanguageSchema>;

export const CodeBlockElementSchema = BaseElementSchema.extend({
  type: z.literal("code-block"),
  code: z.string().default("const arc = draw({ precision: 'high' });\nreturn arc;"),
  language: CodeBlockLanguageSchema.default("ts"),
  fontSize: z.number().min(10).max(32).default(13),
});

export const EmbedElementSchema = BaseElementSchema.extend({
  type: z.literal("embed"),
  url: z.string().url(),
  title: z.string().default("Embedded Content"),
});

export const CanvasElementSchema = z.discriminatedUnion("type", [
  RectangleElementSchema,
  EllipseElementSchema,
  DiamondElementSchema,
  StickyElementSchema,
  LineElementSchema,
  ArrowElementSchema,
  FreedrawElementSchema,
  TextElementSchema,
  ImageElementSchema,
  FrameElementSchema,
  MindmapNodeElementSchema,
  CodeBlockElementSchema,
  EmbedElementSchema,
]);

export type CanvasElement = z.infer<typeof CanvasElementSchema>;
export type CanvasElementType = CanvasElement["type"];

export type RectangleElement = z.infer<typeof RectangleElementSchema>;
export type EllipseElement = z.infer<typeof EllipseElementSchema>;
export type DiamondElement = z.infer<typeof DiamondElementSchema>;
export type StickyElement = z.infer<typeof StickyElementSchema>;
export type LineElement = z.infer<typeof LineElementSchema>;
export type ArrowElement = z.infer<typeof ArrowElementSchema>;
export type FreedrawElement = z.infer<typeof FreedrawElementSchema>;
export type TextElement = z.infer<typeof TextElementSchema>;
export type ImageElement = z.infer<typeof ImageElementSchema>;
export type FrameElement = z.infer<typeof FrameElementSchema>;
export type MindmapNodeElement = z.infer<typeof MindmapNodeElementSchema>;
export type CodeBlockElement = z.infer<typeof CodeBlockElementSchema>;
export type EmbedElement = z.infer<typeof EmbedElementSchema>;
