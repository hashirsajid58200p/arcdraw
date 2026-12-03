import { BRAND, harmonizeAvatarColor } from "@unamed/shared";

export interface LocalUserProfile {
  id: string;
  name: string;
  avatarColor: string;
}

const STORAGE_KEY = `${BRAND.storagePrefix}_local_profile`;

export function getLocalProfile(): LocalUserProfile {
  const fallbackId = `user-${Math.floor(1000 + Math.random() * 8999)}`;
  if (typeof window === "undefined") {
    return {
      id: fallbackId,
      name: "",
      avatarColor: harmonizeAvatarColor(undefined),
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalUserProfile>;
      if (parsed && typeof parsed.id === "string") {
        return {
          id: parsed.id,
          name: typeof parsed.name === "string" ? parsed.name : "",
          avatarColor: harmonizeAvatarColor(parsed.avatarColor),
        };
      }
    }
    const created: LocalUserProfile = {
      id: `user-${crypto.randomUUID().slice(0, 8)}`,
      name: "",
      avatarColor: harmonizeAvatarColor(undefined),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(created));
    return created;
  } catch {
    return {
      id: fallbackId,
      name: "",
      avatarColor: harmonizeAvatarColor(undefined),
    };
  }
}

export function saveLocalProfile(patch: Partial<Pick<LocalUserProfile, "name" | "avatarColor">>): LocalUserProfile {
  const current = getLocalProfile();
  const next: LocalUserProfile = {
    id: current.id,
    name: patch.name !== undefined ? patch.name.trim() : current.name,
    avatarColor: patch.avatarColor !== undefined ? harmonizeAvatarColor(patch.avatarColor) : current.avatarColor,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage failures
    }
  }
  return next;
}
