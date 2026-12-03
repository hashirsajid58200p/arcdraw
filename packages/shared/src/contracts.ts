import { z } from "zod";
import { LibraryItemSchema, SceneDataSchema } from "./schema/index";

export const UserRoleSchema = z.enum(["owner", "editor", "viewer"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const BoardAccessLevelSchema = z.enum(["private", "link_view", "link_edit"]);
export type BoardAccessLevel = z.infer<typeof BoardAccessLevelSchema>;

export const UserDtoSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  avatarColor: z.string(),
  isDummy: z.boolean(),
  emailVerified: z.boolean().default(true),
  oauthProvider: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type UserDto = z.infer<typeof UserDtoSchema>;

export const RegisterInputSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80),
  password: z.string().min(6).max(128),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const LoginInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const VerifyEmailInputSchema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(12),
});
export type VerifyEmailInput = z.infer<typeof VerifyEmailInputSchema>;

export const WorkspaceMemberDtoSchema = z.object({
  workspaceId: z.string(),
  userId: z.string(),
  role: UserRoleSchema,
  name: z.string(),
  email: z.string(),
  avatarColor: z.string(),
  joinedAt: z.string(),
});
export type WorkspaceMemberDto = z.infer<typeof WorkspaceMemberDtoSchema>;

export const WorkspaceInviteDtoSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  email: z.string().email(),
  role: z.enum(["editor", "viewer"]),
  token: z.string(),
  invitedBy: z.string(),
  expiresAt: z.string(),
  createdAt: z.string(),
});
export type WorkspaceInviteDto = z.infer<typeof WorkspaceInviteDtoSchema>;

export const CreateInviteInputSchema = z.object({
  email: z.string().email(),
  role: z.enum(["editor", "viewer"]).default("editor"),
});
export type CreateInviteInput = z.infer<typeof CreateInviteInputSchema>;

export const UpdateMemberRoleInputSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});
export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleInputSchema>;

export const UpdateFolderInputSchema = z.object({
  name: z.string().min(1).max(80),
});
export type UpdateFolderInput = z.infer<typeof UpdateFolderInputSchema>;

export const BoardCommentDtoSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  pageId: z.string(),
  x: z.number(),
  y: z.number(),
  authorId: z.string(),
  authorName: z.string(),
  authorColor: z.string(),
  body: z.string(),
  parentId: z.string().nullable(),
  resolved: z.boolean(),
  createdAt: z.string(),
});
export type BoardCommentDto = z.infer<typeof BoardCommentDtoSchema>;

export const CreateCommentInputSchema = z.object({
  pageId: z.string().default("page-1"),
  x: z.number(),
  y: z.number(),
  body: z.string().min(1).max(1500),
  parentId: z.string().nullable().optional(),
});
export type CreateCommentInput = z.infer<typeof CreateCommentInputSchema>;

export const UpdateCommentInputSchema = z.object({
  resolved: z.boolean().optional(),
  body: z.string().min(1).max(1500).optional(),
});
export type UpdateCommentInput = z.infer<typeof UpdateCommentInputSchema>;

export const WorkspaceDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  ownerId: z.string(),
  role: UserRoleSchema,
  createdAt: z.string(),
});
export type WorkspaceDto = z.infer<typeof WorkspaceDtoSchema>;

export const FolderDtoSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  createdAt: z.string(),
});
export type FolderDto = z.infer<typeof FolderDtoSchema>;

export const BoardSummaryDtoSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  folderId: z.string().nullable(),
  title: z.string(),
  thumbnailDataUrl: z.string().nullable(),
  isStarred: z.boolean(),
  isTrashed: z.boolean(),
  trashedAt: z.string().nullable(),
  accessLevel: BoardAccessLevelSchema,
  shareToken: z.string().nullable(),
  elementCount: z.number().int(),
  createdBy: z.string(),
  updatedAt: z.string(),
  createdAt: z.string(),
});
export type BoardSummaryDto = z.infer<typeof BoardSummaryDtoSchema>;

