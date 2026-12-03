"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  RotateCcw,
  Send,
  Settings,
  Wrench,
} from "lucide-react";
import type { CanvasElement } from "@unamed/shared";
import { AiProviderConfigPanel } from "@/components/ai/AiProviderConfigPanel";
import { AiProviderIcon } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { StudioSidePanel } from "@/components/ui/sheet";
import { zoomToFitBounds } from "@/engine";
import { runCanvasAiAgent, type AgentToolTrace } from "@/lib/aiCanvasAgent";
import {
  AI_CONFIG_UPDATED_EVENT,
  loadAiVaultConfig,
  type StoredAiConfig,
} from "@/lib/aiKeyVault";
import { AI_PROVIDERS } from "@/lib/aiProviders";
import { useCanvasStore } from "@/stores/canvasStore";
import { useUiStore } from "@/stores/uiStore";
import { useViewportStore } from "@/stores/viewportStore";

interface DrawerChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  traces?: AgentToolTrace[];
}

const STARTER_PROMPTS = [
  "Build an event-driven checkout architecture with Gateway, Kafka, Redis, and Postgres",
  "Create a user auth & JWT session flowchart with error branches",
  "Organize my sticky notes into clean labeled frames",
  "Inspect the current board and suggest improvements",
] as const;

