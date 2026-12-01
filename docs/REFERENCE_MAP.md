# Reference Architecture & Codebase Map — Unamed

> **Reference Root:** `/home/hashirsajid58200p/Documents/Coding/Projects/full-stack/references/unamed`
> **Rule:** Treat all repositories in `references/unamed/` as **read-only code and design references**. Never install `node_modules` inside `references/unamed/`, and never import `@excalidraw/excalidraw`, `tldraw`, or `@plait-board/drawnix` into `unamed`.

---

## 1. Canvas Engine, Geometry & Rendering (`excalidraw` & `drawnix`)

| Unamed Feature / Module | Reference Repo | Exact Reference File Path(s) | What to Study & Adapt |
| :--- | :--- | :--- | :--- |
| **Flat JSON Element Schema** | `excalidraw` | `packages/element/src/types.ts`<br>`packages/element/src/newElement.ts`<br>`packages/element/src/typeChecks.ts` | Flat immutable element records (`id`, `type`, `x`, `y`, `width`, `height`, `angle`, `strokeColor`, `backgroundColor`, `fillStyle`, `strokeWidth`, `roughness`, `seed`, `version`, `versionNonce`, `isDeleted`, `boundElements`, `groupIds`, `frameId`). |
| **RoughJS & Canvas Renderer** | `excalidraw` | `packages/element/src/renderElement.ts`<br>`packages/element/src/shape.ts`<br>`packages/excalidraw/scene/Renderer.ts`<br>`packages/excalidraw/renderer/renderNewElementScene.ts` | RoughJS deterministic `seed` caching, offscreen canvas / `WeakMap` shape caching (`containerCache.ts`), DPR-aware static vs interactive canvas layering. |
| **Hit-Testing, Bounds & Collisions** | `excalidraw` | `packages/element/src/collision.ts`<br>`packages/element/src/bounds.ts`<br>`packages/element/src/distance.ts`<br>`packages/element/src/selection.ts` | Point-in-element hit testing (rectangles, rotated diamonds, ellipses, stroke thresholds for lines/arrows, bounding boxes). |
| **Arrow Binding & Routing** | `excalidraw` | `packages/element/src/binding.ts`<br>`packages/element/src/elbowArrow.ts`<br>`packages/element/src/arrowheads.ts`<br>`packages/element/src/linearElementEditor.ts` | Start/end element binding (`focus`, `gap`), updating connected arrows when moving/resizing shapes, elbow/curved/straight arrowheads. |
| **Transform Handles, Align & Snap** | `excalidraw` | `packages/element/src/transformHandles.ts`<br>`packages/element/src/resizeElements.ts`<br>`packages/element/src/align.ts`<br>`packages/element/src/distribute.ts`<br>`packages/excalidraw/snapping.ts` | 8-point resize + rotation handles, aspect-ratio locking, object-to-object smart alignment guides (`renderSnaps.ts`), z-ordering (`zindex.ts`). |
| **Text Measurement & Wrapping** | `excalidraw` | `packages/element/src/textElement.ts`<br>`packages/element/src/textMeasurements.ts`<br>`packages/element/src/textWrapping.ts` | Bound container text centering, auto-resize width/height, crisp canvas multiline text wrapping. |
| **Frames, Sticky Notes & Embeds** | `excalidraw` | `packages/element/src/frame.ts`<br>`packages/element/src/stickyNote.ts`<br>`packages/element/src/embeddable.ts` | Frame clipping/containment (`frameId`), sticky note styling, embeddable iframe containers. |
| **Undo / Redo History & Delta** | `excalidraw` | `packages/excalidraw/history.ts`<br>`packages/element/src/delta.ts`<br>`packages/element/src/fractionalIndex.ts` | Inverse-delta history stack (supporting undo/redo without overwriting remote collaborator edits) and fractional indexing for deterministic z-order. |
| **Scene Serialization & Export** | `excalidraw` | `packages/excalidraw/data/json.ts`<br>`packages/excalidraw/data/restore.ts`<br>`packages/excalidraw/scene/export.ts`<br>`packages/excalidraw/data/image.ts` | Versioned scene JSON schema, PNG/SVG export with background/padding/dark-mode options, embedded scene metadata. |
| **Keyboard Shortcuts & Clipboard** | `excalidraw` | `packages/excalidraw/shortcut.ts`<br>`packages/excalidraw/actions/shortcuts.ts`<br>`packages/excalidraw/clipboard.ts` | Single-key tool switches (`V`, `H`, `R`, `D`, `O`, `A`, `L`, `P`, `T`, `N`, `F`, `E`), internal/system clipboard serialization. |
| **Element Libraries** | `excalidraw` | `packages/excalidraw/data/library.ts` | Reusable shape group library format, local persistence, drag-and-drop insertion onto scene. |
| **Freehand Pressure Ink** | `drawnix` | `packages/drawnix/src/plugins/freehand/freehand.generator.ts`<br>`packages/drawnix/src/plugins/freehand/smoother.ts`<br>`packages/drawnix/src/plugins/freehand/with-freehand-create.ts`<br>`packages/drawnix/src/plugins/freehand/with-freehand-erase.ts` | Smooth stroke point sampling, `perfect-freehand` outline generation, stroke eraser hit testing. |
| **Mindmap & Mermaid / Markdown Converters** | `drawnix`<br>`excalidraw` | `drawnix/packages/drawnix/src/plugins/with-mind-extend.tsx`<br>`drawnix/packages/drawnix/src/components/ttd-dialog/mermaid-to-drawnix.tsx`<br>`drawnix/packages/drawnix/src/components/ttd-dialog/markdown-to-drawnix.tsx`<br>`excalidraw/packages/excalidraw/mermaid.ts` | Tab/Enter mindmap node branching & tree layout, Mermaid syntax -> flowchart elements, Markdown outline -> mindmap tree. |

