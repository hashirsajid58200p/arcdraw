import {
  BRAND,
  type AiDiagramRequest,
  type AuthSession,
  type BoardAccessLevel,
  type BoardCommentDto,
  type BoardSnapshotDto,
  type BoardSummaryDto,
  type CreateBoardInput,
  type CreateCommentInput,
  type CreateCustomLibraryInput,
  type CreateInviteInput,
  type CustomLibraryDto,
  type FolderDto,
  type HealthResponse,
  type SaveBoardSceneInput,
  type SceneData,
  type UpdateBoardInput,
  type UpdateLocalProfileInput,
  type WorkspaceDto,
  type WorkspaceInviteDto,
  type WorkspaceMemberDto,
  type ClaimLocalProfileInput,
} from "@unamed/shared";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const BEARER_STORAGE_KEY = `${BRAND.storagePrefix}_bearer_token`;

export function setClientAuthToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(BEARER_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(BEARER_STORAGE_KEY);
  }
}

export function getClientAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(BEARER_STORAGE_KEY);
}

export function getApiBase(): string {
  return API_BASE;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const bearer = getClientAuthToken();
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}

export const apiClient = {
  health: () => apiFetch<HealthResponse>("/api/health"),
  getMe: () => apiFetch<{ session: AuthSession | null; user: AuthSession["user"] | null }>("/api/auth/me"),
  getSession: () => apiFetch<{ session: AuthSession | null }>("/api/auth/session"),
  getAuthProviders: () =>
    apiFetch<{ google: boolean; github: boolean; email: boolean }>("/api/auth/providers"),
  registerAccount: (input: { email: string; name: string; password: string }) =>
    apiFetch<{ session: AuthSession; verificationSent?: boolean }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  loginWithPassword: (input: { email: string; password: string }) =>
    apiFetch<{ session: AuthSession }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  verifyEmailCode: (input: { email: string; code: string }) =>
    apiFetch<{ ok: boolean; user: AuthSession["user"] }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  resendVerificationCode: (email: string) =>
    apiFetch<{ ok: boolean; delivered: boolean }>("/api/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  forgotPassword: (email: string) =>
    apiFetch<{ ok: boolean }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  resetPassword: (input: { email: string; code: string; newPassword: string }) =>
    apiFetch<{ ok: boolean }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  logout: () => apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  updateProfile: (input: { name?: string; avatarColor?: string }) =>
    apiFetch<{ user: AuthSession["user"] }>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  listWorkspaces: () => apiFetch<{ workspaces: WorkspaceDto[] }>("/api/workspaces"),
  renameWorkspace: (id: string, name: string) =>
    apiFetch<{ workspace: WorkspaceDto }>(`/api/workspaces/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  getWorkspaceDetail: (id: string) =>
    apiFetch<{ workspace: WorkspaceDto; members: WorkspaceMemberDto[] }>(
      `/api/workspaces/${encodeURIComponent(id)}`,
    ),
  createWorkspace: (input: { name: string; slug: string }) =>
    apiFetch<{ workspace: WorkspaceDto }>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listWorkspaceInvites: (workspaceId: string) =>
    apiFetch<{ invites: WorkspaceInviteDto[] }>(
      `/api/workspaces/${encodeURIComponent(workspaceId)}/invites`,
    ),
  createWorkspaceInvite: (workspaceId: string, input: CreateInviteInput) =>
    apiFetch<{ invite: WorkspaceInviteDto; inviteUrl: string; delivered: boolean }>(
      `/api/workspaces/${encodeURIComponent(workspaceId)}/invites`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  acceptWorkspaceInvite: (token: string) =>
    apiFetch<{ ok: boolean; workspaceId: string }>(
      `/api/workspaces/invites/${encodeURIComponent(token)}/accept`,
      { method: "POST" },
    ),
  updateMemberRole: (workspaceId: string, userId: string, role: "editor" | "viewer") =>
    apiFetch<{ ok: boolean; role: string }>(
      `/api/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}`,
      { method: "PATCH", body: JSON.stringify({ role }) },
    ),
  removeWorkspaceMember: (workspaceId: string, userId: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/workspaces/${encodeURIComponent(workspaceId)}/members/${encodeURIComponent(userId)}`,
      { method: "DELETE" },
    ),

  listFolders: (workspaceId?: string) =>
    apiFetch<{ folders: FolderDto[] }>(
      workspaceId ? `/api/folders?workspaceId=${encodeURIComponent(workspaceId)}` : "/api/folders",
    ),
  createFolder: (input: { workspaceId?: string; name: string; parentId?: string | null }) =>
    apiFetch<{ folder: FolderDto }>("/api/folders", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateFolder: (id: string, input: { name?: string; parentId?: string | null }) =>
    apiFetch<{ folder: FolderDto }>(`/api/folders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  deleteFolder: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/folders/${encodeURIComponent(id)}`, { method: "DELETE" }),

  listBoards: (params: {
    workspaceId?: string;
    filter?: "all" | "recent" | "starred" | "trash";
    folderId?: string;
    q?: string;
  } = {}) => {
    const qs = new URLSearchParams();
    if (params.workspaceId) qs.set("workspaceId", params.workspaceId);
    if (params.filter) qs.set("filter", params.filter);
    if (params.folderId) qs.set("folderId", params.folderId);
    if (params.q) qs.set("q", params.q);
    const suffix = qs.toString();
    return apiFetch<{ boards: BoardSummaryDto[] }>(suffix ? `/api/boards?${suffix}` : "/api/boards");
  },
  getBoard: (id: string) =>
    apiFetch<{ board: BoardSummaryDto & { scene: SceneData; latestVersion: number } }>(
      `/api/boards/${encodeURIComponent(id)}`,
    ),
  createBoard: (input: CreateBoardInput) =>
    apiFetch<{ board: BoardSummaryDto & { scene: SceneData } }>("/api/boards", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateBoard: (id: string, input: UpdateBoardInput) =>
    apiFetch<{ board: BoardSummaryDto }>(`/api/boards/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  duplicateBoard: (id: string) =>
    apiFetch<{ board: BoardSummaryDto }>(`/api/boards/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),
  deleteBoard: (id: string, soft = false) =>
    apiFetch<{ ok: boolean }>(`/api/boards/${encodeURIComponent(id)}?soft=${soft}`, {
      method: "DELETE",
    }),

  getBoardScene: (id: string) =>
    apiFetch<{ boardId: string; version: number; scene: SceneData; updatedAt: string }>(
      `/api/boards/${encodeURIComponent(id)}/scene`,
    ),
  saveBoardScene: (id: string, input: SaveBoardSceneInput) =>
    apiFetch<{ ok: boolean; version: number; elementCount: number; updatedAt: string }>(
      `/api/boards/${encodeURIComponent(id)}/scene`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    ),

  listBoardVersions: (id: string) =>
    apiFetch<{ versions: BoardSnapshotDto[] }>(`/api/boards/${encodeURIComponent(id)}/versions`),
  createBoardVersion: (id: string, input: { label?: string; scene?: SceneData }) =>
    apiFetch<{ version: BoardSnapshotDto }>(`/api/boards/${encodeURIComponent(id)}/versions`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  restoreBoardVersion: (id: string, versionId: string) =>
    apiFetch<{ ok: boolean; version: number; scene: SceneData; updatedAt: string }>(
      `/api/boards/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
      { method: "POST" },
    ),

  shareBoard: (id: string, accessLevel: BoardAccessLevel, regenerateToken = false) =>
    apiFetch<{ boardId: string; accessLevel: BoardAccessLevel; shareToken: string | null }>(
      `/api/boards/${encodeURIComponent(id)}/share`,
      {
        method: "POST",
        body: JSON.stringify({ accessLevel, regenerateToken }),
      },
    ),
  resolveShare: (token: string) =>
    apiFetch<{
      permission: "view" | "edit";
      board: {
        id: string;
        title: string;
        accessLevel: BoardAccessLevel;
        scene: SceneData;
        updatedAt: string;
      };
    }>(`/api/share/${encodeURIComponent(token)}`),

  listLibraries: () => apiFetch<{ libraries: CustomLibraryDto[] }>("/api/libraries"),
  createLibrary: (input: CreateCustomLibraryInput) =>
    apiFetch<{ library: CustomLibraryDto }>("/api/libraries", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  listComments: (boardId: string) =>
    apiFetch<{ comments: BoardCommentDto[] }>(`/api/boards/${encodeURIComponent(boardId)}/comments`),
  createComment: (boardId: string, input: CreateCommentInput) =>
    apiFetch<{ comment: BoardCommentDto }>(`/api/boards/${encodeURIComponent(boardId)}/comments`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateComment: (boardId: string, commentId: string, input: { resolved?: boolean; body?: string }) =>
    apiFetch<{ comment: BoardCommentDto }>(
      `/api/boards/${encodeURIComponent(boardId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  deleteComment: (boardId: string, commentId: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/boards/${encodeURIComponent(boardId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    ),

  generateAiDiagram: (input: AiDiagramRequest) =>
    apiFetch<{
      mode: string;
      mermaid?: string;
      markdown?: string;
      explanation?: string;
      code?: string;
      clusters?: Array<{ title: string; noteIds: string[] }>;
    }>("/api/ai/diagram", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  proxyAi: (input: {
    url: string;
    method: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    allowCustomHost?: boolean;
  }) =>
    fetch(`${API_BASE}/api/ai/proxy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),

  checkUsername: (username: string, excludeId?: string) => {
    const qs = new URLSearchParams({ username });
    if (excludeId) qs.set("excludeId", excludeId);
    return apiFetch<{ available: boolean; normalized: string; reason?: string }>(
      `/api/profiles/check?${qs.toString()}`,
    );
  },

  claimLocalProfile: (input: ClaimLocalProfileInput) =>
    apiFetch<{
      profile: {
        id: string;
        username: string;
        displayName: string;
        avatarId: string;
        avatarUrl: string | null;
        avatarColor: string;
      };
      claimToken: string;
    }>("/api/profiles/claim", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateLocalProfile: (profileId: string, claimToken: string, input: UpdateLocalProfileInput) =>
    apiFetch<{
      profile: {
        id: string;
        username: string;
        displayName: string;
        avatarId: string;
        avatarUrl: string | null;
        avatarColor: string;
      };
    }>("/api/profiles/me", {
      method: "PATCH",
      headers: {
        "X-Profile-Id": profileId,
        "X-Profile-Token": claimToken,
      },
      body: JSON.stringify(input),
    }),
};
