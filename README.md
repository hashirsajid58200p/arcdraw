# Arcdraw — Collaborative Infinite Whiteboard & Edge AI Workspace

> A full-stack, zero-bloat collaborative whiteboard and visual diagramming studio built from scratch with **Next.js 16**, **Hono**, **Cloudflare Workers**, **Durable Objects**, **Cloudflare D1**, **RoughJS**, and a **browser-encrypted BYOK AI Canvas Agent**.

[![Live App](https://img.shields.io/badge/Live%20App-app.arcdraw.workers.dev-f59e0b?style=flat-square&logo=cloudflare&logoColor=white)](https://app.arcdraw.workers.dev)
[![Deploy to Cloudflare](https://github.com/hashirsajid58200p/arcdraw/actions/workflows/deploy.yml/badge.svg)](https://github.com/hashirsajid58200p/arcdraw/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20DO%20%2B%20D1-f38020?style=flat-square&logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com/)

**Live App:** [https://app.arcdraw.workers.dev](https://app.arcdraw.workers.dev)

---

## Visual Previews

![Arcdraw Landing Studio & Interactive Mini Canvas](docs/screenshots/hero-landing.png)

| Infinite Canvas & Microservices Studio | Live Room Presence, Cursors & 3D Avatars |
| :---: | :---: |
| ![Arcdraw Canvas Workspace](docs/screenshots/board-workspace.png) | ![Arcdraw Live Rooms & Animated Cursors](docs/screenshots/live-collab-sections.png) |

| Gender-Split Circular 3D Avatars & `@username` Setup | Restrained 17-Provider BYOK Vault (`Provider and models`) |
| :---: | :---: |
| ![Arcdraw Profile Onboarding Modal](docs/screenshots/profile-onboarding.png) | ![Arcdraw BYOK AI Provider Selector](docs/screenshots/settings-byok.png) |

---

## Architecture Overview

This monorepo is organized into 3 TypeScript pnpm workspaces + unified Vitest suites:

```
arcdraw/
├── apps/
│   ├── web/                        # Frontend Workspace (Next.js 16 Static Export + React 19 + Tailwind v4)
│   │   ├── src/
│   │   │   ├── app/                # App Router pages (/, /board, /dashboard, /templates, /settings, /login, /share)
│   │   │   ├── components/
│   │   │   │   ├── ai/             # AiProviderConfigPanel (17 BYOK providers, live model discovery, Session-only mode)
│   │   │   │   ├── brand/          # BrandLogo, AiProviderIcon, OwlMascot, WorkspaceTourGuide
│   │   │   │   ├── canvas/         # InteractiveCanvas, BoardWorkspaceEditor, StyleInspector, LiveStudioCapsule, CollabDrawer, AiStudioDrawer
│   │   │   │   ├── dashboard/      # WorkspaceShell, WorkspaceMembersDialog & board management views
│   │   │   │   ├── landing/        # LandingNavbar, LandingMiniCanvas, StudioSections, StudioWindowPlate, AnimatedStudioCursor
│   │   │   │   ├── profile/        # AvatarSelector (Male/Female circular 3D busts) & ProfileOnboardingModal
│   │   │   │   └── ui/             # Button, Input, Sheet (StudioSidePanel), Dialog, UserAvatar, ThemeHydrator
│   │   │   ├── engine/             # 100% custom Canvas2D engine (bounds, hitTest, bindings, snapping, history, mermaid, export)
│   │   │   ├── lib/                # aiKeyVault (AES-GCM), aiProviders (native Gemini + Anthropic + OpenAI-compat), aiCanvasTools, aiCanvasAgent, collabClient, voiceHuddleClient, localProfile
│   │   │   └── stores/             # Zustand stores (canvasStore, viewportStore, collabStore, workspaceStore, uiStore)
│   │   ├── public/
│   │   │   ├── avatars/            # 10 yellow-accented 3D cartoon avatars (avatar-01.webp .. avatar-10.webp)
│   │   │   └── fonts/              # Bundled Virgil hand-drawn WOFF2
│   │   └── package.json
│   │
│   └── api/                        # Edge Backend Service (Cloudflare Worker + Hono + Drizzle ORM)
│       ├── src/
│       │   ├── adapters/           # JwtAuthAdapter, BrevoEmailAdapter, ResendEmailAdapter, ConsoleEmailAdapter, LocalAssetMetadata
│       │   ├── db/                 # Drizzle SQLite schema & seed helpers
│       │   ├── durable-objects/    # BoardRoomDO (SQLite storage + WebSocket Hibernation + D1 alarm flushes + WebRTC signaling)
│       │   ├── lib/                # Edge crypto & workspace access helpers
│       │   ├── middleware/         # CORS, 30-day HS256 JWT auth context, KV rate limiter, error handler
│       │   ├── routes/             # /api/health, /auth, /profiles, /boards, /workspaces, /folders, /comments, /share, /versions, /libraries, /ai, /assets
│       │   ├── types.ts
│       │   └── index.ts            # Hono router + WebSocket /ws/board/:id upgrade + Static ASSETS fallback
│       ├── drizzle/                # Versioned Cloudflare D1 SQL migrations
│       ├── wrangler.jsonc
│       └── package.json
│
├── packages/
│   └── shared/                     # Shared Library Workspace (@unamed/shared)
│       ├── src/
│       │   ├── avatars.ts          # AVATAR_CATALOG, MALE_AVATARS, FEMALE_AVATARS & username normalization/validation
│       │   ├── brand.ts            # Centralized BRAND config & color tokens
│       │   ├── contracts.ts        # Zod API & DTO contracts
│       │   ├── elements.ts         # Immutable CanvasElement union & defaults
│       │   ├── protocol.ts         # Real-time WebSocket message & presence schemas
│       │   ├── reconcile.ts        # Deterministic (version, versionNonce) CRDT reconciliation
│       │   └── schema/             # Element & Scene schemas
│       └── package.json
│
├── tests/                          # Unified Vitest Test Suites
│   ├── api.test.ts                 # Hono API, JWT auth, BYOK-only /api/ai & SSRF proxy guards
│   ├── diagrams.test.ts            # Mermaid & Markdown mindmap layout converters
│   ├── engine.test.ts              # Geometry, transforms, bindings, snapping, clipboard & undo/redo
│   ├── profile-and-ai.test.ts      # Avatar catalog, @username rules, AES-GCM masking, Gemini thoughtSignature & AI canvas tools
│   ├── shared.test.ts              # Shared schemas & CRDT reconciliation
│   └── templates.test.ts           # Built-in board template integrity
│
├── .github/workflows/deploy.yml    # Automated build & Cloudflare Worker deploy on push to main
├── docs/                           # Architecture docs & visual previews
│   ├── screenshots/                # Verified UI showcase captures
│   ├── DEPLOYMENT.md
│   ├── DESIGN_SYSTEM.md
│   └── REFERENCE_MAP.md
├── LICENSE                         # MIT License
├── SECURITY.md                     # BYOK crypto vault & vulnerability reporting policy
└── package.json                    # Monorepo root workspaces & scripts
```

### Edge Request & Data Flow

```mermaid
flowchart LR
  Browser["Browser (Next.js Static Export +\nAES-GCM BYOK Vault +\nTool-Calling AI Agent)"]
  Assets["Workers Static Assets\n(apps/web/out)"]
  Hono["Hono Edge Worker\n(app.arcdraw.workers.dev)"]
  DO["BoardRoomDO\n(Durable Object SQLite +\nWebSocket Hibernation)"]
  D1[("Cloudflare D1\n(unamed-db)")]
  KV[("Cloudflare KV\n(Sessions & Rate Limits)")]
  LLM["User's Chosen LLM API\n(17 Providers + Ollama)"]

  Browser <-->|"HTTPS Static HTML/WebP"| Assets
  Browser <-->|"REST JSON (/api/*)"| Hono
  Browser <-->|"WebSocket (/ws/board/:id)"| DO
  Browser -->|"Direct HTTPS / Stateless Relay"| LLM
  Hono --> D1
  Hono --> KV
  DO -->|"Alarm-throttled flush"| D1
```

---

## Core Features

- **100% Custom 60fps Canvas2D Engine (`apps/web/src/engine/`):**
  - Dual-layer DPR-scaled rendering (`RoughGenerator` `versionNonce` offscreen caching + frustum-culled interactive overlay).
  - 12 element types: Rectangle, Ellipse, Diamond, Sticky Note, Line, Arrow (straight/curved/elbowed + dynamic arrowheads + crisp pill labels), Pressure-sensitive Freedraw (`perfect-freehand`), Text (standalone & bound), Frame, Image (`idb`), Mindmap Node, and Code Block.
  - Smart edge-snapping arrow bindings, multi-page workspace isolation, smart alignment guides, context menu, and `1x`/`2x`/`3x` PNG, SVG, WebP, HTML, and `.arcdraw.json` export.
- **Real-Time Edge Multiplayer & Voice Huddles (`BoardRoomDO` + `VoiceHuddleClient`):**
  - Instant room creation (`Go live`), Watch-only / Edit link switching, host lock controls, WebRTC P2P audio mesh huddles with Perfect Negotiation & VAD speaking rings (plus listen-only fallback), live collaborator cursors, viewport Follow mode, and pinned shape links in Room Chat (`CollabDrawer`).
- **Circular Gender-Split 3D Avatars & Unique D1 `@username` (`AvatarSelector`):**
  - Two-tab onboarding (`Profile` & `AI Provider`) lets visitors switch between **Male** and **Female** circular 3D avatar groups (10 busts total), enter a Display Name, and claim a D1-enforced unique `@username` (or continue immediately as an auto-assigned Guest).
  - Avatars and `@username` handles sync live into Room Chat, the People tab, the `LiveStudioCapsule` presence bar, and canvas cursors.
- **Zero-Exposure BYOK Multi-Provider AI & Orthogonal Diagram Agent (`AiStudioDrawer` + `AiProviderConfigPanel`):**
  - Zero shared developer/server AI keys. Users connect their own API key inside the restrained **Provider and models** vault across **17 supported providers** (Groq, OpenAI, Google Gemini, Anthropic, xAI, DeepSeek, Mistral AI, OpenRouter, Qwen, Together AI, Cerebras, Fireworks AI, Perplexity, Cohere, SambaNova, Ollama Local, and Custom OpenAI-compatible endpoints) with live model discovery and optional **Session only** RAM storage.
  - Native **Google Gemini `generateContent`** adapter preserves opaque `thoughtSignature` parts across multi-turn function calls and cleanly unwraps array-shaped API error payloads.
  - The upgraded **Assistant** (`AiStudioDrawer`) combines starter prompts, live tool execution traces, inline provider/model switching, and one-click `Undo step` across 8 structured canvas tools (`get_canvas_state`, `create_elements`, `connect_elements`, `create_structured_diagram`, `update_elements`, `delete_elements`, `organize_into_frames`, `fit_viewport`) — including collision-free orthogonal elbow-routed diagrams with DAG tiering, barycenter crossing minimization, enclosing frames, and pill arrow labels.

---

## Quick Start

### 1. Prerequisites
- **Node.js**: `>= 22.0.0` (tested on `v24.x`)
- **pnpm**: `12.x` (`corepack enable` or `npm i -g pnpm`)

### 2. Installation
```bash
pnpm install
```

### 3. Environment Configuration
```bash
cp apps/api/.dev.vars.example apps/api/.dev.vars
cp apps/web/.env.example apps/web/.env.local
```

Optional local secrets in `apps/api/.dev.vars`:
- `AUTH_SECRET`: Minimum 16-character secret for signing 30-day JWT auth tokens (outside development).
- `BREVO_API_KEY` / `RESEND_API_KEY` & `EMAIL_FROM`: Email delivery for verification/invites (falls back to `ConsoleEmailAdapter` locally).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` & `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: Optional OAuth login.

> AI API keys are **never configured on the server** — connect your personal LLM key directly in the browser under `/settings` or the Assistant drawer.

### 4. Initialize Local Database
```bash
pnpm db:migrate:local
pnpm db:seed:local
```

### 5. Run Locally
```bash
pnpm dev
```

- **Web App (Next.js Dev):** [http://localhost:3000](http://localhost:3000)
- **Worker + Static Bundle + API:** [http://localhost:8787](http://localhost:8787)

---

## Available Scripts

From the repository root:

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Starts Next.js web (`:3000`) and Cloudflare Worker API (`:8787`) in parallel. |
| `pnpm build` | Builds `@unamed/shared`, static Next.js export (`apps/web/out`), and typechecks `api`. |
| `pnpm typecheck` | Runs `tsc --noEmit` across all workspaces (`shared`, `api`, `web`). |
| `pnpm test` | Runs the complete Vitest test suite (`tests/`). |
| `pnpm db:generate` | Generates a new Drizzle SQL migration from `apps/api/src/db/schema.ts`. |
| `pnpm db:migrate:local` | Applies pending D1 migrations to the local Wrangler SQLite store. |
| `pnpm db:seed:local` | Seeds sample workspace & boards into local D1. |
| `pnpm run deploy` | Builds all workspaces and deploys the unified Worker via Wrangler. |

For design tokens and motion rules, see [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md).  
For Cloudflare provisioning details, see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## Security Architecture

See [`SECURITY.md`](SECURITY.md) for full details and vulnerability reporting instructions.

1. **Client-Side Encrypted BYOK Key Vault:** LLM API keys never enter D1, KV, cookies, or logs. Keys are encrypted in-browser via **Web Crypto AES-GCM** with a non-extractable 256-bit `CryptoKey` stored in IndexedDB (`arcdraw-crypto-vault`), with an optional **Session only** RAM mode that clears on tab close.
2. **Zero Shared Server AI Keys & SSRF Relay Protection:** `/api/ai/diagram` rejects server-key fallback (`403 BYOK_CLIENT_REQUIRED`). When a provider requires a CORS relay, `/api/ai/proxy` validates strict HTTPS allowlists (`ALLOWED_PROVIDER_HOSTS`) and blocks private/loopback networks without persisting headers or payloads.
3. **Database-Enforced Unique `@username` Claims:** `/api/profiles/claim` validates handles against reserved patterns, enforces D1 `UNIQUE` uniqueness (`409 USERNAME_TAKEN`), and binds updates to a SHA-256 hashed browser `claimTokenHash`.
4. **Edge Rate Limiting & Auth:** Sensitive routes use KV-backed sliding rate limiters (`kvRateLimiter`), Zod schema validation, and 30-day HS256 JWTs with KV revocation blocklists.

---

## Database Schema

Relational schemas live in [`apps/api/src/db/schema.ts`](apps/api/src/db/schema.ts) and are versioned in `apps/api/drizzle/`:
- `local_profiles` (`username` unique handle, `display_name`, `avatar_id`, `avatar_color`, `claim_token_hash`)
- `users`, `workspaces`, `workspace_members`, `workspace_invites`, `folders`
- `boards`, `board_snapshots`, `board_assets`, `board_comments`, `custom_libraries`, `dev_email_inbox`

Apply migrations remotely before deploying schema updates:
```bash
pnpm --filter api exec wrangler d1 migrations apply unamed-db --remote
```

---

## Unified Deployment (Cloudflare Workers + GitHub Actions)

The entire monorepo runs as a **single unified Cloudflare Worker** at [https://app.arcdraw.workers.dev](https://app.arcdraw.workers.dev):

- `/` , `/board`, `/dashboard`, `/templates`, `/settings`, `/login`, `/share` → Static Assets (`apps/web/out`)
- `/api/*` → Hono Edge API Worker
- `/ws/board/:id` → `BoardRoomDO` Durable Object WebSocket Room

Every push to `main` automatically runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) (`pnpm install --frozen-lockfile` → `pnpm build` → `pnpm --filter api run deploy`) using the repository's `CLOUDFLARE_API_TOKEN` secret.

---

## License

Released under the [MIT License](./LICENSE) © 2026 Hashir Sajid.