---

## 2. Canvas Editor HUD, Toolbars & Interactions (`tldraw` & `drawnix` & `excalidraw`)

| Unamed HUD Component | Reference Repo | Exact Reference File Path(s) | What to Study & Adapt |
| :--- | :--- | :--- | :--- |
| **Minimal Canvas Shell & Breakpoints** | `tldraw` | `packages/tldraw/src/lib/ui/TldrawUi.tsx`<br>`packages/tldraw/src/lib/ui/context/breakpoints.tsx`<br>`packages/tldraw/src/lib/ui/constants.ts` | Zero-clutter full-bleed canvas layout, responsive toolbar collapse, keyboard-driven HUD toggles. |
| **Floating Primary Toolbar** | `tldraw`<br>`drawnix` | `tldraw/packages/tldraw/src/lib/ui/components/Toolbar/DefaultToolbar.tsx`<br>`tldraw/packages/tldraw/src/lib/ui/components/Toolbar/DefaultToolbarContent.tsx`<br>`tldraw/packages/tldraw/src/lib/ui/components/Toolbar/OverflowingToolbar.tsx`<br>`drawnix/packages/drawnix/src/components/toolbar/creation-toolbar.tsx` | Bottom-center floating pill (`~44-48px` tall, `1px` hairline border, soft ambient shadow) with overflow popover, tool-lock toggle (`ToggleToolLockedButton.tsx`), and active tool tint. |
| **Contextual Style / Property Inspector** | `tldraw`<br>`drawnix` | `tldraw/packages/tldraw/src/lib/ui/components/StylePanel/DefaultStylePanel.tsx`<br>`tldraw/packages/tldraw/src/lib/ui/components/StylePanel/DefaultStylePanelContent.tsx`<br>`tldraw/packages/tldraw/src/lib/ui/hooks/useRelevantStyles.ts`<br>`drawnix/packages/drawnix/src/components/toolbar/popup-toolbar/` | Compact floating inspector (~148–200px wide) showing only styles relevant to the active tool or selection (color swatches, opacity slider, fill/dash/stroke-width segmented chips). |
| **Context Menu & Quick Actions** | `tldraw`<br>`excalidraw` | `tldraw/packages/tldraw/src/lib/ui/components/ContextMenu/DefaultContextMenu.tsx`<br>`tldraw/packages/tldraw/src/lib/ui/components/QuickActions/`<br>`excalidraw/packages/excalidraw/components/ContextMenu.tsx` | Right-click canvas/selection menu (Copy, Paste, Duplicate, Group/Ungroup, Bring Forward/Send Backward, Lock, Delete) with aligned shortcut badges. |
| **Zoom Menu & Minimap** | `tldraw`<br>`drawnix` | `tldraw/packages/tldraw/src/lib/ui/components/ZoomMenu/`<br>`tldraw/packages/tldraw/src/lib/ui/components/Minimap/DefaultMinimap.tsx`<br>`drawnix/packages/drawnix/src/components/toolbar/zoom-toolbar.tsx` | Bottom-left zoom percentage pill (`100%`), zoom-to-fit / zoom-to-selection presets, collapsible minimap viewport preview. |
| **Canvas Scrollbars & Pan/Zoom Math** | `excalidraw` | `packages/excalidraw/scene/scrollbars.ts`<br>`packages/excalidraw/components/App.viewport.ts`<br>`packages/excalidraw/components/App.wheel.ts`<br>`packages/excalidraw/components/App.pan.ts` | Wheel-to-pan vs Ctrl/Cmd+wheel zoom toward cursor (`screenToScene` / `sceneToScreen` transforms), spacebar drag panning. |
| **Laser Pointer & Ephemeral Trails** | `excalidraw` | `packages/excalidraw/laserTrails.ts`<br>`packages/excalidraw/animatedTrail.ts` | Time-decaying pointer trail points rendered on the interactive overlay canvas. |

---

## 3. Real-Time Collaboration & Room Sync (`excalidraw-room` & `excalidraw`)

