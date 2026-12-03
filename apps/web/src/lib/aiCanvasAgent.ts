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
    "You are an assistant inside Arcdraw, an infinite whiteboard canvas.",
    `Canvas theme: ${theme}.`,
    "Use your canvas tools directly to create, connect, organize, update, and inspect elements.",
    "Rules:",
    "1. For diagrams, architectures, flows, or mindmaps, call `create_structured_diagram` directly (5-9 crisp nodes, short 2-4 word node labels, 1-2 word edge labels like 'HTTP', 'Events', 'Cache', 'Read/Write', with `direction: 'LR'` or `'TB'`).",
    "2. Call `get_canvas_state` first when modifying, organizing, or adding beside existing canvas shapes.",
    "3. Keep final text replies concise (1-2 sentences) summarizing what changed.",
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
    let res: { text: string; toolCalls: ToolCallPart[]; rawParts?: unknown[] };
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
      rawParts: res.rawParts,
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
