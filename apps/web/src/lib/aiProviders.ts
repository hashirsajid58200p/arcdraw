import { apiClient } from "./apiClient";
import { sanitizeSecret } from "./aiKeyVault";

export interface AiProviderDefinition {
  id: string;
  name: string;
  placeholder: string;
  requiresKey: boolean;
  supportsCustomUrl?: boolean;
  defaultBaseUrl?: string;
  catalogKey: string;
}

export const AI_PROVIDERS: readonly AiProviderDefinition[] = [
  { id: "groq", name: "Groq", placeholder: "gsk_...", requiresKey: true, catalogKey: "groq" },
  { id: "openai", name: "OpenAI", placeholder: "sk-proj-...", requiresKey: true, catalogKey: "openai" },
  { id: "gemini", name: "Google Gemini", placeholder: "AIzaSy...", requiresKey: true, catalogKey: "google" },
  { id: "anthropic", name: "Anthropic", placeholder: "sk-ant-...", requiresKey: true, catalogKey: "anthropic" },
  { id: "xai", name: "xAI (Grok)", placeholder: "xai-...", requiresKey: true, catalogKey: "xai" },
  { id: "deepseek", name: "DeepSeek", placeholder: "sk-...", requiresKey: true, catalogKey: "deepseek" },
  { id: "mistral", name: "Mistral AI", placeholder: "...", requiresKey: true, catalogKey: "mistral" },
  { id: "openrouter", name: "OpenRouter", placeholder: "sk-or-...", requiresKey: true, catalogKey: "openrouter" },
  { id: "qwen", name: "Qwen", placeholder: "sk-...", requiresKey: true, catalogKey: "alibaba" },
  { id: "together", name: "Together AI", placeholder: "...", requiresKey: true, catalogKey: "together" },
  { id: "cerebras", name: "Cerebras", placeholder: "csk-...", requiresKey: true, catalogKey: "cerebras" },
  { id: "fireworks", name: "Fireworks AI", placeholder: "fw_...", requiresKey: true, catalogKey: "fireworks" },
  { id: "perplexity", name: "Perplexity", placeholder: "pplx-...", requiresKey: true, catalogKey: "perplexity" },
  { id: "cohere", name: "Cohere", placeholder: "...", requiresKey: true, catalogKey: "cohere" },
  { id: "sambanova", name: "SambaNova", placeholder: "...", requiresKey: true, catalogKey: "sambanova" },
  {
    id: "ollama",
    name: "Ollama (Local)",
    placeholder: "Optional API Key",
    requiresKey: false,
    supportsCustomUrl: true,
    defaultBaseUrl: "http://localhost:11434",
    catalogKey: "ollama",
  },
  {
    id: "custom",
    name: "Custom Endpoint",
    placeholder: "Bearer token or key",
    requiresKey: false,
    supportsCustomUrl: true,
    catalogKey: "custom",
  },
] as const;

export interface AiModelItem {
  id: string;
  name: string;
  provider: string;
  contextWindow?: number | null;
  reasoning?: boolean;
}