export function AiStudioDrawer({
  open,
  onClose,
  onStatus,
  onSceneCommitted,
}: {
  open: boolean;
  onClose: () => void;
  onStatus?: (msg: string) => void;
  onSceneCommitted?: (elements: CanvasElement[]) => void;
}) {
  const theme = useUiStore((s) => s.theme);
  const [vaultMeta, setVaultMeta] = useState<StoredAiConfig | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [showConfig, setShowConfig] = useState(false);

  const [prompt, setPrompt] = useState("");
  const [turns, setTurns] = useState<DrawerChatTurn[]>([]);
  const [liveTraces, setLiveTraces] = useState<AgentToolTrace[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshVault = () => {
    void loadAiVaultConfig().then(({ meta, apiKey: key }) => {
      setVaultMeta(meta);
      setApiKey(key);
    });
  };

  useEffect(() => {
    if (open) refreshVault();
    window.addEventListener(AI_CONFIG_UPDATED_EVENT, refreshVault);
    return () => window.removeEventListener(AI_CONFIG_UPDATED_EVENT, refreshVault);
  }, [open]);

  if (!open) return null;

  const activeProvider = AI_PROVIDERS.find((p) => p.id === vaultMeta?.provider) ?? null;
  const isConfigured = Boolean(
    vaultMeta &&
      vaultMeta.model &&
      (!activeProvider?.requiresKey || apiKey.trim().length > 0),
  );

  const runPrompt = async (textToRun: string) => {
    const cleanPrompt = textToRun.trim();
    if (!cleanPrompt || loading) return;

    if (!isConfigured || !vaultMeta) {
      setShowConfig(true);
      setErrorMsg("Connect your own LLM API key and pick a model first.");
      return;
    }

    const userTurn: DrawerChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      content: cleanPrompt,
    };
    const nextHistory = [...turns, userTurn];
    setTurns(nextHistory);
    setPrompt("");
    setLiveTraces([]);
    setErrorMsg(null);
    setLoading(true);
    onStatus?.("AI agent working on canvas...");

    const touchedIds: string[] = [];
    try {
      const result = await runCanvasAiAgent({
        provider: vaultMeta.provider,
        model: vaultMeta.model,
        apiKey,
        customBaseUrl: vaultMeta.customBaseUrl,
        userPrompt: cleanPrompt,
        history: turns.map((t) => ({ role: t.role, content: t.content })),
        theme,
        toolContext: {
          getElements: () => useCanvasStore.getState().elements,
          setElements: (next, commitHistory) => {
            useCanvasStore.getState().setElements(next, commitHistory);
            onSceneCommitted?.(next);
          },
          getSelectedIds: () => useCanvasStore.getState().selectedIds,
          getActivePageId: () => useCanvasStore.getState().activePageId,
          getAppState: () => useCanvasStore.getState().appState as unknown as Record<string, unknown>,
          onFitBounds: (bounds) => {
            useViewportStore
              .getState()
              .setViewport(zoomToFitBounds(bounds, window.innerWidth, window.innerHeight, 96));
          },
          refMap: new Map(),
          touchedIds,
        },
        onTrace: (trace) => {
          setLiveTraces((prev) => [...prev, trace]);
        },
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: result.reply,
          traces: result.toolTraces,
        },
      ]);
      onStatus?.(
        result.toolTraces.length > 0
          ? `AI ran ${result.toolTraces.length} canvas action${result.toolTraces.length === 1 ? "" : "s"}`
          : "AI reply ready",
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "AI request failed.");
      onStatus?.("AI request failed");
    } finally {
      setLoading(false);
      setLiveTraces([]);
    }
  };

  return (
    <StudioSidePanel
      open={open}
      onClose={onClose}
      side="right"
      testId="ai-studio-drawer"
      className="w-96"
      title="Arcdraw AI Agent"
      subtitle={
        isConfigured && activeProvider
          ? `${activeProvider.name} · ${vaultMeta?.model}`
          : "Bring your own LLM key"
      }
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <AiProviderIcon provider={vaultMeta?.provider || "arcdraw"} className="h-4 w-4" />
        </span>
      }
    >
      {/* Top Status & Quick Vault Toggle */}
      <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs">
        {isConfigured && activeProvider ? (
          <div className="flex min-w-0 items-center gap-2">
            <AiProviderIcon
              provider={activeProvider.id}
              className="h-3.5 w-3.5 shrink-0 text-[var(--text-accent)]"
            />
            <span className="truncate font-mono text-[11px] text-[var(--text-primary)]">
              {vaultMeta?.model}
            </span>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <KeyRound className="h-3.5 w-3.5" />
            No personal LLM key connected
          </span>
        )}

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            data-testid="ai-drawer-toggle-config"
            className={`t-interactive inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium ${
              showConfig
                ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Settings className="h-3 w-3" />
            {showConfig ? "Hide" : isConfigured ? "Change" : "Connect"}
          </button>
          <Link
            href="/settings"
            title="Full Settings"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <KeyRound className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Inline BYOK Setup Panel */}
      {(showConfig || !isConfigured) && (
        <div className="mb-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          <AiProviderConfigPanel
            compact
            onSaved={({ hasKey }) => {
              refreshVault();
              if (hasKey) setShowConfig(false);
            }}
          />
        </div>
      )}

      {/* Agent Conversation + Tool Call Traces */}
      {isConfigured && (
        <div className="flex h-[calc(100vh-260px)] min-h-[280px] flex-col">
          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto pr-1">
            {turns.length === 0 ? (
              <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Ask AI to build on canvas
                </p>
                <div className="space-y-1.5">
                  {STARTER_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void runPrompt(sample)}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-2xl border p-3 text-xs ${
                    turn.role === "user"
                      ? "ml-6 border-[var(--accent)]/35 bg-[var(--bg-active-tool)] text-[var(--text-primary)]"
                      : "mr-2 border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-primary)]"
                  }`}
                >
                  {turn.traces && turn.traces.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1">
                      {turn.traces.map((tr) => (
                        <span
                          key={tr.id}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
                        >
                          {tr.ok ? (
                            <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
                          ) : (
                            <Wrench className="h-2.5 w-2.5 text-amber-500" />
                          )}
                          {tr.summary}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
                </div>
              ))
            )}

            {loading && (
              <div className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3 text-xs">
                <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                  <span>Drawing with canvas tools...</span>
                </div>
                {liveTraces.map((tr) => (
                  <p key={tr.id} className="text-[11px] text-[var(--text-secondary)]">
                    • {tr.summary}
                  </p>
                ))}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-[11px] text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runPrompt(prompt);
            }}
            className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3"
          >
            <div className="flex items-end gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5 focus-within:border-[var(--accent)]">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void runPrompt(prompt);
                  }
                }}
                rows={2}
                placeholder="Tell AI what to draw, connect, or reorganize..."
                data-testid="ai-agent-prompt-input"
                className="flex-1 resize-none bg-transparent px-2 py-1 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <Button
                type="submit"
                size="sm"
                data-testid="ai-agent-send-btn"
                disabled={loading || !prompt.trim()}
                className="h-8 w-8 shrink-0 bg-[var(--accent)] p-0 text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </div>

            {turns.length > 0 && (
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    useCanvasStore.getState().undo();
                    onSceneCommitted?.(useCanvasStore.getState().elements);
                    onStatus?.("Undid last canvas edit");
                  }}
                  className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo canvas step
                </button>
                <button
                  type="button"
                  onClick={() => setTurns([])}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Clear chat
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </StudioSidePanel>
  );
}
