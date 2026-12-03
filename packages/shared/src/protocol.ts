import { z } from "zod";
import { CanvasElementSchema } from "./elements";
import { ScenePageMetaSchema } from "./schema/scene";

export const RoomRoleSchema = z.enum(["host", "editor", "viewer"]);
export type RoomRole = z.infer<typeof RoomRoleSchema>;

export const RoomPolicySchema = z.object({
  locked: z.boolean().default(false),
  lockedByName: z.string().nullable().default(null),
  allowGuestVoice: z.boolean().default(true),
  allowGuestChat: z.boolean().default(true),
  defaultGuestRole: z.enum(["editor", "viewer"]).default("editor"),
});
export type RoomPolicy = z.infer<typeof RoomPolicySchema>;

export const DEFAULT_ROOM_POLICY: RoomPolicy = {
  locked: false,
  lockedByName: null,
  allowGuestVoice: true,
  allowGuestChat: true,
  defaultGuestRole: "editor",
};

export const RoomChatMessageSchema = z.object({
  id: z.string(),
  senderClientId: z.string(),
  userId: z.string(),
  name: z.string(),
  username: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  color: z.string(),
  text: z.string().min(1).max(1000),
  elementRefId: z.string().nullable().default(null),
  elementRefLabel: z.string().nullable().default(null),
  reactions: z.record(z.string(), z.array(z.string())).default({}),
  createdAt: z.string(),
});
export type RoomChatMessage = z.infer<typeof RoomChatMessageSchema>;

export const CollaboratorPresenceSchema = z.object({
  clientId: z.string(),
  userId: z.string(),
  name: z.string(),
  username: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().default(null),
  color: z.string(),
  role: RoomRoleSchema.default("editor"),
  inVoice: z.boolean().default(false),
  isMuted: z.boolean().default(true),
  isSpeaking: z.boolean().default(false),
  listenOnly: z.boolean().default(false),
  selectedElementIds: z.array(z.string()).default([]),
  followingClientId: z.string().nullable().default(null),
  viewport: z
    .object({
      scrollX: z.number(),
      scrollY: z.number(),
      zoom: z.number(),
    })
    .optional(),
});
export type CollaboratorPresence = z.infer<typeof CollaboratorPresenceSchema>;

export const CursorPayloadSchema = z.object({
  x: z.number(),
  y: z.number(),
  pointerDown: z.boolean().default(false),
  tool: z.string().optional(),
  cursorChat: z.string().max(120).optional(),
});
export type CursorPayload = z.infer<typeof CursorPayloadSchema>;

export const TimerSyncStateSchema = z.object({
  status: z.enum(["idle", "running", "paused"]).default("idle"),
  durationSec: z.number().int().min(0).max(7200).default(300),
  remainingSec: z.number().int().min(0).max(7200).default(300),
  endsAt: z.number().int().nullable().default(null),
  startedBy: z.string().nullable().default(null),
});
export type TimerSyncState = z.infer<typeof TimerSyncStateSchema>;

export const WsClientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("join"),
    boardId: z.string(),
    user: z.object({
      userId: z.string(),
      name: z.string(),
      color: z.string(),
      avatarUrl: z.string().nullable().default(null),
    }),
  }),
  z.object({
    type: z.literal("cursor"),
    cursor: CursorPayloadSchema,
    selectedElementIds: z.array(z.string()).optional(),
  }),
  z.object({
    type: z.literal("scene-delta"),
    seq: z.number().int(),
    elements: z.array(CanvasElementSchema),
  }),
  z.object({
    type: z.literal("scene-request-sync"),
  }),
  z.object({
    type: z.literal("follow-user"),
    targetClientId: z.string().nullable(),
  }),
  z.object({
    type: z.literal("viewport"),
    scrollX: z.number(),
    scrollY: z.number(),
    zoom: z.number(),
  }),
  z.object({
    type: z.literal("laser"),
    points: z.array(z.object({ x: z.number(), y: z.number(), ts: z.number() })),
  }),
  z.object({
    type: z.literal("timer-sync"),
    timer: TimerSyncStateSchema,
  }),
  z.object({
    type: z.literal("spotlight"),
    active: z.boolean(),
    scrollX: z.number(),
    scrollY: z.number(),
    zoom: z.number(),
  }),
  z.object({
    type: z.literal("pages-update"),
    pages: z.array(ScenePageMetaSchema).min(1),
  }),
  z.object({
    type: z.literal("comment-event"),
    action: z.enum(["created", "updated", "deleted"]),
    commentId: z.string(),
  }),
  z.object({
    type: z.literal("chat-send"),
    text: z.string().min(1).max(1000),
    elementRefId: z.string().nullable().optional(),
    elementRefLabel: z.string().max(120).nullable().optional(),
  }),
  z.object({
    type: z.literal("chat-react"),
    messageId: z.string(),
    emoji: z.string().min(1).max(16),
  }),
  z.object({
    type: z.literal("chat-typing"),
    isTyping: z.boolean(),
  }),
  z.object({
    type: z.literal("room-policy-update"),
    locked: z.boolean().optional(),
    allowGuestVoice: z.boolean().optional(),
    allowGuestChat: z.boolean().optional(),
    defaultGuestRole: z.enum(["editor", "viewer"]).optional(),
  }),
  z.object({
    type: z.literal("member-role-update"),
    targetClientId: z.string(),
    role: z.enum(["editor", "viewer"]).optional(),
    forceMute: z.boolean().optional(),
    kick: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("voice-join"),
    muted: z.boolean().default(false),
    listenOnly: z.boolean().default(false),
  }),
  z.object({
    type: z.literal("voice-leave"),
  }),
  z.object({
    type: z.literal("voice-state"),
    muted: z.boolean(),
    speaking: z.boolean(),
    listenOnly: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("voice-signal"),
    targetClientId: z.string(),
    signalType: z.enum(["offer", "answer", "ice"]),
    payload: z.unknown(),
  }),
  z.object({
    type: z.literal("ping"),
    ts: z.number(),
  }),
]);
export type WsClientMessage = z.infer<typeof WsClientMessageSchema>;

