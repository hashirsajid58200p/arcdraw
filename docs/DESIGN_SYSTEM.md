# Design System & Motion Architecture — Unamed

> Built from direct browser audits of **Excalidraw**, **tldraw**, **Drawnix**, **AFFiNE**, **Plane**, **Animate UI**, **React Bits**, **Transitions.dev**, and **Cult UI**.
> Brand constants are centralized in `packages/shared/src/brand.ts` so renaming **Unamed** requires editing a single file.

---

## 1. Core Design Philosophy (Anti-AI-Slop Craft)

1. **Structural 1px Hairlines Over Heavy Shadows:** Inspired by **Plane** and **Midday**, dashboard panels, sidebar rails, cards, and inputs rely on crisp `1px` borders (`--border-subtle` / `--border-default`). Soft multi-layer ambient shadows are reserved exclusively for floating canvas islands (`Toolbar`, `StylePanel`, `DynamicIsland`, popovers, and dialogs) modeled after **tldraw** and **Drawnix**.
2. **Zero Generic AI Gradients or Neon Glow:** No purple-pink hero gradients, no glowing glassmorphism blobs, and no gratuitous decorative badges. Color is functional: neutral zinc/slate surfaces carry 95% of the UI, paired with a single restrained Cobalt Blue accent (`#2563EB` light / `#3B82F6` dark) for active tools, primary CTAs, and focus rings.
3. **Canvas-First Spatial Discipline:** Inside `/board`, the canvas fills `100vw × 100vh` (`overflow: hidden`). Chrome occupies minimal perimeter footprint:
   - **Top-left:** Compact board menu + title + back-to-dashboard breadcrumb pill (`~36px` tall).
   - **Top-center:** **Cult UI `DynamicIsland`** live status pill (sync/save state, collaborator presence avatars, AI diagram progress, export toasts).
   - **Top-right:** Collaborator avatar stack, Share button, Theme/Present quick toggle.
   - **Bottom-center:** Floating primary tool dock (`~44px` tall, **tldraw** + **Drawnix** proportions) with single-key shortcut hints.
   - **Upper-right / Contextual Left:** Compact **tldraw-style** `StylePanel` (`184px` max width) visible only when a drawing tool or element is active/selected.
   - **Bottom-left:** Zoom readout (`100%`) + Undo/Redo + collapsible Minimap toggle.

---

## 2. Color Tokens (Light & Dark Mode)

Defined via Tailwind v4 `@theme` and CSS custom properties in `apps/web/src/app/globals.css`.

### Light Mode (Default)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FFFFFF` | Infinite whiteboard ground & marketing primary ground |
| `--bg-app` | `#FAFAFB` | Dashboard shell background (AFFiNE / Plane crisp off-white) |
| `--bg-surface` | `#FFFFFF` | Cards, floating toolbars, inspector panels, modals |
| `--bg-muted` | `#F4F4F5` | Sidebar rail, secondary wells, recessed pill tracks (`zinc-100`) |
| `--bg-hover` | `#ECEEF2` | Interactive hover surface |
| `--bg-active-tool` | `#EFF6FF` | Active canvas tool / selected nav pill tint |
| `--border-subtle` | `#E4E4E7` | Primary 1px hairline border (`zinc-200`) |
| `--border-strong` | `#D4D4D8` | Input borders, focused hairlines (`zinc-300`) |
| `--text-primary` | `#09090B` | Headings, active labels, primary ink (`zinc-950`) |
| `--text-secondary` | `#52525B` | Body copy, metadata, icons (`zinc-600`) |
| `--text-muted` | `#A1A1AA` | Shortcut hints, placeholders, disabled states (`zinc-400`) |
| `--accent` | `#2563EB` | Primary CTA, active tool icon/border, focus ring |
| `--accent-hover` | `#1D4ED8` | Primary CTA hover |
| `--accent-foreground` | `#FFFFFF` | Text on primary CTA |

### Dark Mode (`data-theme="dark"` / `.dark`)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#121214` | Infinite whiteboard dark ground (low eye-strain charcoal) |
| `--bg-app` | `#09090B` | Dashboard shell background (`zinc-950`) |
| `--bg-surface` | `#18181B` | Cards, floating toolbars, inspector panels (`zinc-900`) |
| `--bg-muted` | `#27272A` | Sidebar rail, recessed pill tracks (`zinc-800`) |
| `--bg-hover` | `#2E2E33` | Interactive hover surface |
| `--bg-active-tool` | `#1E3A8A` / `20%` | Active canvas tool subtle cobalt tint |
| `--border-subtle` | `#27272A` | 1px hairline border (`zinc-800`) |
| `--border-strong` | `#3F3F46` | Input borders, focused hairlines (`zinc-700`) |
| `--text-primary` | `#FAFAFA` | Primary ink (`zinc-50`) |
| `--text-secondary` | `#A1A1AA` | Secondary copy, icons (`zinc-400`) |
| `--text-muted` | `#71717A` | Shortcut hints, placeholders (`zinc-500`) |
| `--accent` | `#3B82F6` | Primary CTA, active ring |
| `--accent-hover` | `#60A5FA` | Primary CTA hover |
| `--accent-foreground` | `#FFFFFF` | Text on primary CTA |

