import { BRAND } from "@unamed/shared";

export interface StoredAiConfig {
  provider: string;
  model: string;
  customBaseUrl: string;
  maskedKey: string;
  hasKey: boolean;
  sessionOnly: boolean;
  updatedAt: string;
}

interface EncryptedVaultRecord {
  provider: string;
  model: string;
  customBaseUrl: string;
  maskedKey: string;
  ciphertextB64?: string;
  ivB64?: string;
  updatedAt: string;
}

const VAULT_STORAGE_KEY = `${BRAND.storagePrefix}_ai_vault_v1`;
const IDB_NAME = `${BRAND.storagePrefix}-crypto-vault`;
const IDB_STORE = "keys";
const MASTER_KEY_ID = "local-aes-gcm-v1";
export const AI_CONFIG_UPDATED_EVENT = "arcdraw:ai-config-updated";

// In-memory state for active session (supports session-only zero-persistence mode)
let memorySessionConfig: {
  provider: string;
  model: string;
  customBaseUrl: string;
  apiKey: string;
  sessionOnly: boolean;
  updatedAt: string;
} | null = null;

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function sanitizeSecret(message: string, secret?: string | null): string {
  if (!secret || !secret.trim()) return message;
  return message.split(secret.trim()).join("[REDACTED]");
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOrCreateMasterKey(): Promise<CryptoKey> {
  const db = await openVaultDb();
  const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(MASTER_KEY_ID);
    req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
    req.onerror = () => reject(req.error);
  });
  if (existing) return existing;

  // Non-extractable AES-GCM 256-bit key stays protected inside browser IndexedDB
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    const req = tx.objectStore(IDB_STORE).put(key, MASTER_KEY_ID);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  return key;
}

function emitAiConfigChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AI_CONFIG_UPDATED_EVENT));
  }
}

export async function saveAiVaultConfig(input: {
  provider: string;
  model: string;
  apiKey: string;
  customBaseUrl?: string;
  sessionOnly?: boolean;
}): Promise<StoredAiConfig> {
  const cleanKey = input.apiKey.trim();
  const cleanProvider = input.provider.trim().toLowerCase();
  const cleanModel = input.model.trim();
  const cleanBaseUrl = (input.customBaseUrl ?? "").trim();
  const now = new Date().toISOString();

  memorySessionConfig = {
    provider: cleanProvider,
    model: cleanModel,
    customBaseUrl: cleanBaseUrl,
    apiKey: cleanKey,
    sessionOnly: Boolean(input.sessionOnly),
    updatedAt: now,
  };

  if (typeof window !== "undefined") {
    if (input.sessionOnly) {
      window.localStorage.removeItem(VAULT_STORAGE_KEY);
    } else {
      let ciphertextB64: string | undefined;
      let ivB64: string | undefined;
      if (cleanKey && typeof crypto !== "undefined" && crypto.subtle) {
        const masterKey = await getOrCreateMasterKey();
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(cleanKey);
        const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, masterKey, encoded);
        ciphertextB64 = bytesToBase64(new Uint8Array(cipher));
        ivB64 = bytesToBase64(iv);
      }
      const record: EncryptedVaultRecord = {
        provider: cleanProvider,
        model: cleanModel,
        customBaseUrl: cleanBaseUrl,
        maskedKey: maskApiKey(cleanKey),
        ciphertextB64,
        ivB64,
        updatedAt: now,
      };
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(record));
    }
  }

  emitAiConfigChanged();
  return {
    provider: cleanProvider,
    model: cleanModel,
    customBaseUrl: cleanBaseUrl,
    maskedKey: maskApiKey(cleanKey),
    hasKey: Boolean(cleanKey),
    sessionOnly: Boolean(input.sessionOnly),
    updatedAt: now,
  };
}

export async function loadAiVaultConfig(): Promise<{
  meta: StoredAiConfig | null;
  apiKey: string;
}> {
  if (memorySessionConfig) {
    return {
      meta: {
        provider: memorySessionConfig.provider,
        model: memorySessionConfig.model,
        customBaseUrl: memorySessionConfig.customBaseUrl,
        maskedKey: maskApiKey(memorySessionConfig.apiKey),
        hasKey: Boolean(memorySessionConfig.apiKey),
        sessionOnly: memorySessionConfig.sessionOnly,
        updatedAt: memorySessionConfig.updatedAt,
      },
      apiKey: memorySessionConfig.apiKey,
    };
  }

  if (typeof window === "undefined") {
    return { meta: null, apiKey: "" };
  }

  try {
    const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return { meta: null, apiKey: "" };
    const record = JSON.parse(raw) as EncryptedVaultRecord;
    let decryptedKey = "";
    if (record.ciphertextB64 && record.ivB64 && crypto?.subtle) {
      try {
        const masterKey = await getOrCreateMasterKey();
        const iv = base64ToBytes(record.ivB64);
        const cipher = base64ToBytes(record.ciphertextB64);
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: iv as BufferSource },
          masterKey,
          cipher as BufferSource,
        );
        decryptedKey = new TextDecoder().decode(plain);
      } catch {
        decryptedKey = "";
      }
    }

    const meta: StoredAiConfig = {
      provider: record.provider || "gemini",
      model: record.model || "",
      customBaseUrl: record.customBaseUrl || "",
      maskedKey: record.maskedKey || maskApiKey(decryptedKey),
      hasKey: Boolean(decryptedKey),
      sessionOnly: false,
      updatedAt: record.updatedAt || new Date().toISOString(),
    };

    if (decryptedKey) {
      memorySessionConfig = {
        provider: meta.provider,
        model: meta.model,
        customBaseUrl: meta.customBaseUrl,
        apiKey: decryptedKey,
        sessionOnly: false,
        updatedAt: meta.updatedAt,
      };
    }

    return { meta, apiKey: decryptedKey };
  } catch {
    return { meta: null, apiKey: "" };
  }
}

export async function clearAiVaultConfig(): Promise<void> {
  memorySessionConfig = null;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(VAULT_STORAGE_KEY);
    try {
      const db = await openVaultDb();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(MASTER_KEY_ID);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Ignore cleanup errors
    }
  }
  emitAiConfigChanged();
}