| Unamed Realtime Feature | Reference Repo | Exact Reference File Path(s) | What to Study & Adapt |
| :--- | :--- | :--- | :--- |
| **Room Join, Presence & Broadcast** | `excalidraw-room` | `src/index.ts` | `join-room`, `first-in-room`, `room-user-change`, volatile cursor/viewport broadcasts vs durable scene delta broadcasts, `user-follow` / `unfollow` room pattern. (Adapted in Unamed to Cloudflare Durable Object `BoardRoomDO` + WebSocket Hibernation API.) |
| **Scene Reconciliation & Conflict Resolution** | `excalidraw` | `packages/excalidraw/data/reconcile.ts`<br>`packages/element/src/comparisons.ts` | Deterministic last-write-wins per element using `(version, versionNonce)` tie-breaking so concurrent edits converge cleanly without locking. |
| **Collaborator Cursors & Viewport Following** | `tldraw`<br>`excalidraw` | `tldraw/packages/tldraw/src/lib/ui/components/DefaultFollowingIndicator.tsx`<br>`excalidraw/packages/excalidraw/components/App.cursor.ts` | Throttled cursor broadcast (~30–50ms), colored user pointer badges, click-avatar-to-follow-viewport border indicator. |

---

## 4. SaaS Dashboard, Workspace Shell & Navigation (`plane` & `affine`)

| Unamed Dashboard Feature | Reference Repo | Exact Reference File Path(s) | What to Study & Adapt |
| :--- | :--- | :--- | :--- |
| **Linear-Grade Dashboard Shell & Sidebar** | `plane`<br>`affine` | `plane/apps/web/components/sidebar/resizable-sidebar.tsx`<br>`plane/apps/web/components/sidebar/sidebar-wrapper.tsx`<br>`plane/apps/web/components/sidebar/sidebar-navigation.tsx`<br>`affine/packages/frontend/core/src/modules/app-sidebar/views/index.tsx` | Collapsible/resizable left rail (`~240px`), workspace switcher header, 1px hairline separation, crisp active nav item states. |
| **Command Palette (`Cmd/Ctrl+K`)** | `plane` | `plane/apps/web/components/power-k/core/`<br>`plane/apps/web/components/power-k/global-shortcuts.tsx`<br>`plane/apps/web/components/power-k/menus/` | Global `Cmd/Ctrl+K` modal for switching boards, creating new boards, jumping to templates/settings, and invoking canvas actions. |
| **Board Views (All / Recent / Starred / Trash)** | `affine` | `affine/packages/frontend/core/src/desktop/pages/workspace/all-page/`<br>`affine/packages/frontend/core/src/desktop/pages/workspace/trash-page.tsx`<br>`affine/packages/frontend/core/src/desktop/pages/workspace/page-list-empty.tsx` | Grid/list view switcher, folder grouping, soft-delete trash with restore/permanent delete, clean empty states. |
| **Templates Gallery** | `affine` | `affine/packages/frontend/core/src/modules/template-doc/view/template-list-menu.tsx`<br>`affine/packages/frontend/core/src/blocksuite/block-suite-editor/register-templates.ts` | Categorized visual templates (System Architecture, Flowchart, Mindmap, Kanban/Retro, Wireframe) instantiable in one click. |
| **Strict 1px Borders & Theme Tokens** | `plane` | `plane/apps/web/styles/globals.css`<br>`plane/apps/web/components/appearance/` | Neutral zinc/slate surface hierarchy, high-contrast ink, semantic status pills, light/dark token parity. |

---

## 5. Marketing Landing Page, Auth & Share / Member Modals (`midday` & `dub`)

| Unamed Marketing / Modal Feature | Reference Repo | Exact Reference File Path(s) | What to Study & Adapt |
| :--- | :--- | :--- | :--- |
| **Anti-AI-Slop Monochrome Landing Grid** | `midday` | `apps/website/src/styles/globals.css`<br>`apps/website/tailwind.config.ts`<br>`apps/website/src/components/header.tsx`<br>`apps/website/src/components/footer.tsx`<br>`apps/website/src/components/hero-image.tsx` | Tight editorial typography, hairline 1px structural grids, high-contrast monochrome surfaces, interactive product frame without neon/gradient clutter. |
| **Share Dialog & Access Controls** | `dub` | `apps/web/ui/modals/share-dashboard-modal.tsx`<br>`apps/web/ui/modals/invite-code-modal.tsx` | Clean link-sharing modal (Anyone with link: View / Comment / Edit, copy link button, regenerate token). |
| **Workspace Creation & Member Management** | `dub` | `apps/web/ui/workspaces/create-workspace-form.tsx`<br>`apps/web/ui/modals/add-workspace-modal.tsx`<br>`apps/web/ui/modals/invite-workspace-user-modal.tsx`<br>`apps/web/ui/modals/update-workspace-user-role.tsx`<br>`apps/web/ui/modals/delete-workspace-modal.tsx` | Workspace switcher, slug validation, member role badges (`Owner`, `Editor`, `Viewer`), confirmation dialogs. |
| **Auth Screens Layout** | `dub` | `apps/web/ui/layout/auth-layout.tsx`<br>`apps/web/ui/auth/login/login-form.tsx` | Centered minimal auth card with subtle grid backdrop, clean form states, and single-click demo/dev sign-in integration. |