export interface ListModelsResult {
  models: AiModelItem[];
  source: "live" | "manual";
  warning?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCallPart {
  id: string;
  name: string;
  argumentsJson: string;
  extraContent?: unknown;
}

export type AgentChatMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | {
      role: "assistant";
      content: string;
      toolCalls?: ToolCallPart[];
      rawParts?: unknown[];
    }
  | { role: "tool"; toolCallId: string; name: string; content: string };

const NON_CHAT_PATTERNS = [
  "tts",
  "whisper",
  "orpheus",
  "guard",
  "safeguard",
  "embed",
  "lyria",
  "banana",
  "image",
  "imagen",
  "audio",
  "transcribe",
  "robotics",
  "computer-use",
  "moderation",
  "realtime",
  "dall-e",
  "clip",
  "rerank",
  "aqa",
  "customtools",
  "antigravity",
  "deep-research",
  "argon",
  "vision-only",
  "babbage",
  "davinci",
  "ocr",
  "codex-mini",
];

let catalogCache: Record<string, { models?: Record<string, any> }> | null = null;
let catalogLastFetched = 0;
const modelsCache = new Map<string, { ts: number; data: AiModelItem[] }>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export function isPureChatModel(
  modelId: string,
  rawName = "",
  catalogEntry: {
    type?: string;
    temperature?: boolean;
    modalities?: { input?: string[]; output?: string[] };
  } | null = null,
): boolean {
  if (catalogEntry) {
    if (catalogEntry.type && catalogEntry.type !== "chat") return false;
    if (catalogEntry.temperature === false) return false;
    const out = catalogEntry.modalities?.output || [];
    if (out.length !== 1 || out[0] !== "text") return false;
    const inp = catalogEntry.modalities?.input || [];
    if (!inp.includes("text")) return false;
  }
  const combined = `${modelId} ${rawName}`.toLowerCase();
  return !NON_CHAT_PATTERNS.some((p) => combined.includes(p));
}

function enrichAndFilterModels(
  rawModels: Array<{ id: string; name?: string; contextWindow?: number }>,
  providerCatalog: Record<string, any>,
  provider: string,
): AiModelItem[] {
  const seen = new Set<string>();
  const out: AiModelItem[] = [];
  for (const item of rawModels) {
    const cleanId = (item.id || "").replace(/^models\//, "").trim();
    if (!cleanId || seen.has(cleanId)) continue;
    const meta = providerCatalog[cleanId] || null;
    if (!isPureChatModel(cleanId, item.name || "", meta)) continue;
    seen.add(cleanId);
    out.push({
      id: cleanId,
      name: meta?.name || item.name || cleanId,
      provider,
      contextWindow: meta?.limit?.context || item.contextWindow || null,
      reasoning: Boolean(meta?.reasoning),
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

async function getModelCatalog(): Promise<Record<string, { models?: Record<string, any> }>> {
  const now = Date.now();
  if (catalogCache && now - catalogLastFetched < 3_600_000) {
    return catalogCache;
  }
  try {
    const res = await fetch("https://models.dev/api.json", {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      catalogCache = (await res.json()) as Record<string, { models?: Record<string, any> }>;
      catalogLastFetched = now;
      return catalogCache;
    }
  } catch {
    // Non-fatal offline fallback
  }
  return catalogCache || {};
}

function isLocalhostUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    return u.hostname === "localhost" || u.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

async function fetchJsonDirectOrProxy(
  url: string,
  options: {
    method: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    allowCustomHost?: boolean;
  },
  providerLabel: string,
  secret?: string,
): Promise<any> {
  const tryDirect = async () => {
    const res = await fetch(url, {
      method: options.method,
      headers: options.headers,
      body: options.method === "POST" ? options.body : undefined,
      signal: AbortSignal.timeout(45_000),
    });
    return res;
  };

  let res: Response;
  try {
    res = await tryDirect();
  } catch (directErr) {
    // Retry via stateless CORS relay for remote HTTPS endpoints when browser blocks CORS
    if (isLocalhostUrl(url) || url.startsWith("http://")) {
      throw directErr;
    }
    res = await apiClient.proxyAi({
      url,
      method: options.method,
      headers: options.headers,
      body: options.body,
      allowCustomHost: options.allowCustomHost,
    });
  }

  if (!res.ok) {
    const rawText = await res.text().catch(() => "");
    let detail = rawText;
    try {
      const parsed = JSON.parse(rawText);
      const root = Array.isArray(parsed) ? parsed[0] : parsed;
      detail = root?.error?.message || root?.message || root?.error || rawText;
    } catch {
      // Keep text
    }
    const clean = sanitizeSecret(String(detail || "").trim(), secret).slice(0, 220);
    throw new Error(clean ? `${providerLabel} (${res.status}): ${clean}` : `${providerLabel} HTTP ${res.status}`);
  }

  return res.json();
}

export async function fetchModelsForProvider(
  provider: string,
  apiKey: string,
  customBaseUrl = "",
  forceRefresh = false,
): Promise<ListModelsResult> {
  const p = provider.trim().toLowerCase();
  const key = apiKey.trim();
  const base = customBaseUrl.trim().replace(/\/+$/, "");

  const def = AI_PROVIDERS.find((x) => x.id === p);
  if (!def) throw new Error(`Unsupported provider: ${provider}`);

  if (def.requiresKey && !key) {
    throw new Error(`Enter your ${def.name} API key first.`);
  }
  if (p === "custom" && !base) {
    throw new Error("Enter a Custom Base URL first.");
  }

  const cacheKey = `${p}:${key.slice(-6)}:${base}`;
  const cached = modelsCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { models: cached.data, source: "live" };
  }

  if (p === "perplexity") {
    return {
      models: [
        { id: "sonar", name: "Sonar", provider: "perplexity" },
        { id: "sonar-pro", name: "Sonar Pro", provider: "perplexity" },
        { id: "sonar-reasoning-pro", name: "Sonar Reasoning Pro", provider: "perplexity" },
      ],
      source: "manual",
      warning: "Perplexity has no /models discovery API; common models listed below or enter any ID manually.",
    };
  }

  const catalog = await getModelCatalog();
  const providerCatalog = catalog[def.catalogKey]?.models || {};

  let raw: Array<{ id: string; name?: string; contextWindow?: number }> = [];

  if (p === "gemini") {
    const data = await fetchJsonDirectOrProxy(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      { method: "GET" },
      "Gemini",
      key,
    );
    raw = Array.isArray(data.models)
      ? data.models
          .filter((m: any) => m.supportedGenerationMethods?.includes("generateContent"))
          .map((m: any) => ({
            id: String(m.name || "").replace(/^models\//, ""),
            name: m.displayName || String(m.name || "").replace(/^models\//, ""),
            contextWindow: m.inputTokenLimit,
          }))
      : [];
  } else if (p === "anthropic") {
    const data = await fetchJsonDirectOrProxy(
      "https://api.anthropic.com/v1/models",
      {
        method: "GET",
        headers: {
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
      },
      "Anthropic",
      key,
    );
    raw = Array.isArray(data.data)
      ? data.data.map((m: any) => ({ id: m.id, name: m.display_name || m.id }))
      : [];
  } else if (p === "ollama") {
    const endpoint = (base || "http://localhost:11434").replace(/\/v1$/, "");
    const data = await fetchJsonDirectOrProxy(
      `${endpoint}/api/tags`,
      {
        method: "GET",
        headers: key ? { Authorization: `Bearer ${key}` } : undefined,
        allowCustomHost: true,
      },
      "Ollama",
      key,
    );
    raw = Array.isArray(data.models)
      ? data.models.map((m: any) => ({ id: m.name, name: m.name }))
      : [];
  } else if (p === "openrouter") {
    const data = await fetchJsonDirectOrProxy(
      "https://openrouter.ai/api/v1/models?output_modalities=text",
      { method: "GET", headers: { Authorization: `Bearer ${key}` } },
      "OpenRouter",
      key,
    );
    raw = Array.isArray(data.data)
      ? data.data.slice(0, 80).map((m: any) => ({
          id: m.id,
          name: m.name || m.id,
          contextWindow: m.context_length,
        }))
      : [];
  } else if (p === "together") {
    const data = await fetchJsonDirectOrProxy(
      "https://api.together.xyz/v1/models",
      { method: "GET", headers: { Authorization: `Bearer ${key}` } },
      "Together AI",
      key,
    );
    raw = Array.isArray(data)
      ? data
          .filter((m: any) => !m.type || m.type === "chat")
          .map((m: any) => ({
            id: m.id,
            name: m.display_name || m.id,
            contextWindow: m.context_length,
          }))
      : [];
  } else if (p === "cohere") {
    const data = await fetchJsonDirectOrProxy(
      "https://api.cohere.com/v1/models",
      { method: "GET", headers: { Authorization: `Bearer ${key}` } },
      "Cohere",
      key,
    );
    const list = Array.isArray(data.models) ? data.models : Array.isArray(data.data) ? data.data : [];
    raw = list
      .filter((m: any) => !Array.isArray(m.endpoints) || m.endpoints.includes("chat"))
      .map((m: any) => ({
        id: m.name || m.id,
        name: m.name || m.id,
        contextWindow: m.context_length,
      }));
  } else {
    const urlMap: Record<string, string> = {
      groq: "https://api.groq.com/openai/v1/models",
      openai: "https://api.openai.com/v1/models",
      xai: "https://api.x.ai/v1/models",
      deepseek: "https://api.deepseek.com/models",
      mistral: "https://api.mistral.ai/v1/models",
      cerebras: "https://api.cerebras.ai/v1/models",
      fireworks: "https://api.fireworks.ai/inference/v1/models",
      sambanova: "https://api.sambanova.ai/v1/models",
      qwen: `${(base || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1").replace(/\/chat\/completions$/, "")}/models`,
      custom: `${base.replace(/\/chat\/completions$/, "")}/models`,
    };
    const url = urlMap[p]!;
    const data = await fetchJsonDirectOrProxy(
      url,
      {
        method: "GET",
        headers: key ? { Authorization: `Bearer ${key}` } : undefined,
        allowCustomHost: p === "custom" || p === "qwen",
      },
      def.name,
      key,
    );
    const arr = Array.isArray(data.data) ? data.data : [];
    raw = arr
      .filter((m: any) => {
        if (p === "openai") {
          const id = String(m.id || "");
          return (
            id.startsWith("gpt-") ||
            id.startsWith("o1") ||
            id.startsWith("o3") ||
            id.startsWith("o4") ||
            id.startsWith("chatgpt-")
          );
        }
        return true;
      })
      .map((m: any) => ({
        id: m.id,
        name: m.id,
        contextWindow: m.context_length,
      }));
  }

  const enriched = enrichAndFilterModels(raw, p === "ollama" ? {} : providerCatalog, p);
  modelsCache.set(cacheKey, { ts: Date.now(), data: enriched });
  return { models: enriched, source: "live" };
}

function getChatEndpoint(provider: string, customBaseUrl = ""): string {
  const base = customBaseUrl.trim().replace(/\/+$/, "");
  switch (provider) {
    case "groq":
      return "https://api.groq.com/openai/v1/chat/completions";
    case "openai":
      return "https://api.openai.com/v1/chat/completions";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
    case "xai":
      return "https://api.x.ai/v1/chat/completions";
    case "deepseek":
      return "https://api.deepseek.com/chat/completions";
    case "mistral":
      return "https://api.mistral.ai/v1/chat/completions";
    case "openrouter":
      return "https://openrouter.ai/api/v1/chat/completions";
    case "together":
      return "https://api.together.xyz/v1/chat/completions";
    case "perplexity":
      return "https://api.perplexity.ai/chat/completions";
    case "cohere":
      return "https://api.cohere.com/compatibility/v1/chat/completions";
    case "cerebras":
      return "https://api.cerebras.ai/v1/chat/completions";
    case "fireworks":
      return "https://api.fireworks.ai/inference/v1/chat/completions";
    case "sambanova":
      return "https://api.sambanova.ai/v1/chat/completions";
    case "qwen": {
      const root = base || "https://dashscope-intl.aliyuncs.com/compatible-mode/v1";
      return root.endsWith("/chat/completions") ? root : `${root}/chat/completions`;
    }
    case "ollama": {
      const root = (base || "http://localhost:11434").replace(/\/api\/tags$/, "");
      if (root.endsWith("/chat/completions")) return root;
      return root.endsWith("/v1") ? `${root}/chat/completions` : `${root}/v1/chat/completions`;
    }
    case "custom":
      if (!base) throw new Error("Custom Base URL is required.");
      return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

function sanitizeGeminiSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== "object") return schema;
  if (Array.isArray(schema)) return schema.map(sanitizeGeminiSchema);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (k === "$schema" || k === "additionalProperties") continue;
    out[k] = sanitizeGeminiSchema(v);
  }
  return out;
}

export async function sendProviderToolChat(input: {
  provider: string;
  model: string;
  apiKey: string;
  customBaseUrl?: string;
  messages: AgentChatMessage[];
  tools: ToolDefinition[];
}): Promise<{ text: string; toolCalls: ToolCallPart[]; rawParts?: unknown[] }> {
  const provider = input.provider.trim().toLowerCase();
  const apiKey = input.apiKey.trim();
  const def = AI_PROVIDERS.find((x) => x.id === provider);
  if (!def) throw new Error(`Unsupported provider: ${provider}`);
  if (def.requiresKey && !apiKey) throw new Error(`${def.name} API key is required.`);
  if (!input.model.trim()) throw new Error("Please select a model first.");

  if (provider === "gemini") {
    const sys = input.messages
      .filter((m): m is Extract<AgentChatMessage, { role: "system" }> => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const contents: Array<{ role: string; parts: unknown[] }> = [];
    for (const m of input.messages) {
      if (m.role === "system") continue;
      if (m.role === "user") {
        contents.push({ role: "user", parts: [{ text: m.content }] });
      } else if (m.role === "assistant") {
        if (m.rawParts && m.rawParts.length > 0) {
          contents.push({ role: "model", parts: m.rawParts });
        } else {
          const parts: unknown[] = [];
          if (m.content) parts.push({ text: m.content });
          for (const tc of m.toolCalls ?? []) {
            let parsedArgs = {};
            try {
              parsedArgs = JSON.parse(tc.argumentsJson);
            } catch {
              parsedArgs = {};
            }
            parts.push({ functionCall: { name: tc.name, args: parsedArgs } });
          }
          contents.push({
            role: "model",
            parts: parts.length > 0 ? parts : [{ text: "" }],
          });
        }
      } else if (m.role === "tool") {
        let parsedResp: unknown;
        try {
          parsedResp = JSON.parse(m.content);
        } catch {
          parsedResp = { result: m.content };
        }
        const responseObj =
          parsedResp && typeof parsedResp === "object" && !Array.isArray(parsedResp)
            ? parsedResp
            : { result: parsedResp };
        const fnPart = {
          functionResponse: {
            name: m.name,
            response: responseObj,
          },
        };
        const prev = contents[contents.length - 1];
        if (prev && prev.role === "function") {
          prev.parts.push(fnPart);
        } else {
          contents.push({ role: "function", parts: [fnPart] });
        }
      }
    }

    const geminiPayload: Record<string, unknown> = {
      contents,
      generationConfig: { temperature: 0.3 },
    };
    if (sys) {
      geminiPayload.systemInstruction = { parts: [{ text: sys }] };
    }
    if (input.tools.length > 0) {
      geminiPayload.tools = [
        {
          functionDeclarations: input.tools.map((t) => ({
            name: t.name,
            description: t.description,
            parameters: sanitizeGeminiSchema(t.parameters),
          })),
        },
      ];
    }

    const modelName = input.model.trim().replace(/^models\//, "");
    const data = await fetchJsonDirectOrProxy(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(geminiPayload),
      },
      "Google Gemini",
      apiKey,
    );

    const rawParts: any[] = Array.isArray(data?.candidates?.[0]?.content?.parts)
      ? data.candidates[0].content.parts
      : [];
    const textParts: string[] = [];
    const toolCalls: ToolCallPart[] = [];

    for (let i = 0; i < rawParts.length; i += 1) {
      const part = rawParts[i];
      if (!part || typeof part !== "object") continue;
      if (typeof part.text === "string" && !part.thought) {
        textParts.push(part.text);
      }
      if (part.functionCall && typeof part.functionCall.name === "string") {
        toolCalls.push({
          id: `gem-${i}-${crypto.randomUUID().slice(0, 6)}`,
          name: part.functionCall.name,
          argumentsJson: JSON.stringify(part.functionCall.args ?? {}),
        });
      }
    }

    return {
      text: textParts.join("\n").trim(),
      toolCalls,
      rawParts,
    };
  }

  if (provider === "anthropic") {
    const sys = input.messages
      .filter((m): m is Extract<AgentChatMessage, { role: "system" }> => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");

    const anthropicMessages: Array<{ role: "user" | "assistant"; content: any }> = [];
    for (const m of input.messages) {
      if (m.role === "system") continue;
      if (m.role === "user") {
        anthropicMessages.push({ role: "user", content: m.content });
      } else if (m.role === "assistant") {
        const blocks: any[] = [];
        if (m.content) blocks.push({ type: "text", text: m.content });
        for (const tc of m.toolCalls ?? []) {
          let parsedInput = {};
          try {
            parsedInput = JSON.parse(tc.argumentsJson);
          } catch {
            parsedInput = {};
          }
          blocks.push({ type: "tool_use", id: tc.id, name: tc.name, input: parsedInput });
        }
        anthropicMessages.push({
          role: "assistant",
          content: blocks.length > 0 ? blocks : [{ type: "text", text: "" }],
        });
      } else if (m.role === "tool") {
        const block = {
          type: "tool_result",
          tool_use_id: m.toolCallId,
          content: m.content,
        };
        const prev = anthropicMessages[anthropicMessages.length - 1];
        if (prev && prev.role === "user" && Array.isArray(prev.content)) {
          prev.content.push(block);
        } else {
          anthropicMessages.push({ role: "user", content: [block] });
        }
      }
    }

    const data = await fetchJsonDirectOrProxy(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: input.model,
          max_tokens: 4096,
          system: sys || undefined,
          messages: anthropicMessages,
          tools: input.tools.map((t) => ({
            name: t.name,
            description: t.description,
            input_schema: t.parameters,
          })),
        }),
      },
      "Anthropic",
      apiKey,
    );

    const contentArr = Array.isArray(data.content) ? data.content : [];
    const textParts: string[] = [];
    const toolCalls: ToolCallPart[] = [];
    for (const block of contentArr) {
      if (block.type === "text" && typeof block.text === "string") {
        textParts.push(block.text);
      } else if (block.type === "tool_use") {
        toolCalls.push({
          id: block.id || `tc-${crypto.randomUUID().slice(0, 8)}`,
          name: block.name,
          argumentsJson: JSON.stringify(block.input ?? {}),
        });
      }
    }
    return { text: textParts.join("\n").trim(), toolCalls };
  }

  // OpenAI-compatible protocol (Groq, OpenAI, Gemini, DeepSeek, Mistral, OpenRouter, xAI, Ollama, Custom, etc.)
  const endpoint = getChatEndpoint(provider, input.customBaseUrl);
  const openAiMessages = input.messages.map((m) => {
    if (m.role === "assistant" && m.toolCalls && m.toolCalls.length > 0) {
      return {
        role: "assistant",
        content: m.content || null,
        tool_calls: m.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: { name: tc.name, arguments: tc.argumentsJson },
          ...(tc.extraContent !== undefined ? { extra_content: tc.extraContent } : {}),
        })),
      };
    }
    if (m.role === "tool") {
      return {
        role: "tool",
        tool_call_id: m.toolCallId,
        name: m.name,
        content: m.content,
      };
    }
    return { role: m.role, content: m.content };
  });

  const payload: Record<string, unknown> = {
    model: input.model,
    messages: openAiMessages,
    temperature: 0.3,
  };
  if (input.tools.length > 0 && provider !== "perplexity") {
    payload.tools = input.tools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));
    payload.tool_choice = "auto";
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  if (provider === "openrouter" && typeof window !== "undefined") {
    headers["HTTP-Referer"] = window.location.origin;
    headers["X-Title"] = "Arcdraw";
  }

  const data = await fetchJsonDirectOrProxy(
    endpoint,
    {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      allowCustomHost: provider === "custom" || provider === "qwen" || provider === "ollama",
    },
    def.name,
    apiKey,
  );

  const choiceMsg = data?.choices?.[0]?.message ?? {};
  const text =
    typeof choiceMsg.content === "string"
      ? choiceMsg.content.trim()
      : Array.isArray(choiceMsg.content)
        ? choiceMsg.content
            .map((c: any) => (typeof c?.text === "string" ? c.text : ""))
            .join("\n")
            .trim()
        : "";

  const toolCalls: ToolCallPart[] = Array.isArray(choiceMsg.tool_calls)
    ? choiceMsg.tool_calls.map((tc: any, idx: number) => ({
        id: tc.id || `tc-${idx}-${crypto.randomUUID().slice(0, 6)}`,
        name: tc.function?.name || "",
        argumentsJson:
          typeof tc.function?.arguments === "string"
            ? tc.function.arguments
            : JSON.stringify(tc.function?.arguments ?? {}),
        ...(tc.extra_content !== undefined ? { extraContent: tc.extra_content } : {}),
      }))
    : [];

  return { text, toolCalls };
}
