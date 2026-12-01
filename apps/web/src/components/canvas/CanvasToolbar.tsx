"use client";

import React, { useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Circle,
  Code2,
  Diamond,
  Eraser,
  Frame,
  GitBranch,
  Hand,
  Image as ImageIcon,
  Lock,
  MessageSquarePlus,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Network,
  Pencil,
  Square,
  StickyNote,
  Type,
  Unlock,
  Wand2,
} from "lucide-react";
import { AiProviderIcon } from "@/components/brand";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCanvasStore, type CanvasToolType } from "@/stores/canvasStore";

interface ToolDef {
  id: CanvasToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SHAPE_GROUP: ToolDef[] = [
  { id: "rectangle", label: "Rectangle", shortcut: "R", icon: Square },
  { id: "diamond", label: "Diamond", shortcut: "D", icon: Diamond },
  { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
  { id: "frame", label: "Slide Frame", shortcut: "F", icon: Frame },
];

const DRAW_GROUP: ToolDef[] = [
  { id: "arrow", label: "Arrow", shortcut: "A", icon: ArrowUpRight },
  { id: "line", label: "Line", shortcut: "L", icon: Minus },
  { id: "freedraw", label: "Freehand Pen", shortcut: "P", icon: Pencil },
  { id: "laser", label: "Laser Pointer", shortcut: "K", icon: Wand2 },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
];

const CONTENT_GROUP: ToolDef[] = [
  { id: "sticky", label: "Sticky Note", shortcut: "S", icon: StickyNote },
  { id: "text", label: "Text", shortcut: "T", icon: Type },
  { id: "code-block", label: "Code Block", shortcut: "X", icon: Code2 },
];

function RailGroupPopover({
  title,
  items,
  activeTool,
  defaultTool,
  onSelect,
}: {
  title: string;
  items: ToolDef[];
  activeTool: CanvasToolType;
  defaultTool: CanvasToolType;
  onSelect: (tool: CanvasToolType) => void;
}) {
  const [open, setOpen] = useState(false);
  const [lastTool, setLastTool] = useState<CanvasToolType>(defaultTool);
  const suppressNextTriggerRef = useRef(false);

  const matched = items.find((i) => i.id === activeTool);
  const activeInGroup = Boolean(matched);
  const displayDef =
    matched ?? items.find((i) => i.id === lastTool) ?? items[0]!;
  const Icon = displayDef.icon;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        if (suppressNextTriggerRef.current) {
          suppressNextTriggerRef.current = false;
          return;
        }
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={`tool-group-${defaultTool}`}
          aria-label={`${title}: ${displayDef.label} (${displayDef.shortcut})`}
          title={`${displayDef.label} (${displayDef.shortcut}) · Click again or right-click for ${title}`}
          onClick={(e) => {
            e.currentTarget.blur();
            if (!activeInGroup) {
              suppressNextTriggerRef.current = true;
              setLastTool(displayDef.id);
              onSelect(displayDef.id);
              setOpen(false);
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setOpen((v) => !v);
          }}
          className={`t-interactive relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            activeInGroup || open
              ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Icon className="h-4 w-4" />
          <ChevronRight className="pointer-events-none absolute bottom-1 right-0.5 h-2.5 w-2.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="right" align="center" sideOffset={12} className="w-52 p-1.5">
        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {title}
        </p>
        <div className="space-y-0.5">
          {items.map((item) => {
            const ItemIcon = item.icon;
            const selected = activeTool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`tool-${item.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLastTool(item.id);
                  onSelect(item.id);
                  setOpen(false);
                }}
                className={`t-interactive flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium ${
                  selected
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <ItemIcon className="h-3.5 w-3.5" />
                  {item.label}
                </span>
                <kbd className="font-mono text-[10px] text-[var(--text-muted)]">
                  {item.shortcut}
                </kbd>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Original Arcdraw Left Vertical Drafting Rail (non-Excalidraw silhouette).
 * Progressive disclosure collapses 14+ primitives into 8 clean vertical groups.
 */
export function CanvasToolbar({
  onOpenDiagrams,
  onToggleAi,
  onInsertImageClick,
}: {
  onOpenDiagrams: () => void;
  onToggleAi: () => void;
  onInsertImageClick?: () => void;
}) {
  const activeTool = useCanvasStore((s) => s.activeTool);
  const setActiveTool = useCanvasStore((s) => s.setActiveTool);
  const toolLocked = useCanvasStore((s) => s.toolLocked);
  const setToolLocked = useCanvasStore((s) => s.setToolLocked);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div
      data-testid="canvas-toolbar"
      className="pointer-events-auto flex flex-col items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-1.5 shadow-[var(--shadow-island)] backdrop-blur-md"
    >
      {/* Core Pointer Tools */}
      <button
        type="button"
        data-testid="tool-select"
        title="Select (V)"
        onClick={(e) => {
          e.currentTarget.blur();
          setActiveTool("select");
        }}
        className={`t-interactive relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          activeTool === "select"
            ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        <MousePointer2 className="h-4 w-4" />
        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[8px] leading-none opacity-55">
          V
        </span>
      </button>

      <button
        type="button"
        data-testid="tool-hand"
        title="Hand / Pan (H or Space+Drag)"
        onClick={(e) => {
          e.currentTarget.blur();
          setActiveTool("hand");
        }}
        className={`t-interactive relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          activeTool === "hand"
            ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        <Hand className="h-4 w-4" />
        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[8px] leading-none opacity-55">
          H
        </span>
      </button>

      <div className="my-0.5 h-px w-6 bg-[var(--border-subtle)]" />

      {/* Grouped Drafting Primitives (Progressive Disclosure) */}
      <RailGroupPopover
        title="Shapes & Frames"
        items={SHAPE_GROUP}
        activeTool={activeTool}
        defaultTool="rectangle"
        onSelect={setActiveTool}
      />

      <RailGroupPopover
        title="Connectors & Ink"
        items={DRAW_GROUP}
        activeTool={activeTool}
        defaultTool="arrow"
        onSelect={setActiveTool}
      />

      <RailGroupPopover
        title="Text, Stickies & Code"
        items={CONTENT_GROUP}
        activeTool={activeTool}
        defaultTool="sticky"
        onSelect={setActiveTool}
      />

      <button
        type="button"
        data-testid="tool-mindmap"
        title="Mindmap Node (M)"
        onClick={(e) => {
          e.currentTarget.blur();
          setActiveTool("mindmap");
        }}
        className={`t-interactive relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          activeTool === "mindmap"
            ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
            : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
        }`}
      >
        <Network className="h-4 w-4" />
        <span className="pointer-events-none absolute bottom-1 right-1 font-mono text-[8px] leading-none opacity-55">
          M
        </span>
      </button>

      {/* Insert & Utility Popover (Image, Comment Pin, Mermaid, Tool Lock) */}
      <Popover open={moreOpen} onOpenChange={setMoreOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid="tool-more-btn"
            title="Insert Image, Comment, Diagrams & Lock Tool"
            onClick={(e) => e.currentTarget.blur()}
            className={`t-interactive relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              activeTool === "comment" || moreOpen
                ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="right" align="center" sideOffset={12} className="w-56 p-1.5">
          <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Insert &amp; Utilities
          </p>
          <div className="space-y-0.5">
            {onInsertImageClick && (
              <button
                type="button"
                data-testid="tool-image"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMoreOpen(false);
                  onInsertImageClick();
                }}
                className="t-interactive flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                <span className="flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5" />
                  Insert Image
                </span>
                <kbd className="font-mono text-[10px] text-[var(--text-muted)]">I</kbd>
              </button>
            )}

            <button
              type="button"
              data-testid="tool-comment"
              onClick={(e) => {
                e.currentTarget.blur();
                setActiveTool("comment");
                setMoreOpen(false);
              }}
              className={`t-interactive flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium ${
                activeTool === "comment"
                  ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <span className="flex items-center gap-2">
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Comment Pin
              </span>
              <kbd className="font-mono text-[10px] text-[var(--text-muted)]">C</kbd>
            </button>

            <button
              type="button"
              data-testid="open-mermaid-btn"
              onClick={() => {
                setMoreOpen(false);
                onOpenDiagrams();
              }}
              className="t-interactive flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              <GitBranch className="h-3.5 w-3.5 text-[var(--text-accent)]" />
              Mermaid / Markdown
            </button>

            <div className="-mx-1.5 my-1 h-px bg-[var(--border-subtle)]" />

            <button
              type="button"
              onClick={() => {
                setToolLocked(!toolLocked);
                setMoreOpen(false);
              }}
              className={`t-interactive flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium ${
                toolLocked
                  ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              }`}
            >
              <span className="flex items-center gap-2">
                {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                Keep Tool Active
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {toolLocked ? "ON" : "OFF"}
              </span>
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <div className="my-0.5 h-px w-6 bg-[var(--border-subtle)]" />

      <button
        type="button"
        data-testid="open-ai-btn"
        title="Arcdraw AI Studio"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleAi();
        }}
        className="t-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-[var(--bg-active-tool)]"
      >
        <AiProviderIcon provider="arcdraw" className="h-4 w-4" />
      </button>
    </div>
  );
}
