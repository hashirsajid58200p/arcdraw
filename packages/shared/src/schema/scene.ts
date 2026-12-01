import { z } from "zod";
import {
  CanvasElementSchema,
  FillStyleSchema,
  FontFamilySchema,
  StrokeStyleSchema,
  TextAlignSchema,
} from "./elements";

export const ViewportStateSchema = z.object({
  scrollX: z.number().default(0),
  scrollY: z.number().default(0),
  zoom: z.number().min(0.05).max(16).default(1),
});
export type ViewportState = z.infer<typeof ViewportStateSchema>;

export const SceneFileMetadataSchema = z.object({
  id: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  dataURL: z.string().optional(),
  created: z.number().int(),
});
export type SceneFileMetadata = z.infer<typeof SceneFileMetadataSchema>;

export const AppStateSchema = z.object({
  viewBackgroundColor: z.string().default("#FFFFFF"),
  gridEnabled: z.boolean().default(true),
  gridSize: z.number().int().default(20),
  theme: z.enum(["light", "dark"]).default("light"),
  currentItemStrokeColor: z.string().default("#09090B"),
  currentItemBackgroundColor: z.string().default("transparent"),
  currentItemFillStyle: FillStyleSchema.default("solid"),
  currentItemStrokeWidth: z.number().default(2),
  currentItemStrokeStyle: StrokeStyleSchema.default("solid"),
  currentItemRoughness: z.number().default(1),
  currentItemOpacity: z.number().default(100),
  currentItemRoundness: z.number().default(8),
  currentItemFontFamily: FontFamilySchema.default("sans"),
  currentItemFontSize: z.number().default(18),
  currentItemTextAlign: TextAlignSchema.default("left"),
});
export type AppState = z.infer<typeof AppStateSchema>;

export const DEFAULT_APP_STATE: AppState = AppStateSchema.parse({});

export const ScenePageMetaSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
});
export type ScenePageMeta = z.infer<typeof ScenePageMetaSchema>;

export const SceneDataSchema = z.object({
  schemaVersion: z.number().int().default(1),
  elements: z.array(CanvasElementSchema).default([]),
  pages: z.array(ScenePageMetaSchema).optional(),
  activePageId: z.string().optional(),
  appState: AppStateSchema.default(DEFAULT_APP_STATE),
  files: z.record(z.string(), SceneFileMetadataSchema).default({}),
});
export type SceneData = z.infer<typeof SceneDataSchema>;

export const DEFAULT_SCENE_DATA: SceneData = {
  schemaVersion: 1,
  elements: [],
  pages: [{ id: "page-1", name: "Page 1" }],
  activePageId: "page-1",
  appState: DEFAULT_APP_STATE,
  files: {},
};

export const LibraryItemSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(80),
  elements: z.array(CanvasElementSchema),
  created: z.number().int(),
});
export type LibraryItem = z.infer<typeof LibraryItemSchema>;
