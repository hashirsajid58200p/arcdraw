"use client";

import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Group,
  LayoutGrid,
  Lock,
  Ungroup,
  Unlock,
} from "lucide-react";
import type {
  ArrowElement,
  CanvasElement,
  CodeBlockLanguage,
  FillStyle,
  FontFamily,
  StrokeStyle,
} from "@unamed/shared";
import { bumpElementVersion } from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";
import { ColorSwatchPopover } from "./ColorSwatchPopover";

const STROKE_SWATCHES = ["#09090B", "#EB9B16", "#059669", "#2563EB", "#E11D48"];
const BG_SWATCHES = ["transparent", "#FEF3C7", "#ECFDF5", "#EFF6FF", "#FEF2F2"];

function StrokeWeightGlyph({ weight }: { weight: number }) {
  const h = weight === 1 ? 1.25 : weight === 2 ? 2 : weight === 4 ? 3 : 4.25;
  return (
    <svg viewBox="0 0 20 12" className="h-3 w-5" aria-hidden="true">
      <line
        x1="2"
        y1="6"
        x2="18"
        y2="6"
        stroke="currentColor"
        strokeWidth={h}
        strokeLinecap="round"
      />
    </svg>
  );
}

function StrokeDashGlyph({ style }: { style: StrokeStyle }) {
  const dash = style === "dashed" ? "4 3" : style === "dotted" ? "1.5 3" : undefined;
  return (
    <svg viewBox="0 0 20 12" className="h-3 w-5" aria-hidden="true">
      <line
        x1="2"
        y1="6"
        x2="18"
        y2="6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray={dash}
      />
    </svg>
  );
}

