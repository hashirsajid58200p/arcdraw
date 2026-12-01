import type { UserDto } from "./contracts";

export interface AuthSession {
  token: string;
  expiresAt?: string;
  user: UserDto;
}

export interface AuthAdapter {
  getSession(authHeader?: string | null, cookieHeader?: string | null): Promise<AuthSession | null>;
  register(input: { email: string; name: string; password: string }): Promise<AuthSession>;
  logout(token: string): Promise<void>;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface EmailAdapter {
  send(message: EmailMessage): Promise<{ id: string; delivered: boolean }>;
}

export interface StoredAsset {
  fileId: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface StorageAdapter {
  upload(file: Blob, fileId?: string): Promise<StoredAsset>;
  getUrl(fileId: string): Promise<string | null>;
  delete(fileId: string): Promise<void>;
}
