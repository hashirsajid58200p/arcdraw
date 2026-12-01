import { create } from "zustand";
import {
  DEFAULT_ROOM_POLICY,
  type CollaboratorPresence,
  type CursorPayload,
  type RoomChatMessage,
  type RoomPolicy,
  type RoomRole,
  type TimerSyncState,
} from "@unamed/shared";

interface RemoteLaserTrail {
  clientId: string;
  points: Array<{ x: number; y: number; ts: number }>;
}

export interface LocalVoiceState {
  inVoice: boolean;
  muted: boolean;
  speaking: boolean;
  listenOnly: boolean;
  autoplayBlocked: boolean;
}

const DEFAULT_VOICE_STATE: LocalVoiceState = {
  inVoice: false,
  muted: true,
  speaking: false,
  listenOnly: false,
  autoplayBlocked: false,
};

interface CollabStoreState {
  connected: boolean;
  clientId: string | null;
  localRole: RoomRole;
  roomPolicy: RoomPolicy;
  collaborators: CollaboratorPresence[];
  cursors: Record<string, CursorPayload>;
  followingClientId: string | null;
  spotlightHostName: string | null;
  timer: TimerSyncState;
  remoteLaserTrails: RemoteLaserTrail[];
  commentVersion: number;
  chatMessages: RoomChatMessage[];
  unreadChatCount: number;
  chatDrawerOpen: boolean;
  typingUsers: Record<string, string>;
  voiceState: LocalVoiceState;
  kickedReason: string | null;
  setConnected: (connected: boolean) => void;
  setClientId: (clientId: string | null) => void;
  setLocalRole: (role: RoomRole) => void;
  setRoomPolicy: (policy: RoomPolicy) => void;
  setCollaborators: (collaborators: CollaboratorPresence[]) => void;
  updateCursor: (clientId: string, cursor: CursorPayload) => void;
  setFollowingClientId: (clientId: string | null) => void;
  setSpotlightHostName: (name: string | null) => void;
  setTimer: (timer: TimerSyncState) => void;
  pushRemoteLaser: (clientId: string, points: Array<{ x: number; y: number; ts: number }>) => void;
  bumpCommentVersion: () => void;
  setChatHistory: (messages: RoomChatMessage[]) => void;
  appendChatMessage: (message: RoomChatMessage, isLocalSender: boolean) => void;
  updateChatReaction: (messageId: string, reactions: Record<string, string[]>) => void;
  setChatDrawerOpen: (open: boolean) => void;
  clearUnreadChat: () => void;
  setTypingUser: (clientId: string, name: string, isTyping: boolean) => void;
  setVoiceState: (patch: Partial<LocalVoiceState>) => void;
  setKickedReason: (reason: string | null) => void;
  resetRoomState: () => void;
}

export const useCollabStore = create<CollabStoreState>((set) => ({
  connected: false,
  clientId: null,
  localRole: "editor",
  roomPolicy: { ...DEFAULT_ROOM_POLICY },
  collaborators: [],
  cursors: {},
  followingClientId: null,
  spotlightHostName: null,
  timer: {
    status: "idle",
    durationSec: 300,
    remainingSec: 300,
    endsAt: null,
    startedBy: null,
  },
  remoteLaserTrails: [],
  commentVersion: 0,
  chatMessages: [],
  unreadChatCount: 0,
  chatDrawerOpen: false,
  typingUsers: {},
  voiceState: { ...DEFAULT_VOICE_STATE },
  kickedReason: null,

  setConnected: (connected) => set({ connected }),
  setClientId: (clientId) => set({ clientId }),
  setLocalRole: (localRole) => set({ localRole }),
  setRoomPolicy: (roomPolicy) => set({ roomPolicy }),
  setCollaborators: (collaborators) => set({ collaborators }),
  updateCursor: (clientId, cursor) =>
    set((state) => ({ cursors: { ...state.cursors, [clientId]: cursor } })),
  setFollowingClientId: (followingClientId) => set({ followingClientId }),
  setSpotlightHostName: (spotlightHostName) => set({ spotlightHostName }),
  setTimer: (timer) => set({ timer }),
  pushRemoteLaser: (clientId, points) =>
    set((state) => {
      const cutoff = Date.now() - 1200;
      const filtered = state.remoteLaserTrails.filter(
        (t) => t.points.some((p) => p.ts > cutoff),
      );
      return {
        remoteLaserTrails: [...filtered.slice(-12), { clientId, points }],
      };
    }),
  bumpCommentVersion: () => set((state) => ({ commentVersion: state.commentVersion + 1 })),
  setChatHistory: (chatMessages) => set({ chatMessages }),
  appendChatMessage: (message, isLocalSender) =>
    set((state) => {
      if (state.chatMessages.some((m) => m.id === message.id)) {
        return state;
      }
      const nextMessages = [...state.chatMessages, message].slice(-200);
      const nextUnread =
        isLocalSender || state.chatDrawerOpen
          ? state.unreadChatCount
          : state.unreadChatCount + 1;
      return {
        chatMessages: nextMessages,
        unreadChatCount: nextUnread,
      };
    }),
  updateChatReaction: (messageId, reactions) =>
    set((state) => ({
      chatMessages: state.chatMessages.map((m) =>
        m.id === messageId ? { ...m, reactions } : m,
      ),
    })),
  setChatDrawerOpen: (chatDrawerOpen) =>
    set((state) => ({
      chatDrawerOpen,
      unreadChatCount: chatDrawerOpen ? 0 : state.unreadChatCount,
    })),
  clearUnreadChat: () => set({ unreadChatCount: 0 }),
  setTypingUser: (clientId, name, isTyping) =>
    set((state) => {
      const next = { ...state.typingUsers };
      if (isTyping) {
        next[clientId] = name;
      } else {
        delete next[clientId];
      }
      return { typingUsers: next };
    }),
  setVoiceState: (patch) =>
    set((state) => ({ voiceState: { ...state.voiceState, ...patch } })),
  setKickedReason: (kickedReason) => set({ kickedReason }),
  resetRoomState: () =>
    set({
      connected: false,
      clientId: null,
      localRole: "editor",
      roomPolicy: { ...DEFAULT_ROOM_POLICY },
      collaborators: [],
      cursors: {},
      followingClientId: null,
      spotlightHostName: null,
      chatMessages: [],
      unreadChatCount: 0,
      typingUsers: {},
      voiceState: { ...DEFAULT_VOICE_STATE },
      kickedReason: null,
    }),
}));
