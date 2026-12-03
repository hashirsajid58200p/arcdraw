"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AiProviderIcon } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clearAiVaultConfig,
  loadAiVaultConfig,
  saveAiVaultConfig,
} from "@/lib/aiKeyVault";
import {
  AI_PROVIDERS,
  fetchModelsForProvider,
  type AiModelItem,
} from "@/lib/aiProviders";

export function AiProviderConfigPanel({
  compact = false,
  onSaved,
}: {
  compact?: boolean;
  onSaved?: (config: { provider: string; model: string; hasKey: boolean }) => void;
}) {
  const [selectedProvider, setSelectedProvider] = useState<string>("gemini");
  const [apiKeyInput, setApiKeyInput] = useState<string>("");
  const [savedMaskedKey, setSavedMaskedKey] = useState<string>("");
  const [customBaseUrl, setCustomBaseUrl] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [manualModel, setManualModel] = useState<string>("");
  const [modelSearch, setModelSearch] = useState<string>("");
  const [models, setModels] = useState<AiModelItem[]>([]);
  const [loadingModels, setLoadingModels] = useState<boolean>(false);
  const [modelsWarning, setModelsWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showKey, setShowKey] = useState<boolean>(false);
  const [sessionOnly, setSessionOnly] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const currentProvider = useMemo(
    () => AI_PROVIDERS.find((p) => p.id === selectedProvider) ?? AI_PROVIDERS[2]!,
    [selectedProvider],
  );

  useEffect(() => {
    let active = true;
    void loadAiVaultConfig().then(({ meta, apiKey }) => {
      if (!active || !meta) return;
      setSelectedProvider(meta.provider || "gemini");
      setSelectedModel(meta.model || "");
      setManualModel(meta.model || "");
      setCustomBaseUrl(meta.customBaseUrl || "");
      setSavedMaskedKey(meta.maskedKey || "");
      setApiKeyInput(apiKey || "");
      setSessionOnly(Boolean(meta.sessionOnly));
      if (apiKey || meta.provider === "ollama") {
        void handleFetchModels(meta.provider, apiKey, meta.customBaseUrl, false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleFetchModels = async (
    prov = selectedProvider,
    key = apiKeyInput,
    base = customBaseUrl,
    forceRefresh = true,
  ) => {
    setLoadingModels(true);
    setErrorMsg(null);
    setModelsWarning(null);
    try {
      const res = await fetchModelsForProvider(prov, key, base, forceRefresh);
      setModels(res.models);
      if (res.warning) setModelsWarning(res.warning);
      if (res.models.length > 0 && (!selectedModel || !res.models.some((m) => m.id === selectedModel))) {
        const first = res.models[0]!.id;
        setSelectedModel(first);
        setManualModel(first);
      }
    } catch (err) {
      setModels([]);
      setErrorMsg(err instanceof Error ? err.message : "Failed to fetch models");
    } finally {
      setLoadingModels(false);
    }
  };

  const handleSelectProvider = (id: string) => {
    setSelectedProvider(id);
    setModels([]);
    setSelectedModel("");
    setManualModel("");
    setErrorMsg(null);
    setModelsWarning(null);
    setStatusMsg(null);
    const def = AI_PROVIDERS.find((p) => p.id === id);
    if (def?.defaultBaseUrl && !customBaseUrl) {
      setCustomBaseUrl(def.defaultBaseUrl);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const effectiveModel = (manualModel.trim() || selectedModel.trim()).trim();
    if (currentProvider.requiresKey && !apiKeyInput.trim()) {
      setErrorMsg(`Enter your ${currentProvider.name} API key first.`);
      return;
    }
    if (!effectiveModel) {
      setErrorMsg("Fetch and pick a model (or enter a model ID) before saving.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const stored = await saveAiVaultConfig({
        provider: selectedProvider,
        model: effectiveModel,
        apiKey: apiKeyInput.trim(),
        customBaseUrl: currentProvider.supportsCustomUrl ? customBaseUrl.trim() : "",
        sessionOnly,
      });
      setSavedMaskedKey(stored.maskedKey);
      setSelectedModel(stored.model);
      setStatusMsg(
        sessionOnly
          ? "Saved for this tab session only."
          : "Encrypted & saved locally in this browser.",
      );
      onSaved?.({
        provider: stored.provider,
        model: stored.model,
        hasKey: stored.hasKey,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to save AI settings");
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    await clearAiVaultConfig();
    setApiKeyInput("");
    setSavedMaskedKey("");
    setSelectedModel("");
    setManualModel("");
    setModels([]);
    setStatusMsg("Disconnected & wiped local API key.");
    onSaved?.({ provider: selectedProvider, model: "", hasKey: false });
  };

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q),
    );
  }, [models, modelSearch]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Encrypted with AES-GCM inside your browser. Never stored on Arcdraw servers.
        </span>
        {savedMaskedKey && (
          <span className="font-mono text-[10px] opacity-85">{savedMaskedKey}</span>
        )}
      </div>

      {/* Provider Grid */}
      <div>
        <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
          Select AI provider
        </label>
        <div
          className={`grid gap-1.5 ${
            compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"
          }`}
        >
          {AI_PROVIDERS.map((p) => {
            const active = selectedProvider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                data-testid={`ai-provider-card-${p.id}`}
                onClick={() => handleSelectProvider(p.id)}
                className={`t-interactive flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium ${
                  active
                    ? "border-[var(--accent)] bg-[var(--bg-active-tool)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center ${
                    active ? "text-[var(--text-accent)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  <AiProviderIcon provider={p.id} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{p.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Custom URL */}
      {currentProvider.supportsCustomUrl && (
        <div>
          <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
            {selectedProvider === "ollama" ? "Ollama Base URL" : "Custom OpenAI-Compatible Base URL"}
          </label>
          <Input
            type="url"
            value={customBaseUrl}
            onChange={(e) => setCustomBaseUrl(e.target.value)}
            placeholder={
              selectedProvider === "ollama"
                ? "http://localhost:11434"
                : "https://api.example.com/v1"
            }
            className="h-9 font-mono text-xs"
          />
        </div>
      )}

      {/* API Key + Fetch Models */}
      <div>
        <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
          {currentProvider.name} API key
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Input
              type={showKey ? "text" : "password"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={currentProvider.placeholder}
              data-testid="ai-vault-key-input"
              className="h-9 pr-9 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "Hide API key" : "Show API key"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="ai-fetch-models-btn"
            disabled={loadingModels}
            onClick={() => void handleFetchModels(selectedProvider, apiKeyInput, customBaseUrl, true)}
            className="h-9 gap-1.5"
          >
            {loadingModels ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Fetch models
          </Button>
        </div>
      </div>

      {/* Session-only privacy toggle */}
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2 text-xs">
        <span className="text-[var(--text-secondary)]">
          Session-only mode (keep key in RAM only, wipe on tab close)
        </span>
        <input
          type="checkbox"
          checked={sessionOnly}
          onChange={(e) => setSessionOnly(e.target.checked)}
          className="h-3.5 w-3.5 accent-[#EB9B16]"
        />
      </label>

      {modelsWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{modelsWarning}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Dynamic Model Picker */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Models {models.length > 0 ? `(${models.length})` : ""}
          </span>
          {selectedModel && (
            <span className="truncate font-mono text-[11px] text-[var(--text-accent)]">
              Active: {selectedModel}
            </span>
          )}
        </div>

        {models.length > 0 && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={modelSearch}
                onChange={(e) => setModelSearch(e.target.value)}
                placeholder="Filter models..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <div className="scrollbar-thin max-h-40 space-y-1 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1.5">
              {filteredModels.map((m) => {
                const chosen = selectedModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`ai-model-option-${m.id}`}
                    onClick={() => {
                      setSelectedModel(m.id);
                      setManualModel(m.id);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      chosen
                        ? "bg-[var(--bg-active-tool)] font-semibold text-[var(--text-accent)]"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    <span className="truncate">{m.name}</span>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                      {m.id}
                    </span>
                  </button>
                );
              })}
              {filteredModels.length === 0 && (
                <p className="py-3 text-center text-[11px] text-[var(--text-muted)]">
                  No matching models
                </p>
              )}
            </div>
          </>
        )}

        <div>
          <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
            Selected / manual model ID
          </label>
          <Input
            value={manualModel}
            onChange={(e) => {
              setManualModel(e.target.value);
              setSelectedModel(e.target.value);
            }}
            placeholder="e.g. gemini-2.5-flash, gpt-4o-mini, llama-3.3-70b-versatile"
            data-testid="ai-manual-model-input"
            className="h-8 font-mono text-xs"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            data-testid="ai-vault-save-btn"
            disabled={saving}
            onClick={() => void handleSave()}
            className="bg-[var(--accent)] font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            {saving ? "Saving..." : "Save AI Key"}
          </Button>
          {savedMaskedKey && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleClear()}
              className="gap-1 text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Wipe key
            </Button>
          )}
        </div>

        {statusMsg && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {statusMsg}
          </span>
        )}
      </div>
    </div>
  );
}
