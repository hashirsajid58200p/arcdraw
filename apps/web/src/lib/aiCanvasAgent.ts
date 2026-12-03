import { sanitizeSecret } from "./aiKeyVault";
import {
  sendProviderToolChat,
  type AgentChatMessage,
  type ToolCallPart,
} from "./aiProviders";
import {
  CANVAS_AGENT_TOOLS,
  executeCanvasTool,
  type CanvasToolContext,
} from "./aiCanvasTools";

export interface AgentToolTrace {
  id: string;
  name: string;
  summary: string;
  ok: boolean;
}

export interface AgentTurnResult {
  reply: string;
  toolTraces: AgentToolTrace[];
}

function buildSystemPrompt(theme: "light" | "dark"): string {
  return [
    "You are Arcdraw AI, an autonomous canvas engineering assistant inside an infinite whiteboard.",
    `Active canvas theme: ${theme}.`,
    "You have real tools that inspect, draw, connect, organize, update, and delete shapes directly on the user's canvas.",
    "Guidelines:",
    "1. When the user asks to create a diagram, flowchart, architecture, mindmap, or wireframe, prefer `create_structured_diagram` (for fast zero-overlap auto-layout) or `create_elements` + `connect_elements` + `fit_viewport`.",
    "2. Call `get_canvas_state` first when asked to explain, modify, organize, or add alongside existing shapes.",
    "3. Keep labels short, crisp, and readable inside shapes (2-5 words).",
    "4. After executing your tools, write a concise 1-3 sentence summary of what you built or answered.",
  ].join("\n");
}

function parseJsonFallbackTools(rawText: string): ToolCallPart[] {
  const match = rawText.match(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/i);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[1]!);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .filter((item) => item && typeof item.name === "string")
      .map((item, idx) => ({
        id: `fallback-${idx}-${crypto.randomUUID().slice(0, 6)}`,
        name: item.name,
        argumentsJson: JSON.stringify(item.arguments ?? item.args ?? {}),
      }));
  } catch {
    return [];
  }
}

export async function runCanvasAiAgent(input: {
  provider: string;
  model: string;
  apiKey: string;
  customBaseUrl?: string;
  userPrompt: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  theme: "light" | "dark";
  toolContext: CanvasToolContext;
  onTrace?: (trace: AgentToolTrace) => void;
}): Promise<AgentTurnResult> {
  const messages: AgentChatMessage[] = [
    { role: "system", content: buildSystemPrompt(input.theme) },
    ...input.history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: input.userPrompt },
  ];

  const traces: AgentToolTrace[] = [];
  let finalReply = "";

  for (let step = 0; step < 6; step += 1) {
    let res: { text: string; toolCalls: ToolCallPart[] };
    try {
      res = await sendProviderToolChat({
        provider: input.provider,
        model: input.model,
        apiKey: input.apiKey,
        customBaseUrl: input.customBaseUrl,
        messages,
        tools: CANVAS_AGENT_TOOLS,
      });
    } catch (err) {
      const msg = sanitizeSecret(
        err instanceof Error ? err.message : "AI request failed",
        input.apiKey,
      );
      throw new Error(msg);
    }

    const calls =
      res.toolCalls.length > 0 ? res.toolCalls : parseJsonFallbackTools(res.text);

    if (calls.length === 0) {
      finalReply = res.text || "Done updating the canvas.";
      break;
    }

    messages.push({
      role: "assistant",
      content: res.text,
      toolCalls: calls,
    });

    for (const tc of calls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.argumentsJson || "{}");
      } catch {
        args = {};
      }

      const outcome = executeCanvasTool(tc.name, args, input.toolContext);
      const trace: AgentToolTrace = {
        id: tc.id,
        name: tc.name,
        summary: outcome.summary,
        ok: outcome.ok,
      };
      traces.push(trace);
      input.onTrace?.(trace);

      messages.push({
        role: "tool",
        toolCallId: tc.id,
        name: tc.name,
        content: JSON.stringify(outcome.data),
      });
    }
  }

  if (!finalReply) {
    finalReply =
      traces.length > 0
        ? traces.map((t) => `• ${t.summary}`).join("\n")
        : "Canvas tools finished.";
  }

  return { reply: finalReply, toolTraces: traces };
}
