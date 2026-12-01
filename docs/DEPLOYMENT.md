# Cloudflare Free-Tier Production Deployment Guide

Unamed is architected to run 100% on the **Cloudflare Free Tier** with zero credit-card-required add-ons:
- **Next.js Static Export (`apps/web/out`)** served via Workers Static Assets (`ASSETS` binding) — completely bypasses SSR Worker bundle size limits.
- **Hono API + `BoardRoomDO` Durable Object** (SQLite + WebSocket Hibernation API).
- **Cloudflare D1** (SQLite relational persistence) + **Cloudflare KV** (sessions, rate limiting, share cache).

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

### 3. Apply Remote D1 Migrations (and Optional Starter Seed)
```bash
pnpm --filter api exec wrangler d1 migrations apply unamed-db --remote
```

### 4. Set Worker Secrets
```bash
# Optional: Google Gemini Free API key for AI Studio
pnpm --filter api exec wrangler secret put GEMINI_API_KEY
```

To disable demo auth in production, set `DUMMY_AUTH_ENABLED = "false"` in `apps/api/wrangler.jsonc` `"vars"` once your production `AuthAdapter` is wired.

### 5. Build & Deploy
```bash
pnpm typecheck
pnpm test
pnpm deploy
```

### 6. Verify Worker Bundle Size (< 3 MiB Free-Tier Limit)
```bash
cd apps/api
./node_modules/.bin/wrangler deploy --dry-run --outdir dist-check
```
