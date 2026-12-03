import {
  BRAND,
  DEFAULT_AVATAR_ID,
  getRandomAvatarId,
  harmonizeAvatarColor,
  isValidAvatarId,
  resolveAvatarUrl,
} from "@unamed/shared";

export interface LocalUserProfile {
  id: string;
  name: string;
  username: string;
  avatarId: string;
  avatarUrl: string;
  avatarColor: string;
  isGuest: boolean;
  onboardingCompleted: boolean;
  claimToken: string | null;
}

const STORAGE_KEY = `${BRAND.storagePrefix}_local_profile`;
export const PROFILE_UPDATED_EVENT = "arcdraw:profile-updated";

function makeGuestUsername(): string {
  return `guest_${Math.floor(1000 + Math.random() * 8999)}`;
}

function buildDefaultProfile(seedId?: string): LocalUserProfile {
  const avatarId = getRandomAvatarId();
  return {
    id: seedId || `user-${Math.floor(1000 + Math.random() * 8999)}`,
    name: "",
    username: makeGuestUsername(),
    avatarId,
    avatarUrl: resolveAvatarUrl(avatarId) ?? `/avatars/${DEFAULT_AVATAR_ID}.webp`,
    avatarColor: harmonizeAvatarColor(undefined),
    isGuest: true,
    onboardingCompleted: false,
    claimToken: null,
  };
}

function normalizeProfile(raw: Partial<LocalUserProfile>, fallbackId: string): LocalUserProfile {
  const avatarId = isValidAvatarId(raw.avatarId) ? raw.avatarId! : DEFAULT_AVATAR_ID;
  const username =
    typeof raw.username === "string" && raw.username.trim()
      ? raw.username.trim().toLowerCase()
      : makeGuestUsername();
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : fallbackId,
    name: typeof raw.name === "string" ? raw.name : "",
    username,
    avatarId,
    avatarUrl: resolveAvatarUrl(avatarId) ?? `/avatars/${DEFAULT_AVATAR_ID}.webp`,
    avatarColor: harmonizeAvatarColor(raw.avatarColor),
    isGuest: typeof raw.isGuest === "boolean" ? raw.isGuest : !raw.claimToken,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    claimToken: typeof raw.claimToken === "string" && raw.claimToken ? raw.claimToken : null,
  };
}

export function getLocalProfile(): LocalUserProfile {
  const fallbackId = `user-${Math.floor(1000 + Math.random() * 8999)}`;
  if (typeof window === "undefined") {
    return buildDefaultProfile(fallbackId);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalUserProfile>;
      if (parsed && typeof parsed.id === "string") {
        return normalizeProfile(parsed, fallbackId);
      }
    }
    const created = buildDefaultProfile(`user-${crypto.randomUUID().slice(0, 8)}`);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(created));
    return created;
  } catch {
    return buildDefaultProfile(fallbackId);
  }
}

export function saveLocalProfile(
  patch: Partial<
    Pick<
      LocalUserProfile,
      "id" | "name" | "username" | "avatarId" | "avatarColor" | "isGuest" | "onboardingCompleted" | "claimToken"
    >
  >,
): LocalUserProfile {
  const current = getLocalProfile();
  const nextAvatarId =
    patch.avatarId !== undefined && isValidAvatarId(patch.avatarId)
      ? patch.avatarId
      : current.avatarId;
  const next: LocalUserProfile = {
    id: patch.id !== undefined ? patch.id : current.id,
    name: patch.name !== undefined ? patch.name.trim() : current.name,
    username: patch.username !== undefined ? patch.username.trim().toLowerCase() : current.username,
    avatarId: nextAvatarId,
    avatarUrl: resolveAvatarUrl(nextAvatarId) ?? current.avatarUrl,
    avatarColor:
      patch.avatarColor !== undefined
        ? harmonizeAvatarColor(patch.avatarColor)
        : current.avatarColor,
    isGuest: patch.isGuest !== undefined ? patch.isGuest : current.isGuest,
    onboardingCompleted:
      patch.onboardingCompleted !== undefined
        ? patch.onboardingCompleted
        : current.onboardingCompleted,
    claimToken: patch.claimToken !== undefined ? patch.claimToken : current.claimToken,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT, { detail: next }));
    } catch {
      // Ignore storage failures
    }
  }
  return next;
}

export function assignGuestProfile(): LocalUserProfile {
  const current = getLocalProfile();
  const guestNum = Math.floor(1000 + Math.random() * 8999);
  const avatarId = getRandomAvatarId();
  return saveLocalProfile({
    name: current.name.trim() || `Guest ${guestNum}`,
    username: current.claimToken ? current.username : `guest_${guestNum}`,
    avatarId,
    isGuest: !current.claimToken,
    onboardingCompleted: true,
  });
}
