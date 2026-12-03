export type AvatarGender = "male" | "female";

export interface AvatarPreset {
  id: string;
  label: string;
  gender: AvatarGender;
  url: string;
}

export const AVATAR_CATALOG: readonly AvatarPreset[] = [
  { id: "avatar-01", label: "Hoodie Sketcher", gender: "male", url: "/avatars/avatar-01.webp" },
  { id: "avatar-02", label: "Studio Creator", gender: "female", url: "/avatars/avatar-02.webp" },
  { id: "avatar-03", label: "Cardigan Designer", gender: "female", url: "/avatars/avatar-03.webp" },
  { id: "avatar-04", label: "Architect", gender: "female", url: "/avatars/avatar-04.webp" },
  { id: "avatar-05", label: "Lead Illustrator", gender: "female", url: "/avatars/avatar-05.webp" },
  { id: "avatar-06", label: "Product Builder", gender: "male", url: "/avatars/avatar-06.webp" },
  { id: "avatar-07", label: "Systems Thinker", gender: "male", url: "/avatars/avatar-07.webp" },
  { id: "avatar-08", label: "Flow Strategist", gender: "female", url: "/avatars/avatar-08.webp" },
  { id: "avatar-09", label: "UI Drafter", gender: "male", url: "/avatars/avatar-09.webp" },
  { id: "avatar-10", label: "Code Architect", gender: "male", url: "/avatars/avatar-10.webp" },
] as const;

export const MALE_AVATARS = AVATAR_CATALOG.filter((a) => a.gender === "male");
export const FEMALE_AVATARS = AVATAR_CATALOG.filter((a) => a.gender === "female");

export const DEFAULT_AVATAR_ID = AVATAR_CATALOG[0]!.id;

const AVATAR_BY_ID = new Map(AVATAR_CATALOG.map((item) => [item.id, item]));

export function isValidAvatarId(avatarId?: string | null): boolean {
  return Boolean(avatarId && AVATAR_BY_ID.has(avatarId));
}

export function resolveAvatarUrl(avatarId?: string | null): string | null {
  if (!avatarId) return null;
  if (avatarId.startsWith("/avatars/") || avatarId.startsWith("https://")) {
    return avatarId;
  }
  return AVATAR_BY_ID.get(avatarId)?.url ?? null;
}

export function getRandomAvatarId(): string {
  const index = Math.floor(Math.random() * AVATAR_CATALOG.length);
  return AVATAR_CATALOG[index]?.id ?? DEFAULT_AVATAR_ID;
}

const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "arcdraw",
  "support",
  "system",
  "mod",
  "moderator",
  "root",
  "api",
  "null",
  "undefined",
  "anonymous",
]);

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "");
}

export function validateUsername(
  raw: string,
): { ok: true; username: string } | { ok: false; reason: string } {
  const normalized = normalizeUsername(raw);
  if (normalized.length < 3) {
    return { ok: false, reason: "Username must be at least 3 characters (letters, numbers, _)." };
  }
  if (normalized.length > 20) {
    return { ok: false, reason: "Username must be 20 characters or fewer." };
  }
  if (!/^[a-z][a-z0-9_]{2,19}$/.test(normalized)) {
    return { ok: false, reason: "Start with a letter and use only lowercase letters, numbers, or _." };
  }
  if (normalized.startsWith("guest_")) {
    return { ok: false, reason: "guest_ prefix is reserved for auto-assigned guests." };
  }
  if (RESERVED_USERNAMES.has(normalized)) {
    return { ok: false, reason: "That username is reserved." };
  }
  return { ok: true, username: normalized };
}
