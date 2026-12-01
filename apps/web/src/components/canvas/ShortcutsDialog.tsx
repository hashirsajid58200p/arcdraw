"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUT_GROUPS: ReadonlyArray<{
  group: string;
  items: ReadonlyArray<{ label: string; keys: string[] }>;
}> = [
  {
    group: "Drawing Tools",
    items: [
      { label: "Select tool", keys: ["V"] },
      { label: "Hand / Pan canvas", keys: ["H", "Space"] },
      { label: "Rectangle", keys: ["R"] },
      { label: "Diamond", keys: ["D"] },
      { label: "Ellipse", keys: ["O"] },
      { label: "Arrow (smart bind)", keys: ["A"] },
      { label: "Line", keys: ["L"] },
      { label: "Freedraw pen", keys: ["P"] },
      { label: "Text label", keys: ["T"] },
      { label: "Sticky note", keys: ["S"] },
      { label: "Code block", keys: ["X"] },
      { label: "Slide frame", keys: ["F"] },
      { label: "Mindmap node", keys: ["M"] },
      { label: "Comment pin", keys: ["C"] },
      { label: "Eraser / Laser", keys: ["E", "K"] },
    ],
  },
  {
    group: "Editing & Studio",
    items: [
      { label: "Edit shape label", keys: ["Enter"] },
      { label: "Edit arrow label / vertices", keys: ["Alt + DblClick"] },
      { label: "Mindmap child / sibling", keys: ["Tab", "Enter"] },
      { label: "Cursor chat bubble", keys: ["/"] },
      { label: "Undo / Redo", keys: ["⌘Z", "⌘⇧Z"] },
      { label: "Duplicate / Group", keys: ["⌘D", "⌘G"] },
      { label: "Command palette", keys: ["⌘K"] },
      { label: "Shortcuts reference", keys: ["?"] },
    ],
  },
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="shortcuts-dialog" className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>Sketch, connect, and navigate at full studio speed.</DialogDescription>
        </DialogHeader>

        <div className="scrollbar-thin mt-3 max-h-[65vh] space-y-4 overflow-y-auto pr-1">
          {SHORTCUT_GROUPS.map((section) => (
            <div key={section.group}>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {section.group}
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {section.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex h-9 items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-xs"
                  >
                    <span className="truncate text-[var(--text-secondary)]">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={k}>
                          {idx > 0 && <span className="text-[10px] text-[var(--text-muted)]">/</span>}
                          <kbd className="whitespace-nowrap rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