export const WsServerMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("room-init"),
    clientId: z.string(),
    boardId: z.string(),
    revision: z.number().int(),
    readOnly: z.boolean().default(false),
    role: RoomRoleSchema.default("editor"),
    policy: RoomPolicySchema.optional(),
    elements: z.array(CanvasElementSchema),
    collaborators: z.array(CollaboratorPresenceSchema),
    pages: z.array(ScenePageMetaSchema).optional(),
    timer: TimerSyncStateSchema.optional(),
    chatHistory: z.array(RoomChatMessageSchema).optional(),
  }),
  z.object({
    type: z.literal("presence"),
    collaborators: z.array(CollaboratorPresenceSchema),
  }),
  z.object({
    type: z.literal("cursor"),
    clientId: z.string(),
    cursor: CursorPayloadSchema,
    selectedElementIds: z.array(z.string()).optional(),
  }),
  z.object({
    type: z.literal("scene-delta"),
    senderClientId: z.string(),
    revision: z.number().int(),
    elements: z.array(CanvasElementSchema),
  }),
  z.object({
    type: z.literal("ack"),
    seq: z.number().int(),
    revision: z.number().int(),
  }),
  z.object({
    type: z.literal("viewport"),
    clientId: z.string(),
    scrollX: z.number(),
    scrollY: z.number(),
    zoom: z.number(),
  }),
  z.object({
    type: z.literal("laser"),
    clientId: z.string(),
    points: z.array(z.object({ x: z.number(), y: z.number(), ts: z.number() })),
  }),
  z.object({
    type: z.literal("timer-sync"),
    timer: TimerSyncStateSchema,
  }),
  z.object({
    type: z.literal("spotlight"),
    clientId: z.string(),
    presenterName: z.string(),
    active: z.boolean(),
    scrollX: z.number(),
    scrollY: z.number(),
    zoom: z.number(),
  }),
  z.object({
    type: z.literal("pages-update"),
    senderClientId: z.string(),
    pages: z.array(ScenePageMetaSchema),
  }),
  z.object({
    type: z.literal("comment-event"),
    senderClientId: z.string(),
    action: z.enum(["created", "updated", "deleted"]),
    commentId: z.string(),
  }),
  z.object({
    type: z.literal("room-policy"),
    policy: RoomPolicySchema,
    effectiveReadOnly: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("role-updated"),
    role: RoomRoleSchema,
    readOnly: z.boolean(),
    forceMute: z.boolean().optional(),
    reason: z.string().optional(),
  }),
  z.object({
    type: z.literal("kicked"),
    reason: z.string(),
  }),
  z.object({
    type: z.literal("chat-message"),
    message: RoomChatMessageSchema,
  }),
  z.object({
    type: z.literal("chat-reaction"),
    messageId: z.string(),
    reactions: z.record(z.string(), z.array(z.string())),
  }),
  z.object({
    type: z.literal("chat-typing"),
    clientId: z.string(),
    name: z.string(),
    isTyping: z.boolean(),
  }),
  z.object({
    type: z.literal("voice-signal"),
    fromClientId: z.string(),
    signalType: z.enum(["offer", "answer", "ice"]),
    payload: z.unknown(),
  }),
  z.object({
    type: z.literal("pong"),
    ts: z.number(),
  }),
  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string(),
  }),
]);
export type WsServerMessage = z.infer<typeof WsServerMessageSchema>;
