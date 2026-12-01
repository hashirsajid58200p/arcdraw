const PBKDF2_ITERATIONS = 100_000;

export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days = 2,592,000s

export interface SessionJwtPayload {
  sub: string;
  jti: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function fromBase64Url(b64url: string): Uint8Array {
  const pad = b64url.length % 4 === 0 ? "" : "=".repeat(4 - (b64url.length % 4));
  return fromBase64(b64url.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/** Hash a user password using WebCrypto PBKDF2-SHA256 (Edge/Worker native, zero deps). */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

/** Verify a password against a stored PBKDF2-SHA256 hash string. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;
  const salt = fromBase64(parts[2]!);
  const expected = fromBase64(parts[3]!);

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    expected.length * 8,
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

/** Generate a cryptographically random 6-digit numeric OTP code. */
export function generateNumericOtp(): string {
  const arr = crypto.getRandomValues(new Uint32Array(1));
  return String((arr[0]! % 900_000) + 100_000);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** Sign a persistent HS256 JWT (defaults to 30 days / 2,592,000s). */
export async function signJwt(
  claims: Omit<SessionJwtPayload, "iat" | "exp">,
  secret: string,
  ttlSeconds = SESSION_TTL_SECONDS,
): Promise<{ token: string; payload: SessionJwtPayload }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionJwtPayload = {
    ...claims,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const headerPart = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })),
  );
  const payloadPart = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${headerPart}.${payloadPart}`;
  const key = await importHmacKey(secret);
  const sigBuffer = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(signingInput),
  );
  const sigPart = toBase64Url(new Uint8Array(sigBuffer));
  return { token: `${signingInput}.${sigPart}`, payload };
}

/** Verify an HS256 JWT signature and expiration claim. Returns payload or null. */
export async function verifyJwt(
  token: string,
  secret: string,
  options: { ignoreExpiration?: boolean } = {},
): Promise<SessionJwtPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) return null;

  try {
    const header = JSON.parse(new TextDecoder().decode(fromBase64Url(headerPart))) as {
      alg?: string;
      typ?: string;
    };
    if (header.alg !== "HS256") return null;

    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigPart);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes as BufferSource,
      new TextEncoder().encode(`${headerPart}.${payloadPart}`),
    );
    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(payloadPart)),
    ) as SessionJwtPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== "number") return null;

    if (!options.ignoreExpiration && payload.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
