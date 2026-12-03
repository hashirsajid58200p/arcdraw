# Security Policy

## Client-Side BYOK AI Key Vault

Arcdraw is designed around a **zero-server-key** Bring Your Own Key (BYOK) architecture:

- **In-Browser Encryption:** API keys entered in `/settings` or the Assistant drawer are encrypted locally using **Web Crypto AES-GCM (256-bit)**. The non-extractable `CryptoKey` is stored in browser IndexedDB (`arcdraw-crypto-vault`), while ciphertext is stored in `localStorage` (`arcdraw_ai_vault_v1`).
- **Session-Only Mode:** Enabling **Session only** keeps the API key strictly in JavaScript memory (`memorySessionConfig`) and removes any persisted ciphertext from `localStorage`, clearing on tab close.
- **No Server Persistence:** LLM API keys never enter Cloudflare D1, KV, cookies, Durable Objects, or Worker logs. Error messages in the UI pass through `sanitizeSecret()` to redact any accidental key echoes.
- **Stateless SSRF-Protected CORS Relay:** Direct browser requests are preferred. When a provider requires a CORS relay (`/api/ai/proxy`), the Worker enforces HTTPS-only public endpoints, blocks loopback/private network ranges, restricts headers to a tight allowlist, and checks `ALLOWED_PROVIDER_HOSTS` (unless `allowCustomHost` is explicitly set for custom/self-hosted endpoints) without persisting payloads or credentials.

## Edge & Collaboration Controls

- **Rate Limiting & Validation:** API routes validate payloads with Zod and apply Cloudflare KV-backed rate limits (`kvRateLimiter`).
- **Unique `@username` Claims:** `/api/profiles/claim` enforces D1 `UNIQUE` handle constraints and binds profile updates to a SHA-256 hashed browser `claimTokenHash`.
- **Auth Tokens:** Session tokens use HS256 JWTs with KV revocation support.

## Reporting a Vulnerability

If you discover a security vulnerability in Arcdraw:

1. **Do not** open a public GitHub issue with exploit details or exposed secrets.
2. Report privately via GitHub Security Advisories (`Security` → `Advisories` → `New draft security advisory` on `hashirsajid58200p/arcdraw`) or contact the maintainer directly.
3. Include clear reproduction steps, affected files/endpoints, and potential impact so the issue can be verified and patched promptly.
