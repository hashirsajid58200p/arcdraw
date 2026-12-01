"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, KeyRound, Layers } from "lucide-react";
import type { AiProviderId, CanvasElement } from "@unamed/shared";
import { AiProviderIcon } from "@/components/brand";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SelectTriggerButton } from "@/components/ui/select-trigger";
import { StudioSidePanel } from "@/components/ui/sheet";
import { apiClient } from "@/lib/apiClient";
import {
  bumpElementVersion,
  createElement,
  getCommonBounds,
  markdownToMindmapElements,
  mermaidToCanvasElements,
  zoomToFitBounds,
} from "@/engine";
import { useCanvasStore } from "@/stores/canvasStore";
import { useViewportStore } from "@/stores/viewportStore";

type AiMode = "architecture" | "flowchart" | "mindmap" | "explain" | "wireframe-code" | "cluster";

const PROVIDERS: Array<{ id: Exclude<AiProviderId, "arcdraw">; label: string }> = [
  { id: "auto", label: "Arcdraw Cloud (Auto)" },
  { id: "openai", label: "OpenAI GPT-4o mini" },
  { id: "anthropic", label: "Anthropic Claude Haiku" },
  { id: "gemini", label: "Google Gemini Flash" },
];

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
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<AiMode>("architecture");
  const [provider, setProvider] = useState<Exclude<AiProviderId, "arcdraw">>("auto");
  const [showCustomKey, setShowCustomKey] = useState(false);
  const [customKey, setCustomKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [outputText, setOutputText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  if (!open) return null;

  const tagWithActivePage = (els: CanvasElement[], pageId: string): CanvasElement[] =>
    pageId === "page-1" ? els : els.map((e) => ({ ...e, pageId }));

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const st = useCanvasStore.getState();
    const activeEls = st.elements.filter(
      (el) => !el.isDeleted && (el.pageId ?? "page-1") === st.activePageId,
    );

    if (!prompt.trim() && mode !== "explain" && mode !== "wireframe-code" && mode !== "cluster") {
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setOutputText(null);
    onStatus?.("Arcdraw AI generating...");

    try {
      const scopedEls =
        st.selectedIds.length > 0
          ? activeEls.filter((el) => st.selectedIds.includes(el.id))
          : activeEls;

      if (mode === "cluster") {
        const stickies = scopedEls.filter((el) => el.type === "sticky");
        if (stickies.length === 0) {
          setErrorMsg("Add or select at least one sticky note on this page to cluster.");
          setLoading(false);
          return;
        }
        const notesJson = JSON.stringify(
          stickies.map((s) => ({ id: s.id, text: s.type === "sticky" ? s.text : "" })),
        );
        const res = await apiClient.generateAiDiagram({
          prompt: prompt.trim() || "Cluster these brainstorming notes by topic",
          mode: "cluster",
          contextJson: notesJson,
          provider,
          apiKeyOverride: customKey.trim() || undefined,
        });

        const clusters = res.clusters ?? [];
        if (clusters.length > 0) {
          let nextElements = [...st.elements];
          const stickyMap = new Map(stickies.map((s) => [s.id, s]));
          const frameEls: CanvasElement[] = [];

          clusters.forEach((cluster, cIdx) => {
            const cols = 2;
            const colW = 200;
            const rowH = 180;
            const frameX = 120 + cIdx * 480;
            const frameY = 140;
            const frameW = 440;
            const frameH = Math.max(240, Math.ceil(cluster.noteIds.length / cols) * rowH + 64);

            const frame = createElement("frame", {
              x: frameX,
              y: frameY,
              width: frameW,
              height: frameH,
              text: cluster.title,
              pageId: st.activePageId,
              appState: st.appState,
            });
            frameEls.push(frame);

            cluster.noteIds.forEach((nId, idx) => {
              const s = stickyMap.get(nId);
              if (!s) return;
              const rx = frameX + 20 + (idx % cols) * colW;
              const ry = frameY + 40 + Math.floor(idx / cols) * rowH;
              nextElements = nextElements.map((item) =>
                item.id === s.id
                  ? bumpElementVersion({ ...item, x: rx, y: ry, frameId: frame.id })
                  : item,
              );
            });
          });

          const finalEls = [...nextElements, ...frameEls];
          st.setElements(finalEls, true);
          onSceneCommitted?.(finalEls);
          onStatus?.(`Clustered into ${clusters.length} frames`);
          setOutputText(
            clusters.map((c) => `• ${c.title} (${c.noteIds.length} stickies)`).join("\n"),
          );
        }
        setLoading(false);
        return;
      }

      let contextJson: string | undefined;
      let effectivePrompt = prompt.trim();

      if (mode === "explain" || mode === "wireframe-code") {
        const serialized = scopedEls.slice(0, 50).map((el) => ({
          id: el.id,
          type: el.type,
          x: Math.round(el.x),
          y: Math.round(el.y),
          width: Math.round(el.width),
          height: Math.round(el.height),
          text: "text" in el ? el.text : "label" in el ? el.label : undefined,
        }));
        contextJson = JSON.stringify(serialized);
        effectivePrompt =
          effectivePrompt ||
          (mode === "wireframe-code"
            ? "Generate clean production React + Tailwind TSX from these wireframe shapes"
            : "Summarize this diagram and highlight architectural improvements");
      }

      const res = await apiClient.generateAiDiagram({
        prompt: effectivePrompt,
        mode,
        contextJson,
        provider,
        apiKeyOverride: customKey.trim() || undefined,
      });

      if (mode === "explain") {
        setOutputText(res.explanation || res.mermaid || "No output.");
        onStatus?.("AI analysis complete");
      } else if (mode === "wireframe-code") {
        setOutputText(res.code || "// No code returned.");
        onStatus?.("Generated React + Tailwind TSX");
      } else if (mode === "mindmap") {
        const md = res.markdown || res.mermaid || "";
        const nodes = tagWithActivePage(markdownToMindmapElements(md, 140, 220), st.activePageId);
        if (nodes.length > 0) {
          const finalEls = [...st.elements, ...nodes];
          st.setElements(finalEls, true);
          onSceneCommitted?.(finalEls);
          const b = getCommonBounds(nodes);
          if (b) {
            useViewportStore
              .getState()
              .setViewport(zoomToFitBounds(b, window.innerWidth, window.innerHeight, 96));
          }
          onStatus?.(`Inserted ${nodes.length} mindmap nodes`);
        }
      } else {
        const mermaidStr = res.mermaid || "";
        const els = tagWithActivePage(
          mermaidToCanvasElements(mermaidStr, 140, 140),
          st.activePageId,
        );
        if (els.length > 0) {
          const finalEls = [...st.elements, ...els];
          st.setElements(finalEls, true);
          onSceneCommitted?.(finalEls);
          const b = getCommonBounds(els);
          if (b) {
            useViewportStore
              .getState()
              .setViewport(zoomToFitBounds(b, window.innerWidth, window.innerHeight, 96));
          }
          onStatus?.(`Generated ${els.length} diagram elements`);
        }
        setOutputText(mermaidStr);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI generation failed";
      setErrorMsg(
        msg.includes("503") || msg.includes("AI_NOT_CONFIGURED")
          ? "No server AI key configured for that provider. Expand 'Custom Key' above or choose Arcdraw Cloud."
          : msg,
      );
      onStatus?.("AI unavailable");
    } finally {
      setLoading(false);
    }
  };

  const handleInsertCodeCard = () => {
    if (!outputText) return;
    const st = useCanvasStore.getState();
    const block = createElement("code-block", {
      x: 160,
      y: 160,
      width: 440,
      height: 280,
      text: outputText,
      pageId: st.activePageId,
      appState: st.appState,
    });
    const next = [...st.elements, block];
    st.setElements(next, true);
    st.setSelectedIds([block.id]);
    onSceneCommitted?.(next);
    onStatus?.("Inserted Code Block on canvas");
  };

  const activeProviderMeta = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0]!;

  return (
    <StudioSidePanel
      open={open}
      onClose={onClose}
      side="right"
      testId="ai-studio-drawer"
      className="w-88"
      title="Arcdraw AI"
      subtitle="Multi-provider diagram & code engine"
      icon={
        <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)]">
          <AiProviderIcon provider={provider === "auto" ? "arcdraw" : provider} className="h-4 w-4" />
        </span>
      }
    >
      {/* Model / Provider Switcher + optional BYOK toggle */}
      <div className="mb-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <SelectTriggerButton
                controlSize="sm"
                data-testid="ai-provider-select"
                className="flex-1 text-xs"
              >
                <span className="inline-flex items-center gap-1.5">
                  <AiProviderIcon
                    provider={provider === "auto" ? "arcdraw" : provider}
                    className="h-3.5 w-3.5"
                  />
                  <span>{activeProviderMeta.label}</span>
                </span>
              </SelectTriggerButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {PROVIDERS.map((p) => (
                <DropdownMenuItem
                  key={p.id}
                  onClick={() => setProvider(p.id)}
                  className="justify-between"
                >
                  <span className="flex items-center gap-2">
                    <AiProviderIcon
                      provider={p.id === "auto" ? "arcdraw" : p.id}
                      className="h-3.5 w-3.5"
                    />
                    <span>{p.label}</span>
                  </span>
                  {provider === p.id && <Check className="h-3.5 w-3.5 text-[var(--text-accent)]" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={() => setShowCustomKey((v) => !v)}
            title="Use custom provider API key"
            aria-label="Toggle custom API key"
            className={`t-interactive flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
              showCustomKey || customKey
                ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
          </button>
        </div>

        {showCustomKey && (
          <Input
            type="password"
            controlSize="sm"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            placeholder="Optional provider API key (kept in browser)..."
          />
        )}
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-1 text-[11px]">
        {(
          [
            ["architecture", "Arch"],
            ["flowchart", "Flow"],
            ["mindmap", "Mindmap"],
            ["explain", "Explain"],
            ["wireframe-code", "To Code"],
            ["cluster", "Cluster"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-md px-2 py-1 font-medium ${
              mode === m
                ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleGenerate} className="mt-3 space-y-2.5">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder={
            mode === "cluster"
              ? "Optional grouping focus (clusters sticky notes on this page)..."
              : mode === "wireframe-code"
                ? "Optional styling hints for selected wireframe shapes..."
                : mode === "explain"
                  ? "Optional question about selected elements..."
                  : "e.g. Microservices e-commerce architecture with Kafka, Redis, and Postgres"
          }
          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        />
        <Button type="submit" className="w-full" size="sm" disabled={loading}>
          {loading
            ? "Generating..."
            : mode === "explain"
              ? "Analyze Canvas"
              : mode === "wireframe-code"
                ? "Convert Wireframe → TSX"
                : mode === "cluster"
                  ? "Auto-Cluster Sticky Notes"
                  : "Generate Diagram"}
        </Button>
      </form>

      {!outputText && !loading && !errorMsg && (
        <div className="mt-4 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Starter Prompts
          </p>
          <div className="space-y-1.5">
            {[
              "Event-driven checkout service with Kafka, Redis & Postgres",
              "Zero-trust OAuth 2.0 + PKCE login flow with edge JWT",
              "AI RAG pipeline with vector search, reranker & guardrails",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setPrompt(sample)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-300">
          {errorMsg}
        </div>
      )}

      {outputText && (
        <div className="mt-3 space-y-2">
          <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] p-2.5 font-mono text-[11px] text-[var(--text-secondary)] whitespace-pre-wrap">
            {outputText}
          </pre>
          {mode === "wireframe-code" && (
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => {
                  void navigator.clipboard.writeText(outputText);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1800);
                }}
              >
                {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCode ? "Copied" : "Copy TSX"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="flex-1"
                onClick={handleInsertCodeCard}
              >
                <Code2 className="h-3.5 w-3.5" />
                Place on Canvas
              </Button>
            </div>
          )}
        </div>
      )}
    </StudioSidePanel>
  );
}
