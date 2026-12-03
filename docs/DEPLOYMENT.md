# Cloudflare Free-Tier Production Deployment Guide — Arcdraw

Arcdraw is architected to run on the **Cloudflare Free Tier** as a single unified Worker (`app.arcdraw.workers.dev`):
- **Next.js Static Export (`apps/web/out`)** served via Workers Static Assets (`ASSETS` binding) — bypasses SSR Worker bundle size limits.
- **Hono Edge API + `BoardRoomDO` Durable Object** (SQLite + WebSocket Hibernation API + WebRTC voice signaling).
- **Cloudflare D1** (`unamed-db` SQLite persistence) + **Cloudflare KV** (sessions, rate limiting, share cache).

---

## Step-by-Step Deployment

### 1. Authenticate with Cloudflare
```bash
pnpm --filter api exec wrangler login
```

### 2. Provision D1 Database & KV Namespace
```bash
# Create D1 database
pnpm --filter api exec wrangler d1 create unamed-db
# Copy the printed database_id into apps/api/wrangler.jsonc -> d1_databases[0].database_id

# Create KV namespace
pnpm --filter api exec wrangler kv namespace create KV
# Copy the printed id into apps/api/wrangler.jsonc -> kv_namespaces[0].id
```

### 3. Apply Remote D1 Migrations
```bash
pnpm --filter api exec wrangler d1 migrations apply unamed-db --remote
```

### 4. Set Production Worker Secrets
Upload `AUTH_SECRET` (min 16 chars), `APP_ENV="production"`, `APP_ORIGIN` / `WEB_ORIGIN`, and optional email/OAuth credentials (`BREVO_API_KEY`, `GOOGLE_CLIENT_ID`, `GITHUB_CLIENT_ID`, etc.) via `wrangler secret bulk`.
> **BYOK AI Security:** Server-side AI keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) are **disabled** in production. Users connect their own LLM keys client-side inside browser-encrypted `AES-GCM` storage.

### 5. Build, Verify & Deploy
```bash
pnpm typecheck
pnpm test
pnpm run deploy
```

### 6. GitHub Actions Auto-Deploy
Commits pushed to `main` automatically trigger [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) using the `CLOUDFLARE_API_TOKEN` repository secret to build and deploy `app` seamlessly.

### 7. Verify Worker Bundle Size (< 3 MiB Free-Tier Limit)
```bash
cd apps/api
./node_modules/.bin/wrangler deploy --dry-run --outdir dist-check
```