function FeelGlyph({ roughness }: { roughness: 0 | 1 | 2 }) {
  const d =
    roughness === 0
      ? "M3 8.5h14"
      : roughness === 1
        ? "M3 7.5c3-2.5 5 2 8-.5s4-1 6 .5"
        : "M3 8c2-4 3.5 3 5.5-2s3 4 5-1.5 2.5 3 3.5 0";
  return (
    <svg viewBox="0 0 20 12" fill="none" className="h-3 w-5" aria-hidden="true">
      <path d={d} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CornerGlyph({ rounded }: { rounded: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
      {rounded ? (
        <path d="M3 13V7a4 4 0 0 1 4-4h6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      ) : (
        <path d="M3 13V3h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="miter" />
      )}
    </svg>
  );
}

export function StyleInspector({
  hidden = false,
  onSceneCommitted,
}: {
  hidden?: boolean;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}) {
  const activeTool = useCanvasStore((s) => s.activeTool);
  const selectedIds = useCanvasStore((s) => s.selectedIds);
  const elements = useCanvasStore((s) => s.elements);
  const appState = useCanvasStore((s) => s.appState);
  const readOnly = useCanvasStore((s) => s.readOnly);
  const theme = useUiStore((s) => s.theme);

  if (hidden || readOnly) return null;

  const isCreationTool =
    activeTool !== "select" &&
    activeTool !== "hand" &&
    activeTool !== "eraser" &&
    activeTool !== "laser";

  if (!isCreationTool && selectedIds.length === 0) return null;

  const selectedElements = elements.filter((el) => !el.isDeleted && selectedIds.includes(el.id));
  const allSelectedLocked =
    selectedElements.length > 0 && selectedElements.every((el) => el.locked);
  const anySelectedLocked = selectedElements.some((el) => el.locked);
  const primary = selectedElements[0];

  const currentStroke = primary?.strokeColor ?? appState.currentItemStrokeColor;
  const currentBg = primary?.backgroundColor ?? appState.currentItemBackgroundColor;
  const currentFill = primary?.fillStyle ?? appState.currentItemFillStyle;
  const currentWidth = primary?.strokeWidth ?? appState.currentItemStrokeWidth;
  const currentDash = primary?.strokeStyle ?? appState.currentItemStrokeStyle;
  const currentRoughness = primary?.roughness ?? appState.currentItemRoughness;
  const currentRoundness = primary?.roundness ?? appState.currentItemRoundness;
  const currentOpacity = primary?.opacity ?? appState.currentItemOpacity;
  const currentFontFamily =
    primary && "fontFamily" in primary ? primary.fontFamily : appState.currentItemFontFamily;

  const patchSelectedOrDefaults = (patch: Partial<CanvasElement>) => {
    const st = useCanvasStore.getState();
    const defaultsPatch: Record<string, unknown> = {};
    if (patch.strokeColor !== undefined) defaultsPatch.currentItemStrokeColor = patch.strokeColor;
    if (patch.backgroundColor !== undefined)
      defaultsPatch.currentItemBackgroundColor = patch.backgroundColor;
    if (patch.fillStyle !== undefined) defaultsPatch.currentItemFillStyle = patch.fillStyle;
    if (patch.strokeWidth !== undefined) defaultsPatch.currentItemStrokeWidth = patch.strokeWidth;
    if (patch.strokeStyle !== undefined) defaultsPatch.currentItemStrokeStyle = patch.strokeStyle;
    if (patch.roughness !== undefined) defaultsPatch.currentItemRoughness = patch.roughness;
    if (patch.roundness !== undefined) defaultsPatch.currentItemRoundness = patch.roundness;
    if (patch.opacity !== undefined) defaultsPatch.currentItemOpacity = patch.opacity;
    st.updateAppState(defaultsPatch);

    if (st.selectedIds.length > 0) {
      const selSet = new Set(st.selectedIds);
      let changed = false;
      const next = st.elements.map((el) => {
        if (el.isDeleted || el.locked) return el;
        const matches =
          selSet.has(el.id) ||
          (el.type === "text" && el.containerId != null && selSet.has(el.containerId));
        if (!matches) return el;
        changed = true;
        return bumpElementVersion({ ...el, ...patch } as CanvasElement);
      });
      if (changed) {
        st.setElements(next, true);
        onSceneCommitted?.(next);
      }
    }
  };

  const hasTextSelected =
    activeTool === "text" ||
    activeTool === "sticky" ||
    selectedElements.some((e) => e.type === "text" || e.type === "sticky" || e.type === "mindmap-node");
  const hasArrowSelected =
    activeTool === "arrow" || selectedElements.some((e) => e.type === "arrow");

  const st = useCanvasStore.getState();

  return (
    <aside
      data-testid="style-inspector"
      className="t-dropdown is-open scrollbar-thin pointer-events-auto absolute left-[74px] top-1/2 z-20 max-h-[calc(100vh-148px)] w-[184px] -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 p-2.5 text-xs shadow-[var(--shadow-island)] backdrop-blur-md"
    >
      <div className="space-y-2.5">
        {/* Stroke Color */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Stroke
          </p>
          <ColorSwatchPopover
            label="Stroke"
            theme={theme}
            value={currentStroke}
            quickSwatches={STROKE_SWATCHES}
            onChange={(hex) => patchSelectedOrDefaults({ strokeColor: hex })}
          />
        </div>

        {/* Background Fill */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Background
          </p>
          <ColorSwatchPopover
            label="Fill"
            theme={theme}
            value={currentBg}
            quickSwatches={BG_SWATCHES}
            allowTransparent
            onChange={(hex) => patchSelectedOrDefaults({ backgroundColor: hex })}
          />
        </div>

        {/* Fill Style */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Fill Style
          </p>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ["solid", "Solid"],
                ["hachure", "Hatch"],
                ["cross-hatch", "Cross"],
                ["dots", "Dots"],
              ] as const
            ).map(([fs, label]) => (
              <button
                key={fs}
                type="button"
                title={label}
                onClick={() => patchSelectedOrDefaults({ fillStyle: fs })}
                className={`t-interactive flex h-8 items-center justify-center rounded-lg border text-[10px] font-medium ${
                  currentFill === fs
                    ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Stroke Width */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Stroke Width
          </p>
          <div className="grid grid-cols-4 gap-1">
            {([
              [1, "Thin (1px)"],
              [2, "Medium (2px)"],
              [4, "Bold (4px)"],
              [6, "Extra (6px)"],
            ] as const).map(([w, tip]) => (
              <button
                key={w}
                type="button"
                title={tip}
                aria-label={tip}
                onClick={() => patchSelectedOrDefaults({ strokeWidth: w })}
                className={`t-interactive flex h-8 items-center justify-center rounded-lg border ${
                  currentWidth === w
                    ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <StrokeWeightGlyph weight={w} />
              </button>
            ))}
          </div>
        </div>

        {/* Stroke Style */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Stroke Style
          </p>
          <div className="grid grid-cols-3 gap-1">
            {([
              ["solid", "Solid"],
              ["dashed", "Dashed"],
              ["dotted", "Dotted"],
            ] as const).map(([ds, tip]) => (
              <button
                key={ds}
                type="button"
                title={tip}
                aria-label={tip}
                onClick={() => patchSelectedOrDefaults({ strokeStyle: ds })}
                className={`t-interactive flex h-8 items-center justify-center rounded-lg border ${
                  currentDash === ds
                    ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <StrokeDashGlyph style={ds} />
              </button>
            ))}
          </div>
        </div>

        {/* Stroke Feel & Corners */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Feel
            </p>
            <div className="grid grid-cols-3 gap-1">
              {([
                [0, "Architect"],
                [1, "Artist"],
                [2, "Sketch"],
              ] as const).map(([r, tip]) => (
                <button
                  key={r}
                  type="button"
                  title={tip}
                  aria-label={`Stroke feel: ${tip}`}
                  onClick={() => patchSelectedOrDefaults({ roughness: r })}
                  className={`t-interactive flex h-8 items-center justify-center rounded-lg border ${
                    currentRoughness === r
                      ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                  }`}
                >
                  <FeelGlyph roughness={r} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Corners
            </p>
            <div className="grid grid-cols-2 gap-1">
              {[0, 10].map((rad) => {
                const isRounded = rad > 0;
                const active = isRounded ? currentRoundness > 0 : currentRoundness === 0;
                return (
                  <button
                    key={rad}
                    type="button"
                    title={isRounded ? "Round" : "Sharp"}
                    aria-label={isRounded ? "Rounded corners" : "Sharp corners"}
                    onClick={() => patchSelectedOrDefaults({ roundness: rad })}
                    className={`t-interactive flex h-8 items-center justify-center rounded-lg border ${
                      active
                        ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    <CornerGlyph rounded={isRounded} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Opacity */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span className="font-semibold uppercase tracking-wider">Opacity</span>
            <span className="tabular-nums">{currentOpacity}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={currentOpacity}
            onChange={(e) => patchSelectedOrDefaults({ opacity: Number(e.target.value) })}
            className="w-full accent-[var(--accent)]"
          />
        </div>

        {/* Text options */}
        {hasTextSelected && (
          <div className="border-t border-[var(--border-subtle)] pt-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Typography
            </p>
            <div className="grid grid-cols-3 gap-1">
              {(["hand", "sans", "mono"] as FontFamily[]).map((ff) => {
                const active = currentFontFamily === ff;
                return (
                  <button
                    key={ff}
                    type="button"
                    onClick={() => {
                      st.updateAppState({ currentItemFontFamily: ff });
                      if (selectedIds.length > 0) {
                        const next = elements.map((el) =>
                          selectedIds.includes(el.id) &&
                          (el.type === "text" || el.type === "sticky" || el.type === "mindmap-node")
                            ? bumpElementVersion({ ...el, fontFamily: ff })
                            : el,
                        );
                        st.setElements(next, true);
                        onSceneCommitted?.(next);
                      }
                    }}
                    className={`rounded-md border py-1 text-[10px] capitalize ${
                      active
                        ? "border-[var(--accent)] bg-[var(--bg-active-tool)] font-semibold text-[var(--text-accent)]"
                        : "border-[var(--border-subtle)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {ff}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1">
              {(
                [
                  ["left", AlignLeft],
                  ["center", AlignCenter],
                  ["right", AlignRight],
                ] as const
              ).map(([align, Icon]) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => {
                    st.updateAppState({ currentItemTextAlign: align });
                    if (selectedIds.length > 0) {
                      const next = elements.map((el) =>
                        selectedIds.includes(el.id) && (el.type === "text" || el.type === "sticky")
                          ? bumpElementVersion({ ...el, textAlign: align })
                          : el,
                      );
                      st.setElements(next, true);
                      onSceneCommitted?.(next);
                    }
                  }}
                  className="flex items-center justify-center rounded-md border border-[var(--border-subtle)] py-1 hover:bg-[var(--bg-muted)]"
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Arrow routing & inline pill label */}
        {hasArrowSelected && selectedElements.some((e) => e.type === "arrow") && (
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2">
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Arrow Label
              </p>
              <input
                type="text"
                value={
                  (selectedElements.find((e) => e.type === "arrow") as ArrowElement | undefined)
                    ?.label ?? ""
                }
                onChange={(e) => {
                  const val = e.target.value;
                  const next = elements.map((el) =>
                    selectedIds.includes(el.id) && el.type === "arrow"
                      ? bumpElementVersion({ ...el, label: val })
                      : el,
                  );
                  st.setElements(next, true);
                  onSceneCommitted?.(next);
                }}
                placeholder="e.g. HTTPS / Async..."
                className="h-7 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 text-[11px] outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Arrow Routing
              </p>
              <div className="grid grid-cols-3 gap-1">
                {(["straight", "curved", "elbowed"] as ArrowElement["routing"][]).map((routing) => (
                  <button
                    key={routing}
                    type="button"
                    onClick={() => {
                      const next = elements.map((el) =>
                        selectedIds.includes(el.id) && el.type === "arrow"
                          ? bumpElementVersion({
                              ...el,
                              routing,
                              elbowed: routing === "elbowed",
                            })
                          : el,
                      );
                      st.setElements(next, true);
                      onSceneCommitted?.(next);
                    }}
                    className="rounded-md border border-[var(--border-subtle)] py-1 text-[10px] capitalize hover:bg-[var(--bg-muted)]"
                  >
                    {routing}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Code block language */}
        {selectedElements.some((e) => e.type === "code-block") && (
          <div className="border-t border-[var(--border-subtle)] pt-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Code Language
            </p>
            <div className="grid grid-cols-3 gap-1">
              {(["ts", "sql", "json", "mermaid", "bash"] as CodeBlockLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    const next = elements.map((el) =>
                      selectedIds.includes(el.id) && el.type === "code-block"
                        ? bumpElementVersion({ ...el, language: lang })
                        : el,
                    );
                    st.setElements(next, true);
                    onSceneCommitted?.(next);
                  }}
                  className="rounded-md border border-[var(--border-subtle)] py-1 font-mono text-[10px] uppercase hover:bg-[var(--bg-muted)]"
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Layers & Actions */}
        {selectedIds.length > 0 && (
          <div className="border-t border-[var(--border-subtle)] pt-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Arrange &amp; Lock
            </p>
            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                title="Send to Back"
                onClick={() => {
                  st.reorderSelectedZIndex("back");
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="flex items-center justify-center rounded-md border border-[var(--border-subtle)] py-1 hover:bg-[var(--bg-muted)]"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Send Backward"
                onClick={() => {
                  st.reorderSelectedZIndex("backward");
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="flex items-center justify-center rounded-md border border-[var(--border-subtle)] py-1 hover:bg-[var(--bg-muted)]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Bring Forward"
                onClick={() => {
                  st.reorderSelectedZIndex("forward");
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="flex items-center justify-center rounded-md border border-[var(--border-subtle)] py-1 hover:bg-[var(--bg-muted)]"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Bring to Front"
                onClick={() => {
                  st.reorderSelectedZIndex("front");
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="flex items-center justify-center rounded-md border border-[var(--border-subtle)] py-1 hover:bg-[var(--bg-muted)]"
              >
                <ArrowUpToLine className="h-3.5 w-3.5" />
              </button>
            </div>

            {selectedIds.length >= 2 && (
              <>
                <div className="mt-1.5 grid grid-cols-3 gap-1">
                  {(["left", "center", "right"] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      onClick={() => {
                        st.alignSelected(dir);
                        onSceneCommitted?.(useCanvasStore.getState().elements);
                      }}
                      className="rounded-md border border-[var(--border-subtle)] py-1 text-[10px] capitalize hover:bg-[var(--bg-muted)]"
                    >
                      {dir}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-testid="auto-tidy-btn"
                  onClick={() => {
                    st.tidySelectionOrPage();
                    onSceneCommitted?.(useCanvasStore.getState().elements);
                  }}
                  className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--bg-active-tool)] py-1 text-[10px] font-semibold text-[var(--text-accent)] hover:opacity-90"
                >
                  <LayoutGrid className="h-3 w-3" />
                  Auto-Tidy Layout
                </button>
              </>
            )}

            <div className="mt-1.5 flex gap-1">
              {selectedIds.length >= 2 && !allSelectedLocked && (
                <button
                  type="button"
                  onClick={() => {
                    st.groupSelected();
                    onSceneCommitted?.(useCanvasStore.getState().elements);
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] py-1 text-[10px] hover:bg-[var(--bg-muted)]"
                >
                  <Group className="h-3 w-3" /> Group
                </button>
              )}
              {selectedElements.some((e) => e.groupIds.length > 0 && !e.locked) && (
                <button
                  type="button"
                  onClick={() => {
                    st.ungroupSelected();
                    onSceneCommitted?.(useCanvasStore.getState().elements);
                  }}
                  className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] py-1 text-[10px] hover:bg-[var(--bg-muted)]"
                >
                  <Ungroup className="h-3 w-3" /> Ungroup
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  st.toggleLockSelected();
                  onSceneCommitted?.(useCanvasStore.getState().elements);
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] py-1 text-[10px] hover:bg-[var(--bg-muted)]"
              >
                {anySelectedLocked ? (
                  <>
                    <Unlock className="h-3 w-3" /> Unlock
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" /> Lock
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