### Semantic & Collaboration Palette
- **Success:** `#16A34A` (light) / `#22C55E` (dark)
- **Warning:** `#D97706` (light) / `#F59E0B` (dark)
- **Danger:** `#DC2626` (light) / `#EF4444` (dark)
- **Collaborator Cursors (8 distinct high-contrast hues):** `#2563EB`, `#E11D48`, `#059669`, `#D97706`, `#7C3AED`, `#0891B2`, `#EA580C`, `#4F46E5`.

---

## 3. Typography Scale

| Role | Font Family | Weights | Scale & Tracking |
| :--- | :--- | :--- | :--- |
| **UI & Marketing Sans** | `Inter` (loaded via `next/font/google`, fallback `system-ui`) | `400`, `500`, `600`, `700` | Display H1: `40–56px` (`-0.03em`), Section H2: `24–32px` (`-0.02em`), Body: `14px` (`leading-5`), Micro HUD/labels: `12px` / `11px` |
| **Code & Shortcuts** | `JetBrains Mono` (`next/font/google`, fallback `monospace`) | `400`, `500` | Shortcut badges (`⌘K`, `V`, `R`), Mermaid editor, JSON inspector: `11–13px`, `tabular-nums` |
| **Hand-Drawn Canvas Font** | `Caveat` (`next/font/google`) + `Virgil` local WOFF2 | `400`, `600` | Canvas sketch labels, sticky notes, RoughJS annotations |

---

## 4. Motion Boundary Matrix (Zero Library Collision)

To guarantee 60fps canvas performance and prevent competing animation runtimes or CSS/JS conflicts, each UI library owns a strictly isolated layer:

| Surface / Layer | Owning Libraries | Allowed Primitives & Rules | Strictly Prohibited |
| :--- | :--- | :--- | :--- |
| **1. Marketing Landing Page** (`/`) | **React Bits** (selective, max 2–3 GPU effects)<br>**Cult UI**<br>**Transitions.dev** | Hero text reveal + subtle grid/dot background from React Bits (`TS-TW`), interactive canvas preview card, `.t-*` CSS hover/reveal micro-transitions. Must respect `prefers-reduced-motion` and degrade cleanly on mobile. | Heavy full-page WebGL loops stacked together; mounting React Bits inside `/dashboard` or `/board`. |
| **2. Dashboard & Workspace Shell** (`/dashboard`, `/templates`, `/settings`, `/login`) | **Animate UI** (`@animate-ui/react` + `motion`)<br>**shadcn/ui**<br>**Transitions.dev** (`t-*` CSS classes) | Animate UI primitives for `Dialog`, `Popover`, `DropdownMenu`, `Tabs`, `Tooltip`, `Switch`, `Accordion`, `Sheet` wrapped in `<AnimateUIProvider reducedMotion="user">`. Transitions.dev `.t-tabs` / `.t-dropdown` / `.t-toast` for lightweight panel reveals. | React Bits shaders/text effects. |
| **3. Canvas Editor HUD** (`/board`, `/share`) | **Cult UI** (`DynamicIsland`, `PromptComposer`)<br>**Transitions.dev** (`.t-*` pure CSS)<br>**Animate UI** (modal dialogs only: Export, Share, Command Palette) | `DynamicIsland` for live status (saved, multiplayer count, AI generating, export complete); `PromptComposer` inside the AI Diagram drawer; pure CSS `.t-*` micro-transitions on floating toolbars/popovers (`transform`/`opacity` only, 150–250ms `cubic-bezier(0.22, 1, 0.36, 1)`). | **NEVER** mount React Bits WebGL/shader backgrounds or Framer/Motion wrappers on canvas elements, selection boxes, or high-frequency `pointermove` HUD readouts (coordinates/zoom). |
| **4. HTML5 Canvas Surface** (`<canvas>`) | **100% Custom Scratch Engine** (`RoughJS` + `perfect-freehand` + `requestAnimationFrame`) | Imperative 2D Canvas rendering with DPR scaling, viewport transform matrix, and offscreen shape cache. | Zero DOM nodes or React re-renders per pointer frame. |

---

## 5. Elevation, Radius & Spacing Tokens

- **Border Radius:**
  - Small controls / chips / shortcut badges: `6px` (`rounded-md`)
  - Dashboard cards / inputs / buttons: `8px` (`rounded-lg`)
  - Floating canvas islands (`Toolbar`, `StylePanel`, `DynamicIsland`): `12px` (`rounded-xl`)
  - Pills / avatar stacks: `9999px` (`rounded-full`)
- **Shadows (Floating Canvas HUD Only):**
  - `--shadow-island`: `0 1px 2px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.06)` (light) / `0 2px 12px rgba(0,0,0,0.45)` (dark)
  - `--shadow-popover`: `0 4px 20px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05)`
- **Transitions.dev `:root` Motion Tokens:**
  - `--t-ease-out`: `cubic-bezier(0.22, 1, 0.36, 1)`
  - `--t-dur-open`: `250ms`
  - `--t-dur-close`: `150ms`
  - `@media (prefers-reduced-motion: reduce)` disables non-essential transforms, blurs, and springs globally.
