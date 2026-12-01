# Unamed

> **100% from-scratch collaborative whiteboard & visual workspace SaaS**, built for 60fps Canvas2D rendering and zero-cost Cloudflare Free-Tier edge deployment.

Brand constants (`name`, `tagline`, `storagePrefix`, `accentColor`) are centralized in [`packages/shared/src/brand.ts`](packages/shared/src/brand.ts) so renaming the application requires editing a single file.

---

## System Architecture

```mermaid
flowchart LR
  Browser["Next.js 16 Static Export\n(Canvas2D + RoughJS + perfect-freehand)"]
  Assets["Cloudflare Workers Static Assets\n(apps/web/out)"]
  Hono["Hono Edge API\n(apps/api)"]
  DO["BoardRoomDO\n(Durable Object SQLite +\nWebSocket Hibernation)"]
  D1["Cloudflare D1\n(SQLite via Drizzle ORM)"]
  KV["Cloudflare KV\n(Sessions, Rate Limit, Share Cache)"]
  Gemini["Google Gemini Free API\n(Text-to-Diagram & Explain)"]

  Browser <-->|"HTTPS / Static HTML"| Assets
  Browser <-->|"REST JSON (/api/*)"| Hono
  Browser <-->|"WebSocket (/ws/board/:id)"| DO
  Hono --> D1
  Hono --> KV
  Hono --> Gemini
  DO -->|"Alarm-throttled flush"| D1
```

---

## Feature Matrix

- **100% Scratch Canvas Engine (`apps/web/src/engine/`):**
  - Dual-layer DPR-scaled Canvas2D renderer (Static layer with `RoughGenerator` `versionNonce` caching + Interactive overlay with frustum culling).
  - 12 element types: Rectangle, Ellipse, Diamond, Sticky Note, Line, Arrow (straight/curved/elbowed + arrowheads), Pressure-sensitive Freedraw (`perfect-freehand`), Text (standalone & shape-bound), Frame (clipping + presentation mode), Image (IndexedDB `idb`), Mindmap Node (bezier branches + `Tab`/`Enter` layout), and Embed.
  - Smart edge-snapping arrow bindings, 8-point resize & rotation handles, smart alignment guides, multi-point linear editor, drag-through eraser, laser pointer trails, light/dark smart color mapping, and bounded Undo/Redo (`Cmd/Ctrl+Z`).
- **Structured Diagrams & Gemini AI Studio:**
  - Mermaid Flowchart & Markdown-to-Mindmap converters with live SVG preview.
  - Gemini AI Studio (`Text-to-Diagram`, `Text-to-Mindmap`, `Analyze/Explain Canvas`).
  - Export to `1x`/`2x`/`3x` PNG, vector SVG, and portable `.unamed.json` (with embedded image files).
  - Starter Stencil Library + custom saved user libraries.
- **Real-Time Edge Multiplayer (`BoardRoomDO`):**
  - WebSocket Hibernation API + DO SQLite storage + Alarm-throttled D1 persistence.
  - Deterministic `(version, versionNonce)` CRDT reconciliation.
  - Live collaborator cursors, selection highlights, viewport Follow mode, offline IndexedDB draft recovery, and View-Only / Edit share links.
- **SaaS Workspace Dashboard:**
  - Collapsible sidebar, folders tree, grid/list board views with live thumbnails, starred/recent/trash filters, 7 built-in starter templates, Command Palette (`Cmd/Ctrl+K`), and Version History snapshots.

---

## Local Development

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Apply local D1 migrations and seed demo data (Alex Rivera & Sam Chen)
pnpm db:migrate:local
pnpm db:seed:local

# 3. Optional: enable Gemini AI Studio locally
cp apps/api/.dev.vars.example apps/api/.dev.vars
# Add GEMINI_API_KEY="..." inside apps/api/.dev.vars

# 4. Run Next.js (:3000) and Wrangler Worker (:8787) concurrently
pnpm dev
```

Or test the unified production bundle (Workers serving `apps/web/out` + API + Durable Objects):

```bash
pnpm build
pnpm --filter api dev
# Open http://localhost:8787
```

### Verification Commands

```bash
pnpm typecheck   # Typechecks packages/shared, apps/web, and apps/api
pnpm test        # Runs Vitest unit & API smoke tests
pnpm build       # Builds shared types & Next.js static export (apps/web/out)
```

---

## Swapping Pluggable Adapters

All external auth, email, and binary storage services sit behind TypeScript interfaces in [`packages/shared/src/adapters.ts`](packages/shared/src/adapters.ts):

| Concern | Current Adapter | Production Swap Target |
| :--- | :--- | :--- |
| **Auth** | `DummyAuthAdapter` (`apps/api/src/adapters/dummyAuth.ts`) | Better Auth / Clerk / OAuth (`getSession`, `logout`) |
| **Email** | `ConsoleEmailAdapter` (`apps/api/src/adapters/consoleEmail.ts`) | Resend / Postmark / SES (`send`) |
| **Asset Storage** | `LocalStorageAdapter` (`apps/web/src/lib/localStorageAdapter.ts`) | Cloudflare R2 / Cloudinary (`upload`, `getUrl`, `delete`) |
