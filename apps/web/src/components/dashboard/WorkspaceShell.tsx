"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  LayoutGrid,
  LayoutTemplate,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { BRAND, type FolderDto } from "@unamed/shared";
import { BrandLogo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { CommandDialog } from "@/components/ui/command-dialog";
import { useUiStore } from "@/stores/uiStore";

export type DashboardFilter = "all" | "recent" | "starred" | "trash";

export function WorkspaceShell({
  activeFilter = "all",
  onSelectFilter,
  onSelectFolder,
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
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [collapsed, setCollapsed] = useState(false);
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

  const handleNewBoard = () => {
    const freshId = `local-${crypto.randomUUID().slice(0, 8)}`;
    router.push(`/board?id=${encodeURIComponent(freshId)}`);
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] duration-200 ${
          collapsed ? "w-14" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-2.5">
          {!collapsed && (
            <Link
              href="/"
              data-testid="sidebar-home-logo"
              title="Arcdraw Home"
              className="t-interactive flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-[var(--bg-muted)]"
            >
              <BrandLogo size={20} />
            </Link>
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

          <Link
            href="/board?id=sandbox"
            className="t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <Pencil className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Open Canvas</span>}
          </Link>

          <div className="my-1.5 h-px bg-[var(--border-subtle)]" />

          <button
            type="button"
            data-testid="nav-all"
            onClick={() => {
              if (pathname !== "/dashboard") {
                router.push("/dashboard");
              } else {
                onSelectFolder?.(null);
                onSelectFilter?.("all");
              }
            }}
            className={`t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium ${
              pathname === "/dashboard" && activeFilter === "all"
                ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Saved Boards</span>}
          </button>

          <Link
            href="/templates"
            className={`t-interactive flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 font-medium ${
              pathname === "/templates"
                ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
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
                ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Settings</span>}
          </Link>
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-2.5">
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            className="t-interactive flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {!collapsed && <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>

      <CommandDialog
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        title={`${BRAND.name} Quick Jump`}
        placeholder="Jump to a board, templates, or toggle theme..."
        items={[
          {
            id: "ws-new-board",
            label: "Create New Board",
            group: "Actions",
            icon: <Plus className="h-4 w-4" />,
            onSelect: handleNewBoard,
          },
          {
            id: "ws-sandbox",
            label: "Open Canvas",
            group: "Actions",
            icon: <Pencil className="h-4 w-4" />,
            onSelect: () => router.push("/board?id=sandbox"),
          },
          {
            id: "ws-all",
            label: "Saved Boards",
            group: "Navigation",
            icon: <LayoutGrid className="h-4 w-4" />,
            onSelect: () => router.push("/dashboard"),
          },
          {
            id: "ws-templates",
            label: "Templates",
            group: "Navigation",
            icon: <LayoutTemplate className="h-4 w-4" />,
            onSelect: () => router.push("/templates"),
          },
          {
            id: "ws-settings",
            label: "Settings",
            group: "Navigation",
            icon: <Settings className="h-4 w-4" />,
            onSelect: () => router.push("/settings"),
          },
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
