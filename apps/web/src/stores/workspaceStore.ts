import { create } from "zustand";
import type { BoardSummaryDto, WorkspaceDto } from "@unamed/shared";

interface WorkspaceStoreState {
  workspaces: WorkspaceDto[];
  activeWorkspaceId: string | null;
  boards: BoardSummaryDto[];
  setWorkspaces: (workspaces: WorkspaceDto[]) => void;
  setActiveWorkspaceId: (id: string | null) => void;
  setBoards: (boards: BoardSummaryDto[]) => void;
}

export const useWorkspaceStore = create<WorkspaceStoreState>((set) => ({
  workspaces: [],
  activeWorkspaceId: null,
  boards: [],
  setWorkspaces: (workspaces) => set({ workspaces }),
  setActiveWorkspaceId: (activeWorkspaceId) => set({ activeWorkspaceId }),
  setBoards: (boards) => set({ boards }),
}));
