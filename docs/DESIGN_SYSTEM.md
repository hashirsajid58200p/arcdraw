# Design System & Motion Architecture — Arcdraw

> Built from direct browser audits of **Excalidraw**, **tldraw**, **Drawnix**, **AFFiNE**, **Plane**, **Animate UI**, **React Bits**, **Transitions.dev**, and **Cult UI**.
> Brand constants are centralized in [`packages/shared/src/brand.ts`](../packages/shared/src/brand.ts) so renaming **Arcdraw** requires editing a single file.

---

## 1. Core Design Philosophy

1. **Pure Monochrome Grounds + Marigold Amber Focus:** Light mode uses `#FFFFFF` surfaces with `#D4D4D8` / `#A1A1AA` hairline borders; Dark mode uses true `#000000` surfaces with crisp `rgba(255,255,255,0.19)` / `0.34` hairlines — paired with Arcdraw's warm Marigold Amber accent (`#EB9B16`).
2. **Canvas-First Spatial Discipline:** Inside `/board`, the canvas fills `100vw × 100vh` (`overflow: hidden`) with compact perimeter HUD islands:
   - **Top-left:** Board menu, title, and dashboard breadcrumb pill.
   - **Top-right (`LiveStudioCapsule`):** Live collaborator 3D avatar stack, voice huddle toggle, chat/people drawer, and Share button.
   - **Left rail (`CanvasToolbar` + `StyleInspector`):** Vertical drafting tools and contextual style inspector (`left-[74px]`).
   - **Bottom-center:** Dynamic Island (`Cmd+K`, live timer/votes, contextual announcements).
   - **Bottom-left & Bottom-right:** Page tabs + Zoom/Minimap + compact green/amber local save indicator dot & shortcuts `?`.

---

## 2. Color Tokens (`apps/web/src/app/globals.css`)

### Light Mode (Default)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` / `--bg-app` / `--bg-surface` | `#FFFFFF` | Infinite whiteboard, landing ground, cards, and toolbars |
| `--bg-muted` | `#F4F4F5` | Secondary wells & recessed pill tracks |
| `--bg-active-tool` | `rgba(235, 155, 22, 0.14)` | Active canvas tool / selected nav pill tint |
| `--border-subtle` / `--border-strong` | `#D4D4D8` / `#A1A1AA` | Crisp structural hairlines & input outlines |
| `--text-primary` / `--text-secondary` | `#09090B` / `#52525B` | Headings, active ink, secondary copy |
| `--text-accent` | `#B45309` | Accessible amber text on light surfaces |
| `--accent` / `--accent-hover` | `#EB9B16` / `#D48806` | Primary CTAs, active tool rings, focus indicators |
| `--accent-foreground` | `#09090B` | High-contrast ink on amber CTAs |

### Dark Mode (`data-theme="dark"` / `.dark`)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` / `--bg-app` / `--bg-surface` | `#000000` | Pure OLED black canvas & elevated islands |
| `--bg-muted` | `#111114` | Secondary recessed tracks |
| `--bg-active-tool` | `rgba(235, 155, 22, 0.18)` | Active amber tool tint |
| `--border-subtle` / `--border-strong` | `rgba(255,255,255,0.19)` / `0.34` | Hairline dark-mode dividers & frames |
| `--text-primary` / `--text-secondary` | `#FAFAFA` / `#A1A1AA` | Primary ink and icons |
| `--accent` / `--accent-hover` | `#EB9B16` / `#F5A623` | Marigold Amber accent |

---

## 3. Typography Scale (`apps/web/src/app/layout.tsx`)

| Role | Font Family | Usage |
| :--- | :--- | :--- |
| **UI & Marketing Sans** | `Plus Jakarta Sans` (`--font-sans-display`) | Headings, body copy, modals, HUD labels |
| **Code & Shortcuts** | `JetBrains Mono` (`--font-jetbrains-mono`) | `@username` handles, shortcut keys (`⌘K`), code blocks, URLs |
| **Hand-Drawn Canvas Font** | `Virgil` local WOFF2 + `Caveat` (`--font-caveat`) | Sketch labels, sticky notes, hand-drawn canvas typography |

---

## 4. Motion & Elevation Tokens

- `--shadow-island`: `0 1px 3px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.08)`
- `--shadow-popover`: `0 6px 24px rgba(0, 0, 0, 0.11), 0 1px 4px rgba(0, 0, 0, 0.06)`
- `--t-ease-out`: `cubic-bezier(0.22, 1, 0.36, 1)` (`--t-dur-open: 250ms`, `--t-dur-close: 150ms`)
- `@media (prefers-reduced-motion: reduce)` disables non-essential transforms, springs, and animated cursor loops globally.