export const CreateBoardInputSchema = z.object({
  workspaceId: z.string().min(1).optional(),
  folderId: z.string().nullable().optional(),
  title: z.string().min(1).max(120).default("Untitled Board"),
  initialScene: SceneDataSchema.optional(),
});
export type CreateBoardInput = z.infer<typeof CreateBoardInputSchema>;

export const UpdateBoardInputSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  folderId: z.string().nullable().optional(),
  isStarred: z.boolean().optional(),
  isTrashed: z.boolean().optional(),
  thumbnailDataUrl: z.string().nullable().optional(),
  accessLevel: BoardAccessLevelSchema.optional(),
});
export type UpdateBoardInput = z.infer<typeof UpdateBoardInputSchema>;

export const SaveBoardSceneInputSchema = z.object({
  scene: SceneDataSchema,
  label: z.string().max(80).optional(),
  thumbnailDataUrl: z.string().nullable().optional(),
  createVersionSnapshot: z.boolean().optional(),
});
export type SaveBoardSceneInput = z.infer<typeof SaveBoardSceneInputSchema>;

export const BoardSnapshotDtoSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  version: z.number().int(),
  createdBy: z.string(),
  label: z.string().nullable(),
  createdAt: z.string(),
});
export type BoardSnapshotDto = z.infer<typeof BoardSnapshotDtoSchema>;

export const ShareBoardInputSchema = z.object({
  accessLevel: BoardAccessLevelSchema,
  regenerateToken: z.boolean().optional(),
});
export type ShareBoardInput = z.infer<typeof ShareBoardInputSchema>;

export const CustomLibraryDtoSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  items: z.array(LibraryItemSchema),
  createdAt: z.string(),
});
export type CustomLibraryDto = z.infer<typeof CustomLibraryDtoSchema>;

export const CreateCustomLibraryInputSchema = z.object({
  name: z.string().min(1).max(80),
  items: z.array(LibraryItemSchema).default([]),
});
export type CreateCustomLibraryInput = z.infer<typeof CreateCustomLibraryInputSchema>;

export const AiProviderIdSchema = z.enum([
  "groq",
  "openai",
  "gemini",
  "anthropic",
  "xai",
  "deepseek",
  "mistral",
  "openrouter",
  "qwen",
  "together",
  "cerebras",
  "fireworks",
  "perplexity",
  "cohere",
  "sambanova",
  "ollama",
  "custom",
]);
export type AiProviderId = z.infer<typeof AiProviderIdSchema>;

export const AiDiagramRequestSchema = z.object({
  prompt: z.string().min(3).max(4000),
  mode: z
    .enum(["flowchart", "mindmap", "architecture", "wireframe", "explain", "wireframe-code", "cluster"])
    .default("flowchart"),
  contextJson: z.string().max(24000).optional(),
  provider: AiProviderIdSchema.optional().default("gemini"),
  apiKeyOverride: z.string().max(256).optional(),
});
export type AiDiagramRequest = z.infer<typeof AiDiagramRequestSchema>;

export const ClaimLocalProfileInputSchema = z.object({
  id: z.string().min(3).max(64).optional(),
  username: z.string().min(3).max(24),
  displayName: z.string().trim().min(1).max(40),
  avatarId: z.string().min(1).max(32),
  avatarColor: z.string().min(4).max(16).default("#EB9B16"),
});
export type ClaimLocalProfileInput = z.infer<typeof ClaimLocalProfileInputSchema>;

export const UpdateLocalProfileInputSchema = z.object({
  username: z.string().min(3).max(24).optional(),
  displayName: z.string().trim().min(1).max(40).optional(),
  avatarId: z.string().min(1).max(32).optional(),
  avatarColor: z.string().min(4).max(16).optional(),
});
export type UpdateLocalProfileInput = z.infer<typeof UpdateLocalProfileInputSchema>;

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  app: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  services: z.object({
    d1: z.enum(["ok", "error"]),
    kv: z.enum(["ok", "unconfigured"]),
    durableObjects: z.enum(["ok", "unconfigured"]),
  }),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
