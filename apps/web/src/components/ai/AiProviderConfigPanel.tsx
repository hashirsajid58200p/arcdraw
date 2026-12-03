"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Eye, EyeOff, Loader2, RefreshCw } from "lucide-react";
import { AiProviderIcon } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clearAiVaultConfig,
  loadAiVaultConfig,
  sanitizeSecret,
  saveAiVaultConfig,
} from "@/lib/aiKeyVault";
import {
  AI_PROVIDERS,
  fetchModelsForProvider,
  type AiModelItem,
} from "@/lib/aiProviders";
import { cn } from "@/lib/utils";

function formatContextWindow(tokens?: number | null): string | null {
  if (!tokens || tokens <= 0) return null;
  if (tokens >= 1_000_000) {
    const m = tokens / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  return `${Math.round(tokens / 1000)}k`;
}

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
  const [storedApiKey, setStoredApiKey] = useState<string>("");
  const [storedProvider, setStoredProvider] = useState<string>("");
  const [customBaseUrl, setCustomBaseUrl] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [manualModel, setManualModel] = useState<string>("");
  const [models, setModels] = useState<AiModelItem[]>([]);
  const [modelSearch, setModelSearch] = useState<string>("");
  const [showKey, setShowKey] = useState<boolean>(false);
  const [sessionOnly, setSessionOnly] = useState<boolean>(false);
  const [fetchingModels, setFetchingModels] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedDef = useMemo(
    () => AI_PROVIDERS.find((p) => p.id === selectedProvider) ?? AI_PROVIDERS[0]!,
    [selectedProvider],
  );

  useEffect(() => {
    let cancelled = false;
    loadAiVaultConfig().then(({ meta, apiKey }) => {
      if (cancelled || !meta) return;
      setSelectedProvider(meta.provider || "gemini");
      setStoredProvider(meta.provider || "");
      setSelectedModel(meta.model || "");
      setManualModel(meta.model || "");
      setCustomBaseUrl(meta.customBaseUrl || "");
      setSavedMaskedKey(meta.maskedKey || "");
      setStoredApiKey(apiKey || "");
      setSessionOnly(Boolean(meta.sessionOnly));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveKey =
    apiKeyInput.trim() || (selectedProvider === storedProvider ? storedApiKey : "");
  const effectiveModel = selectedModel.trim() || manualModel.trim();

  const filteredModels = useMemo(() => {
    const q = modelSearch.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q),
    );
  }, [models, modelSearch]);

  const handleSelectProvider = (providerId: string) => {
    if (providerId === selectedProvider) return;
    const nextDef = AI_PROVIDERS.find((p) => p.id === providerId);
    setSelectedProvider(providerId);
    setModels([]);
    setModelSearch("");
    setError(null);
    setNotice(null);
    if (nextDef?.supportsCustomUrl) {
      setCustomBaseUrl(nextDef.defaultBaseUrl ?? "");
    } else {
      setCustomBaseUrl("");
    }
    if (providerId !== storedProvider) {
      setSelectedModel("");
      setManualModel("");
    }
  };

  const handleFetchModels = async (force = true) => {
    setError(null);
    setNotice(null);
    setFetchingModels(true);
    try {
      const result = await fetchModelsForProvider(
        selectedProvider,
        effectiveKey,
        customBaseUrl,
        force,
      );
      setModels(result.models);
      if (result.warning) {
        setNotice(result.warning);
      }
      if (
        result.models.length > 0 &&
        !result.models.some((m) => m.id === effectiveModel)
      ) {
        const firstId = result.models[0]!.id;
        setSelectedModel(firstId);
        setManualModel(firstId);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Failed to fetch models.";
      setError(sanitizeSecret(raw, effectiveKey));
    } finally {
      setFetchingModels(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    setNotice(null);
    if (selectedDef.requiresKey && !effectiveKey) {
      setError(`Enter your ${selectedDef.name} API key first.`);
      return;
    }
    if (!effectiveModel) {
      setError("Select or enter a model ID first.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveAiVaultConfig({
        provider: selectedProvider,
        model: effectiveModel,
        apiKey: effectiveKey,
        customBaseUrl: selectedDef.supportsCustomUrl ? customBaseUrl : "",
        sessionOnly,
      });
      setStoredProvider(saved.provider);
      setStoredApiKey(effectiveKey);
      setSavedMaskedKey(saved.maskedKey);
      setApiKeyInput("");
      setNotice("Saved");
      onSaved?.({
        provider: saved.provider,
        model: saved.model,
        hasKey: saved.hasKey || !selectedDef.requiresKey,
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Failed to save configuration.";
      setError(sanitizeSecret(raw, effectiveKey));
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    setNotice(null);
    await clearAiVaultConfig();
    setApiKeyInput("");
    setSavedMaskedKey("");
    setStoredApiKey("");
    setStoredProvider("");
    setSelectedModel("");
    setManualModel("");
    setModels([]);
    onSaved?.({ provider: selectedProvider, model: "", hasKey: false });
  };

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="space-y-1">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            Provider and models
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Stored encrypted in your browser. Nothing is sent to our servers except requests you run.
          </p>
        </div>
      )}

      {/* Provider selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            Provider
          </label>
          {storedProvider && (storedApiKey || !selectedDef.requiresKey) && (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              Configured: {storedProvider}
            </span>
          )}
        </div>

        <div
          className={cn(
            "grid gap-1.5",
            compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3",
          )}
        >
          {AI_PROVIDERS.map((p) => {
            const active = p.id === selectedProvider;
            const configured = p.id === storedProvider && Boolean(storedApiKey || !p.requiresKey);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectProvider(p.id)}
                data-testid={`ai-provider-card-${p.id}`}
                className={cn(
                  "t-interactive flex h-9 items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-xs font-medium",
                  active
                    ? "border-[var(--text-primary)] bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]",
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <AiProviderIcon provider={p.id} className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{p.name}</span>
                </span>
                {configured && (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                    title="Configured"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Base URL when supported */}
      {selectedDef.supportsCustomUrl && (
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            Base URL
          </label>
          <Input
            type="url"
            value={customBaseUrl}
            onChange={(e) => setCustomBaseUrl(e.target.value)}
            placeholder={selectedDef.defaultBaseUrl || "https://api.example.com/v1"}
            className="h-9 font-mono text-xs"
          />
        </div>
      )}

      {/* API Key + Fetch models row */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-medium text-[var(--text-secondary)]">
            API Key
          </label>
          <div className="flex items-center gap-2.5 text-[11px]">
            {savedMaskedKey && selectedProvider === storedProvider && !apiKeyInput && (
              <span className="font-mono text-[var(--text-muted)]">
                {savedMaskedKey}
              </span>
            )}
            {(storedApiKey || savedMaskedKey) && (
              <button
                type="button"
                onClick={handleClear}
                className="text-[var(--text-muted)] hover:text-red-500"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              type={showKey ? "text" : "password"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                savedMaskedKey && selectedProvider === storedProvider
                  ? "Key saved (enter new key to replace)"
                  : selectedDef.placeholder
              }
              autoComplete="off"
              spellCheck={false}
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
            onClick={() => handleFetchModels(true)}
            disabled={fetchingModels}
            data-testid="ai-fetch-models-btn"
            className="h-9 shrink-0 gap-1.5 px-3 text-xs"
          >
            {fetchingModels ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Fetch models
          </Button>
        </div>
      </div>

      {/* Models list + manual ID fallback */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">
            Models ({models.length})
          </span>
          {effectiveModel && (
            <span className="max-w-[55%] truncate font-mono text-[11px] text-[var(--text-muted)]">
              Active: {effectiveModel}
            </span>
          )}
        </div>

        {models.length > 8 && (
          <Input
            type="text"
            value={modelSearch}
            onChange={(e) => setModelSearch(e.target.value)}
            placeholder="Filter models..."
            className="h-8 text-xs"
          />
        )}

        {models.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
            Enter your API key and click Fetch models.
          </div>
        ) : (
          <div
            className={cn(
              "grid max-h-48 gap-1.5 overflow-y-auto pr-0.5",
              compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2",
            )}
          >
            {filteredModels.map((m) => {
              const selected = effectiveModel === m.id;
              const ctx = formatContextWindow(m.contextWindow);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedModel(m.id);
                    setManualModel(m.id);
                    setError(null);
                  }}
                  data-testid={`ai-model-option-${m.id}`}
                  className={cn(
                    "t-interactive flex flex-col items-start rounded-lg border px-2.5 py-2 text-left",
                    selected
                      ? "border-[var(--accent)] bg-[var(--bg-muted)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]",
                  )}
                >
                  <span className="w-full truncate text-xs font-medium text-[var(--text-primary)]">
                    {m.name}
                  </span>
                  <span className="mt-0.5 flex w-full items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">{m.id}</span>
                    {ctx && <span className="shrink-0">{ctx}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-1">
          <Input
            type="text"
            value={manualModel}
            onChange={(e) => {
              setManualModel(e.target.value);
              setSelectedModel(e.target.value);
            }}
            placeholder="Or enter model ID manually (e.g. gemini-2.5-flash)"
            data-testid="ai-manual-model-input"
            className="h-8 font-mono text-xs"
          />
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-500 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {/* Save footer */}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
          <input
            type="checkbox"
            checked={sessionOnly}
            onChange={(e) => setSessionOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-[var(--accent)]"
          />
          <span>Session only</span>
        </label>

        <div className="flex items-center gap-2.5">
          {notice && !error && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              {notice}
            </span>
          )}
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving}
            data-testid="ai-vault-save-btn"
            className="h-8 bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
          >
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
