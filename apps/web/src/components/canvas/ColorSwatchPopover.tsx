"use client";

import React, { useEffect, useState } from "react";
import { Check, Palette } from "lucide-react";
import { resolveThemeColor } from "@/engine/themeColors";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const STUDIO_PALETTE: ReadonlyArray<{ label: string; hex: string }> = [
  { label: "Obsidian Ink", hex: "#09090B" },
  { label: "Slate Charcoal", hex: "#52525B" },
  { label: "Silver Mist", hex: "#A1A1AA" },
  { label: "Paper White", hex: "#FFFFFF" },
  { label: "Marigold Amber", hex: "#EB9B16" },
  { label: "Burnished Honey", hex: "#D97706" },
  { label: "Antique Parchment", hex: "#FEF3C7" },
  { label: "Warm Ivory", hex: "#F6F1E4" },
  { label: "Crimson Ink", hex: "#E11D48" },
  { label: "Soft Rose", hex: "#FFE4E6" },
  { label: "Forest Emerald", hex: "#059669" },
  { label: "Mint Wash", hex: "#ECFDF5" },
  { label: "Cobalt Blue", hex: "#2563EB" },
  { label: "Blueprint Sky", hex: "#EFF6FF" },
  { label: "Ocean Teal", hex: "#0D9488" },
  { label: "Studio Neutral", hex: "#F4F4F5" },
];

export interface ColorSwatchPopoverProps {
  value: string;
  quickSwatches: readonly string[];
  allowTransparent?: boolean;
  label: string;
  theme?: "light" | "dark";
  onChange: (color: string) => void;
}

export function ColorSwatchPopover({
  value,
  quickSwatches,
  allowTransparent = false,
  label,
  theme = "light",
  onChange,
}: ColorSwatchPopoverProps) {
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(value === "transparent" ? "" : value);

  useEffect(() => {
    setHexDraft(value === "transparent" ? "" : value);
  }, [value]);

  const applyHexDraft = () => {
    const clean = hexDraft.trim();
    if (/^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(clean)) {
      onChange(clean.toUpperCase());
    }
  };

  const isCustomActive = value !== "transparent" && !quickSwatches.includes(value);
  const resolvedActive = resolveThemeColor(value, theme);
  const checkerCss =
    theme === "dark"
      ? "linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.14) 75%), linear-gradient(45deg, rgba(255,255,255,0.14) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.14) 75%)"
      : "linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%), linear-gradient(45deg, #d4d4d8 25%, transparent 25%, transparent 75%, #d4d4d8 75%)";

  return (
    <div className="flex items-center justify-between gap-1">
      <div className="flex items-center gap-1">
        {quickSwatches.map((hex) => {
          const isTransparent = hex === "transparent";
          const displayHex = isTransparent ? "transparent" : resolveThemeColor(hex, theme);
          return (
            <button
              key={hex}
              type="button"
              aria-label={`${label}: ${hex}`}
              onClick={() => onChange(hex)}
              style={
                isTransparent
                  ? {
                      backgroundImage: checkerCss,
                      backgroundSize: "8px 8px",
                      backgroundPosition: "0 0, 4px 4px",
                    }
                  : { backgroundColor: displayHex }
              }
              className={`t-interactive h-5.5 w-5.5 rounded-md border ${
                value === hex
                  ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)] border-transparent"
                  : "border-[var(--border-strong)]"
              }`}
            />
          );
        })}
      </div>

      <span className="h-4 w-px bg-[var(--border-subtle)]" />

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid={`open-${label.toLowerCase()}-palette`}
            title={`More ${label.toLowerCase()} colors`}
            aria-label={`Open ${label.toLowerCase()} palette`}
            style={
              isCustomActive
                ? { backgroundColor: resolvedActive }
                : undefined
            }
            className={`t-interactive flex h-6.5 w-6.5 items-center justify-center rounded-md border text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] ${
              isCustomActive
                ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)] border-transparent"
                : "border-[var(--border-strong)] bg-[var(--bg-app)]"
            }`}
          >
            {!isCustomActive && <Palette className="h-3.5 w-3.5" />}
          </button>
        </PopoverTrigger>

        <PopoverContent side="right" align="start" className="w-56 p-3">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              {label} Palette
            </span>
            {allowTransparent && (
              <button
                type="button"
                onClick={() => {
                  onChange("transparent");
                  setOpen(false);
                }}
                className={`rounded-md px-2 py-0.5 text-[10px] font-medium ${
                  value === "transparent"
                    ? "bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                None
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {STUDIO_PALETTE.map((swatch) => {
              const selected = value.toUpperCase() === swatch.hex;
              const renderedHex = resolveThemeColor(swatch.hex, theme);
              const lightBg =
                theme === "light" &&
                ["#FFFFFF", "#FEF3C7", "#F6F1E4", "#FFE4E6", "#ECFDF5", "#EFF6FF", "#F4F4F5"].includes(
                  swatch.hex,
                );
              const darkInkInDarkMode =
                theme === "dark" && ["#09090B", "#52525B", "#A1A1AA", "#F4F4F5", "#F6F1E4"].includes(swatch.hex);
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.label}
                  onClick={() => {
                    onChange(swatch.hex);
                    setOpen(false);
                  }}
                  style={{ backgroundColor: renderedHex }}
                  className={`flex h-7 w-full items-center justify-center rounded-md border transition hover:scale-105 ${
                    selected
                      ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-elevated)] border-transparent"
                      : "border-[var(--border-strong)]"
                  }`}
                >
                  {selected && (
                    <Check
                      className={`h-3.5 w-3.5 ${
                        lightBg || darkInkInDarkMode ? "text-[#09090B]" : "text-white"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
            <span
              className="h-7 w-7 shrink-0 rounded-md border border-[var(--border-strong)]"
              style={{
                backgroundColor: value === "transparent" ? (theme === "dark" ? "#16161B" : "#FFFFFF") : resolvedActive,
              }}
            />
            <input
              value={hexDraft}
              onChange={(e) => setHexDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyHexDraft();
                  setOpen(false);
                }
              }}
              placeholder="#EB9B16"
              maxLength={7}
              className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 font-mono text-[11px] uppercase outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => {
                applyHexDraft();
                setOpen(false);
              }}
              className="h-7 rounded-md bg-[var(--accent)] px-2.5 text-[10px] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
            >
              Apply
            </button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
