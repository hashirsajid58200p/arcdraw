import type { AuthAdapter, AuthSession, EmailAdapter } from "@unamed/shared";

export interface EnvBindings {
  ASSETS: Fetcher;
  DB: D1Database;
  KV: KVNamespace;
  BOARD_ROOM: DurableObjectNamespace;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  BREVO_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_FROM_NAME?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  AUTH_SECRET?: string;
  APP_ORIGIN?: string;
  WEB_ORIGIN?: string;
  APP_ENV?: string;
}

export interface AppVariables {
  session: AuthSession | null;
  authAdapter: AuthAdapter;
  emailAdapter: EmailAdapter;
  requestId: string;
}

export interface AppEnv {
  Bindings: EnvBindings;
  Variables: AppVariables;
}
