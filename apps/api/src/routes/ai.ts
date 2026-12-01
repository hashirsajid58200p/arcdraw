import { Hono } from "hono";
import { AiDiagramRequestSchema, type AiProviderId } from "@unamed/shared";
import { requireAuthMiddleware } from "../middleware/authContext";
import { kvRateLimiter } from "../middleware/rateLimiter";
import type { AppEnv } from "../types";

export const aiRoute = new Hono<AppEnv>();

aiRoute.use("*", requireAuthMiddleware);
aiRoute.use("*", kvRateLimiter({ keyPrefix: "ai", maxRequests: 15, windowSeconds: 60 }));

interface ClusterNoteInput {
  id: string;
  text: string;
}

function deterministicClusterStickies(notes: ClusterNoteInput[]): Array<{ title: string; noteIds: string[] }> {
  const buckets: Record<string, string[]> = {
    "UX & Design": [],
    "Engineering & API": [],
    "Growth & Launch": [],
    "Ideas & Misc": [],
  };

  for (const note of notes) {
    const t = note.text.toLowerCase();
    if (/ui|ux|design|color|layout|button|mobile|font|flow|figma/.test(t)) {
      buckets["UX & Design"]!.push(note.id);
    } else if (/api|db|sql|auth|sync|perf|bug|test|worker|backend|cache/.test(t)) {
      buckets["Engineering & API"]!.push(note.id);
    } else if (/user|launch|market|price|share|team|invite|growth|metric/.test(t)) {
      buckets["Growth & Launch"]!.push(note.id);
    } else {
      buckets["Ideas & Misc"]!.push(note.id);
    }
  }

  return Object.entries(buckets)
    .filter(([, ids]) => ids.length > 0)
    .map(([title, noteIds]) => ({ title, noteIds }));
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```$/.exec(trimmed);
  return match ? match[1]!.trim() : trimmed;
}

type ResolvedProvider = "openai" | "anthropic" | "gemini";

function resolveProviderAndKey(
  requested: AiProviderId | undefined,
  overrideKey: string | undefined,
  env: { GEMINI_API_KEY?: string; OPENAI_API_KEY?: string; ANTHROPIC_API_KEY?: string },
): { provider: ResolvedProvider; apiKey: string } | null {
  const cleanOverride = overrideKey?.trim();
  if (requested === "openai") {
    const key = cleanOverride || env.OPENAI_API_KEY;
    return key ? { provider: "openai", apiKey: key } : null;
  }
  if (requested === "anthropic") {
    const key = cleanOverride || env.ANTHROPIC_API_KEY;
    return key ? { provider: "anthropic", apiKey: key } : null;
  }
  if (requested === "gemini") {
    const key = cleanOverride || env.GEMINI_API_KEY;
    return key ? { provider: "gemini", apiKey: key } : null;
  }
  // "auto" or "arcdraw": pick configured server provider cleanly
  if (env.GEMINI_API_KEY) return { provider: "gemini", apiKey: env.GEMINI_API_KEY };
  if (env.OPENAI_API_KEY) return { provider: "openai", apiKey: env.OPENAI_API_KEY };
  if (env.ANTHROPIC_API_KEY) return { provider: "anthropic", apiKey: env.ANTHROPIC_API_KEY };
  return null;
}

async function generateWithProvider(
  provider: ResolvedProvider,
  apiKey: string,
  systemPrompt: string,
): Promise<{ ok: true; text: string } | { ok: false; status: number }> {
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: systemPrompt }],
      }),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return { ok: true, text: stripCodeFences(data.choices?.[0]?.message?.content ?? "") };
  }

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-haiku-latest",
        max_tokens: 1800,
        messages: [{ role: "user", content: systemPrompt }],
      }),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const data = (await res.json()) as {
      content?: Array<{ text?: string }>;
    };
    return { ok: true, text: stripCodeFences(data.content?.[0]?.text ?? "") };
  }

  // Gemini Flash REST adapter
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt }] }],
      }),
    },
  );
  if (!res.ok) return { ok: false, status: res.status };
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return {
    ok: true,
    text: stripCodeFences(data.candidates?.[0]?.content?.parts?.[0]?.text ?? ""),
  };
}

aiRoute.get("/providers", (c) => {
  return c.json({
    providers: {
      auto: Boolean(c.env.GEMINI_API_KEY || c.env.OPENAI_API_KEY || c.env.ANTHROPIC_API_KEY),
      openai: Boolean(c.env.OPENAI_API_KEY),
      anthropic: Boolean(c.env.ANTHROPIC_API_KEY),
      gemini: Boolean(c.env.GEMINI_API_KEY),
    },
  });
});

/**
 * Multi-provider Arcdraw AI Diagram & Synthesis endpoint
 * (supports OpenAI, Anthropic, and Google Gemini via clean provider adapter).
 */
aiRoute.post("/diagram", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = AiDiagramRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_INPUT", issues: parsed.error.issues }, 400);
  }

  const { prompt, mode, contextJson, provider, apiKeyOverride } = parsed.data;
  const resolved = resolveProviderAndKey(provider, apiKeyOverride, c.env);

  if (mode === "cluster") {
    let notes: ClusterNoteInput[] = [];
    try {
      notes = contextJson ? (JSON.parse(contextJson) as ClusterNoteInput[]) : [];
    } catch {
      notes = [];
    }

    if (!resolved || notes.length === 0) {
      return c.json({
        mode,
        clusters: deterministicClusterStickies(notes),
        fallback: !resolved,
      });
    }

    const clusterPrompt = `Group these sticky notes into 2-5 concise theme clusters. Return ONLY valid JSON array: [{"title":"Theme Name","noteIds":["id1","id2"]}]. Notes:\n${JSON.stringify(notes)}\nExtra guidance: ${prompt}`;
    const res = await generateWithProvider(resolved.provider, resolved.apiKey, clusterPrompt);
    if (res.ok) {
      try {
        const clusters = JSON.parse(res.text) as Array<{ title: string; noteIds: string[] }>;
        if (Array.isArray(clusters) && clusters.length > 0) {
          return c.json({ mode, clusters });
        }
      } catch {
        // Fall through to deterministic clustering
      }
    }

    return c.json({ mode, clusters: deterministicClusterStickies(notes), fallback: true });
  }

  if (!resolved) {
    return c.json(
      {
        error: "AI_NOT_CONFIGURED",
        message: "No AI API key configured. Enter a custom provider key or set server secrets.",
      },
      503,
    );
  }

  let systemPrompt = "";
  if (mode === "mindmap") {
    systemPrompt = `Generate a clean indented Markdown mindmap outline (using # for root and - with 2-space indentation for branches) for: "${prompt}". Return ONLY raw Markdown without code fences.`;
  } else if (mode === "explain") {
    systemPrompt = `Analyze this whiteboard diagram specification and provide: (1) crisp architectural summary, (2) potential bottlenecks/edge cases, and (3) clean starter TypeScript/SQL or Mermaid documentation:\n\n${prompt}\n${contextJson ?? ""}`;
  } else if (mode === "wireframe-code") {
    systemPrompt = `Convert this wireframe specification into a clean, self-contained, modern React + Tailwind CSS functional TSX component named WireframePreview. Use clean semantic HTML and Tailwind classes. Return ONLY valid TSX code without markdown fences.\n\nInstructions: ${prompt}\nWireframe elements JSON:\n${contextJson ?? "[]"}`;
  } else {
    systemPrompt = `Generate a clean Mermaid flowchart (${mode}) using standard node syntax A[Label], B{Decision}, C(Service) and --> arrows for: "${prompt}". Return ONLY valid Mermaid syntax without markdown fences.`;
  }

  const result = await generateWithProvider(resolved.provider, resolved.apiKey, systemPrompt);
  if (!result.ok) {
    return c.json({ error: "AI_UPSTREAM_ERROR", status: result.status }, 502);
  }

  return c.json({
    mode,
    provider: resolved.provider,
    mermaid: mode === "flowchart" || mode === "architecture" || mode === "wireframe" ? result.text : "",
    markdown: mode === "mindmap" ? result.text : "",
    explanation: mode === "explain" ? result.text : "",
    code: mode === "wireframe-code" ? result.text : "",
  });
});
