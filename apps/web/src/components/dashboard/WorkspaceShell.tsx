"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Folder,
  FolderPlus,
  Home,
  LayoutGrid,
  LayoutTemplate,
  Lightbulb,
  LogIn,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  Users,
} from "lucide-react";
import { BRAND, type FolderDto, type WorkspaceDto } from "@unamed/shared";
import { BrandLogo, OwlMascot } from "@/components/brand";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { WorkspaceMembersDialog } from "./WorkspaceMembersDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { CommandDialog } from "@/components/ui/command-dialog";
import { apiClient } from "@/lib/apiClient";
import { useAuth } from "@/lib/useAuth";
import { useUiStore } from "@/stores/uiStore";

export type DashboardFilter = "all" | "recent" | "starred" | "trash";

export function WorkspaceShell({
  activeFilter = "all",
  activeFolderId = null,
  onSelectFilter,
  onSelectFolder,
  onWorkspaceChange,
  onFoldersLoaded,
  onBoardCreated,
  children,
}: {
  activeFilter?: DashboardFilter;
  activeFolderId?: string | null;
  onSelectFilter?: (filter: DashboardFilter) => void;
  onSelectFolder?: (folderId: string | null) => void;
  onWorkspaceChange?: (workspaceId: string) => void;
  onFoldersLoaded?: (folders: FolderDto[]) => void;
  onBoardCreated?: () => void;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { session, logout } = useAuth();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [collapsed, setCollapsed] = useState(false);
  const [foldersOpen, setFoldersOpen] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>("");
  const [folders, setFolders] = useState<FolderDto[]>([]);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState("");
  const [membersOpen, setMembersOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!session) return;
    apiClient
      .listWorkspaces()
      .then((res) => {
        setWorkspaces(res.workspaces);
        if (res.workspaces[0]) {
          setActiveWorkspaceId(res.workspaces[0].id);
          onWorkspaceChange?.(res.workspaces[0].id);
        }
      })
      .catch(() => {});
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!session || !activeWorkspaceId) return;
    apiClient
      .listFolders(activeWorkspaceId)
      .then((res) => {
        setFolders(res.folders);
        onFoldersLoaded?.(res.folders);
      })
      .catch(() => {});
  }, [session, activeWorkspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleNewBoard = async () => {
    if (!session) {
      router.push("/login?next=/dashboard");
      return;
    }
    const res = await apiClient.createBoard({
      workspaceId: activeWorkspaceId || undefined,
      folderId: activeFolderId,
      title: "Untitled Board",
    });
    onBoardCreated?.();
    router.push(`/board?id=${encodeURIComponent(res.board.id)}`);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    if (!session) {
      router.push("/login?next=/dashboard");
      return;
    }
    const res = await apiClient.createFolder({
      workspaceId: activeWorkspaceId || undefined,
      name: folderName.trim(),
    });
    const next = [...folders, res.folder];
    setFolders(next);
    onFoldersLoaded?.(next);
    setFolderName("");
    setCreatingFolder(false);
  };

  const handleRenameFolder = async (folderId: string) => {
    if (!renameFolderValue.trim()) {
      setRenamingFolderId(null);
      return;
    }
    const res = await apiClient.updateFolder(folderId, { name: renameFolderValue.trim() });
    const next = folders.map((f) => (f.id === folderId ? res.folder : f));
    setFolders(next);
    onFoldersLoaded?.(next);
    setRenamingFolderId(null);
  };

  const handleDeleteFolder = async (folderId: string) => {
    await apiClient.deleteFolder(folderId);
    const next = folders.filter((f) => f.id !== folderId);
    setFolders(next);
    onFoldersLoaded?.(next);
    if (activeFolderId === folderId) {
      onSelectFolder?.(null);
    }
  };

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Plane + AFFiNE style collapsible 1px-bordered sidebar */}
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ${
          collapsed ? "w-14" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-2.5">
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-1">
              <Link
                href="/"
                data-testid="sidebar-home-logo"
                title="Arcdraw Home"
                className="t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--bg-muted)]"
              >
                <BrandLogo size={20} showWordmark={false} />
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="t-interactive flex h-8 max-w-[136px] items-center gap-1.5 rounded-lg px-2 text-left text-xs font-semibold hover:bg-[var(--bg-muted)]"
                  >
                    <span className="truncate">{activeWs?.name ?? `${BRAND.name} Studio`}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                  {workspaces.map((ws) => (
                    <DropdownMenuItem
                      key={ws.id}
                      onClick={() => {
                        setActiveWorkspaceId(ws.id);
                        onWorkspaceChange?.(ws.id);
                      }}
                    >
                      {ws.name}
                    </DropdownMenuItem>
                  ))}
                  {workspaces.length === 0 && (
                    <DropdownMenuItem onClick={() => router.push("/login")}>
                      Sign in to access studio
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="space-y-2 p-2.5">
          <Button
            onClick={handleNewBoard}
            size="sm"
            data-testid="sidebar-new-board-btn"
            className="w-full justify-center"
          >
            <Plus className="h-3.5 w-3.5" />
            {!collapsed && <span>New Board</span>}
          </Button>

          {!collapsed && (
            <button
              type="button"
              data-testid="workspace-cmd-trigger"
              onClick={() => setCmdOpen(true)}
              className="t-interactive flex h-8 w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5" />
                Quick Search...
              </span>
              <kbd className="font-mono text-[10px]">⌘K</kbd>
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-1 text-xs">
          <Link
            href="/"
            data-testid="sidebar-home-link"
            className="t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Home</span>}
          </Link>

          <div className="my-1.5 h-px bg-[var(--border-subtle)]" />

          {(
            [
              { id: "all", label: "All Boards", icon: LayoutGrid, href: "/dashboard" },
              { id: "recent", label: "Recent", icon: Clock, href: "/dashboard" },
              { id: "starred", label: "Starred", icon: Star, href: "/dashboard" },
              { id: "trash", label: "Trash", icon: Trash2, href: "/dashboard" },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === "/dashboard" && activeFilter === item.id && !activeFolderId;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => {
                  if (pathname !== "/dashboard") {
                    router.push("/dashboard");
                  } else {
                    onSelectFolder?.(null);
                    onSelectFilter?.(item.id);
                  }
                }}
                className={`t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium ${
                  isActive
                    ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );
          })}

          <Link
            href="/templates"
            className={`t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium ${
              pathname === "/templates"
                ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <LayoutTemplate className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Templates</span>}
          </Link>

          <Link
            href="/settings"
            className={`t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium ${
              pathname === "/settings"
                ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Settings</span>}
          </Link>

          {session && (
            <button
              type="button"
              onClick={() => setMembersOpen(true)}
              className="t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              <Users className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Team &amp; Invites</span>}
            </button>
          )}

          {!collapsed && (
            <div className="pt-4">
              <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <button
                  type="button"
                  onClick={() => setFoldersOpen((o) => !o)}
                  className="flex items-center gap-1 hover:text-[var(--text-primary)]"
                >
                  {foldersOpen ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronRight className="h-3 w-3" />
                  )}
                  Folders
                </button>
                <button
                  type="button"
                  data-testid="add-folder-btn"
                  onClick={() => setCreatingFolder((v) => !v)}
                  title="New Folder"
                  className="rounded p-0.5 hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                </button>
              </div>

              {creatingFolder && (
                <form onSubmit={handleCreateFolder} className="mt-1 px-1">
                  <input
                    autoFocus
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    placeholder="Folder name..."
                    data-testid="new-folder-input"
                    className="w-full rounded-md border border-[var(--accent)] bg-[var(--bg-app)] px-2 py-1 text-xs outline-none"
                  />
                </form>
              )}

              {foldersOpen && (
                <div className="mt-1 space-y-0.5">
                  {folders.map((f) =>
                    renamingFolderId === f.id ? (
                      <form
                        key={f.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRenameFolder(f.id);
                        }}
                        className="px-1 py-0.5"
                      >
                        <input
                          autoFocus
                          value={renameFolderValue}
                          onChange={(e) => setRenameFolderValue(e.target.value)}
                          onBlur={() => void handleRenameFolder(f.id)}
                          className="w-full rounded border border-[var(--accent)] bg-[var(--bg-app)] px-2 py-1 text-xs outline-none"
                        />
                      </form>
                    ) : (
                      <div
                        key={f.id}
                        className={`group flex items-center rounded-lg pr-1 ${
                          activeFolderId === f.id
                            ? "bg-[var(--bg-active-tool)] text-[var(--accent)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (pathname !== "/dashboard") router.push("/dashboard");
                            onSelectFolder?.(f.id);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left"
                        >
                          <Folder className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{f.name}</span>
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:bg-[var(--bg-hover)]"
                            >
                              <MoreHorizontal className="h-3 w-3" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setRenamingFolderId(f.id);
                                setRenameFolderValue(f.name);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-red-600"
                              onClick={() => void handleDeleteFolder(f.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete Folder
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ),
                  )}
                </div>
              )}

              {/* Crisp Studio Tip card with Lightbulb badge */}
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-active-tool)] text-[var(--text-accent)]">
                  <Lightbulb className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[var(--text-primary)]">
                    Quick Tip
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                    Press{" "}
                    <kbd className="inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1 py-0.5 font-sans text-[9px] font-semibold text-[var(--text-primary)] shadow-[0_1px_0_var(--border-strong)]">
                      ⌘K
                    </kbd>{" "}
                    for quick jump or AI tools.
                  </p>
                </div>
              </div>
            </div>
          )}
        </nav>

        {/* Bottom user profile & theme bar */}
        <div className="border-t border-[var(--border-subtle)] p-2.5">
          {session ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <UserAvatar name={session.user.name} color={session.user.avatarColor} size="xs" />
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{session.user.name}</p>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        router.push("/login");
                      }}
                      className="text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:text-red-500"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
              {!collapsed && (
                <button
                  type="button"
                  aria-label="Toggle theme"
                  title="Toggle theme"
                  onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                  className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                >
                  {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                </button>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
            >
              <LogIn className="h-3.5 w-3.5" />
              {!collapsed && <span>Sign In</span>}
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>

      {session && (
        <WorkspaceMembersDialog
          open={membersOpen}
          onOpenChange={setMembersOpen}
          workspaceId={activeWorkspaceId}
          workspaceName={activeWs?.name ?? `${BRAND.name} Studio`}
          currentUserId={session.user.id}
          currentRole={activeWs?.role ?? "editor"}
        />
      )}

      <CommandDialog
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        title="Workspace Command Palette"
        placeholder="Jump to workspace view, create board, or toggle theme..."
        items={[
          {
            id: "ws-new-board",
            label: "Create New Board",
            group: "Actions",
            icon: <Plus className="h-4 w-4" />,
            onSelect: () => void handleNewBoard(),
          },
          {
            id: "ws-sandbox",
            label: "Open Offline Sandbox Canvas",
            group: "Actions",
            icon: <Pencil className="h-4 w-4" />,
            onSelect: () => router.push("/board?id=sandbox"),
          },
          {
            id: "ws-all",
            label: "All Boards",
            group: "Navigation",
            icon: <LayoutGrid className="h-4 w-4" />,
            onSelect: () => {
              onSelectFolder?.(null);
              onSelectFilter?.("all");
              if (pathname !== "/dashboard") router.push("/dashboard");
            },
          },
          {
            id: "ws-templates",
            label: "Templates Gallery",
            group: "Navigation",
            icon: <LayoutTemplate className="h-4 w-4" />,
            onSelect: () => router.push("/templates"),
          },
          {
            id: "ws-settings",
            label: "Workspace Settings",
            group: "Navigation",
            icon: <Settings className="h-4 w-4" />,
            onSelect: () => router.push("/settings"),
          },
          ...(session
            ? [
                {
                  id: "ws-members",
                  label: "Team & Invites",
                  group: "Workspace",
                  icon: <Users className="h-4 w-4" />,
                  onSelect: () => setMembersOpen(true),
                },
              ]
            : []),
          {
            id: "ws-theme",
            label: `Switch to ${theme === "light" ? "Dark" : "Light"} Mode`,
            group: "Appearance",
            icon: theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />,
            onSelect: () => setTheme(theme === "light" ? "dark" : "light"),
          },
        ]}
      />
    </div>
  );
}
