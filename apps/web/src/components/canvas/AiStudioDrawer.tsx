"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Loader2,
  RotateCcw,
  Send,
  Settings,
  SlidersHorizontal,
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
import { cn } from "@/lib/utils";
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
  "Event-driven checkout architecture with Gateway, Kafka, Redis, Postgres",
  "User authentication & JWT refresh flowchart with error paths",
  "Group sticky notes into clean labeled frames",
  "Inspect the current board and suggest layout fixes",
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
  const scrollRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [turns, liveTraces, loading, errorMsg]);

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
      setErrorMsg("Connect your API key and select a model first.");
      return;
    }

    const userTurn: DrawerChatTurn = {
      id: `u-${Date.now()}`,
      role: "user",
      content: cleanPrompt,
    };
    setTurns((prev) => [...prev, userTurn]);
    setPrompt("");
    setLiveTraces([]);
    setErrorMsg(null);
    setLoading(true);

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
            const leftReserve = 84;
            const rightReserve = window.innerWidth >= 640 ? 416 : 24;
            const availW = Math.max(240, window.innerWidth - leftReserve - rightReserve);
            const availH = Math.max(260, window.innerHeight - 136);
            const vp = zoomToFitBounds(bounds, availW, availH, 32);
            const centerX = bounds.minX + bounds.width / 2;
            const targetCenterX = leftReserve + availW / 2;
            useViewportStore.getState().setViewport({
              zoom: vp.zoom,
              scrollX: targetCenterX / vp.zoom - centerX,
              scrollY: vp.scrollY + 32 / vp.zoom,
            });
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Request failed.");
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
      className="h-[calc(100vh-148px)] w-96"
      bodyClassName="flex flex-1 min-h-0 flex-col overflow-hidden p-0"
      title="Assistant"
      subtitle={
        isConfigured && activeProvider
          ? `${activeProvider.name} · ${vaultMeta?.model}`
          : "Connect an API key"
      }
      icon={
        <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <AiProviderIcon provider={vaultMeta?.provider || "arcdraw"} className="h-3.5 w-3.5" />
        </span>
      }
      headerActions={
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowConfig((v) => !v)}
            data-testid="ai-drawer-toggle-config"
            title={showConfig ? "Back to chat" : "Configure provider & model"}
            className={cn(
              "t-interactive flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium",
              showConfig
                ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{showConfig ? "Done" : isConfigured ? "Model" : "Connect"}</span>
          </button>
          <Link
            href="/settings"
            title="Full Settings"
            className="t-interactive flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-3.5 w-3.5" />
          </Link>
        </div>
      }
    >
      {showConfig || !isConfigured ? (
        <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
          <AiProviderConfigPanel
            compact
            onSaved={({ hasKey }) => {
              refreshVault();
              if (hasKey) setShowConfig(false);
            }}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Scrollable message history */}
          <div ref={scrollRef} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-3.5">
            {turns.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Try a prompt
                </p>
                <div className="space-y-1.5">
                  {STARTER_PROMPTS.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => void runPrompt(sample)}
                      className="t-interactive w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-left text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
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
                  className={cn(
                    "text-xs leading-relaxed",
                    turn.role === "user"
                      ? "ml-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-[var(--text-primary)]"
                      : "space-y-1.5 px-0.5 text-[var(--text-primary)]",
                  )}
                >
                  {turn.traces && turn.traces.length > 0 && (
                    <div className="space-y-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                      {turn.traces.map((tr) => (
                        <div key={tr.id} className="flex items-center gap-1.5">
                          <Check className="h-3 w-3 shrink-0 text-emerald-500" />
                          <span className="truncate">{tr.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{turn.content}</p>
                </div>
              ))
            )}

            {loading && (
              <div className="space-y-1 px-0.5 text-xs text-[var(--text-muted)]">
                <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                  <span>Updating canvas...</span>
                </div>
                {liveTraces.map((tr) => (
                  <p key={tr.id} className="pl-5 font-mono text-[11px]">
                    {tr.summary}
                  </p>
                ))}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-red-500/25 bg-red-500/5 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Fixed bottom composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runPrompt(prompt);
            }}
            className="shrink-0 space-y-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
          >
            <div className="flex items-end gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5 focus-within:border-[var(--border-strong)]">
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
                placeholder="Ask AI to draw or edit on canvas..."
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
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <button
                  type="button"
                  onClick={() => {
                    useCanvasStore.getState().undo();
                    onSceneCommitted?.(useCanvasStore.getState().elements);
                    onStatus?.("Undid last edit");
                  }}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTurns([]);
                    setErrorMsg(null);
                  }}
                  className="hover:text-[var(--text-primary)]"
                >
                  Clear
                </button>
              </div>
            )}
          </form>
        </div>
      )}
    </StudioSidePanel>
  );
}
