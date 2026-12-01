"use client";

import React, { useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Circle,
  Code2,
  Diamond,
  Download,
  GitBranch,
  History,
  Keyboard,
  LayoutGrid,
  MessageSquarePlus,
  Moon,
  MousePointer2,
  Network,
  Pencil,
  Square,
  StickyNote,
  Sun,
  Type,
} from "lucide-react";
import { AiProviderIcon } from "@/components/brand";
import { CommandDialog, type CommandItem } from "@/components/ui/command-dialog";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";

export function CommandPalette({
  open,
  onOpenChange,
  onOpenExport,
  onOpenDiagrams,
  onOpenVersions,
  onOpenShortcuts,
  onOpenAi,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenExport: () => void;
  onOpenDiagrams: () => void;
  onOpenVersions: () => void;
  onOpenShortcuts: () => void;
  onOpenAi: () => void;
}) {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const items = useMemo<CommandItem[]>(() => {
    const st = useCanvasStore.getState();
    return [
      {
        id: "act-ai",
        label: "Open Arcdraw AI Studio",
        group: "Canvas Actions",
        icon: <AiProviderIcon provider="arcdraw" className="h-4 w-4" />,
        keywords: "ai generate diagram wireframe cluster",
        onSelect: onOpenAi,
      },
      {
        id: "act-tidy",
        label: "Auto-Tidy Selection / Page Layout",
        group: "Canvas Actions",
        icon: <LayoutGrid className="h-4 w-4" />,
        keywords: "elk layout align tidy",
        onSelect: () => st.tidySelectionOrPage(),
      },
      {
        id: "act-diagrams",
        label: "Mermaid / Markdown to Canvas",
        group: "Canvas Actions",
        icon: <GitBranch className="h-4 w-4" />,
        onSelect: onOpenDiagrams,
      },
      {
        id: "act-export",
        label: "Export PNG / SVG / JSON",
        group: "Canvas Actions",
        icon: <Download className="h-4 w-4" />,
        onSelect: onOpenExport,
      },
      {
        id: "act-versions",
        label: "Open Version History",
        group: "Canvas Actions",
        icon: <History className="h-4 w-4" />,
        onSelect: onOpenVersions,
      },
      {
        id: "tool-select",
        label: "Select Tool",
        group: "Tools",
        shortcut: "V",
        icon: <MousePointer2 className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("select"),
      },
      {
        id: "tool-rect",
        label: "Rectangle",
        group: "Tools",
        shortcut: "R",
        icon: <Square className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("rectangle"),
      },
      {
        id: "tool-diamond",
        label: "Diamond",
        group: "Tools",
        shortcut: "D",
        icon: <Diamond className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("diamond"),
      },
      {
        id: "tool-ellipse",
        label: "Ellipse",
        group: "Tools",
        shortcut: "O",
        icon: <Circle className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("ellipse"),
      },
      {
        id: "tool-arrow",
        label: "Arrow",
        group: "Tools",
        shortcut: "A",
        icon: <ArrowUpRight className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("arrow"),
      },
      {
        id: "tool-freedraw",
        label: "Freedraw Pen",
        group: "Tools",
        shortcut: "P",
        icon: <Pencil className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("freedraw"),
      },
      {
        id: "tool-text",
        label: "Text",
        group: "Tools",
        shortcut: "T",
        icon: <Type className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("text"),
      },
      {
        id: "tool-sticky",
        label: "Sticky Note",
        group: "Tools",
        shortcut: "S",
        icon: <StickyNote className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("sticky"),
      },
      {
        id: "tool-code",
        label: "Code Block",
        group: "Tools",
        shortcut: "X",
        icon: <Code2 className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("code-block"),
      },
      {
        id: "tool-comment",
        label: "Comment Pin",
        group: "Tools",
        shortcut: "C",
        icon: <MessageSquarePlus className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("comment"),
      },
      {
        id: "tool-mindmap",
        label: "Mindmap Node",
        group: "Tools",
        shortcut: "M",
        icon: <Network className="h-4 w-4" />,
        onSelect: () => st.setActiveTool("mindmap"),
      },
      {
        id: "act-theme",
        label: `Switch to ${theme === "light" ? "Dark" : "Light"} Mode`,
        group: "Appearance & Navigation",
        icon: theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />,
        onSelect: () => setTheme(theme === "light" ? "dark" : "light"),
      },
      {
        id: "act-shortcuts",
        label: "View Keyboard Shortcuts",
        group: "Appearance & Navigation",
        shortcut: "?",
        icon: <Keyboard className="h-4 w-4" />,
        onSelect: onOpenShortcuts,
      },
      {
        id: "nav-dashboard",
        label: "Back to Workspace Dashboard",
        group: "Appearance & Navigation",
        icon: <ArrowLeft className="h-4 w-4" />,
        onSelect: () => {
          window.location.href = "/dashboard";
        },
      },
    ];
  }, [theme, setTheme, onOpenDiagrams, onOpenAi, onOpenExport, onOpenVersions, onOpenShortcuts]);

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Studio Command Palette"
      placeholder="Search tools, AI actions, export, theme..."
      items={items}
    />
  );
}
