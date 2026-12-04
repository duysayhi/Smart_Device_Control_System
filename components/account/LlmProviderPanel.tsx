'use client';

import React, { useEffect, useState } from 'react';
import { BrainCircuit, CheckCircle2, KeyRound, RotateCcw, Save, Zap } from 'lucide-react';

type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'groq' | 'custom';

interface ProviderPreset {
  id: ProviderId;
  name: string;
  badge: string;
  defaultModel: string;
  defaultBaseUrl: string;
  supportsVision: boolean;
  requiresKey: boolean;
  models: string[];
  note: string;
}

interface ProviderApiResponse {
  active: {
    provider: ProviderId;
    model: string;
    baseUrl?: string;
    hasCustomKey: boolean;
    maskedKey: string | null;
    isConfigured: boolean;
    usingServerDefaultGemini: boolean;
  };
  serverGeminiAvailable: boolean;
  providers: ProviderPreset[];
}

export function LlmProviderPanel({ onChanged }: { onChanged?: () => void }) {
  const [providers, setProviders] = useState<ProviderPreset[]>([]);
  const [provider, setProvider] = useState<ProviderId>('gemini');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [baseUrl, setBaseUrl] = useState('https://generativelanguage.googleapis.com/v1beta');
  const [apiKey, setApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [usingServerGemini, setUsingServerGemini] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadConfig = React.useCallback(async () => {
    try {
      const res = await fetch('/api/ai/provider', { cache: 'no-store' });
      const data = (await res.json()) as ProviderApiResponse;
      if (!res.ok) return;
      setProviders(data.providers ?? []);
      setProvider(data.active.provider);
      setModel(data.active.model);
      setBaseUrl(data.active.baseUrl || '');
      setMaskedKey(data.active.maskedKey);
      setUsingServerGemini(data.active.usingServerDefaultGemini);
    } catch {
      // ignore initial load errors
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const currentPreset = providers.find((p) => p.id === provider);

  const handleSelectProvider = (nextId: ProviderId) => {
    setProvider(nextId);
    const preset = providers.find((p) => p.id === nextId);
    if (preset) {
      setModel(preset.defaultModel);
      setBaseUrl(preset.defaultBaseUrl);
    }
    setApiKey('');
    setErrorMsg('');
    setStatusMsg('');
  };

  const handleSave = async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          provider,
          model: model.trim(),
          baseUrl: baseUrl.trim(),
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Lưu cấu hình LLM thất bại.');
      setApiKey('');
      setStatusMsg(json.message);
      await loadConfig();
      onChanged?.();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Lỗi lưu cấu hình.');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          provider,
          model: model.trim(),
          baseUrl: baseUrl.trim(),
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? 'Kiểm tra kết nối thất bại.');
      setStatusMsg(json.message);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Không kết nối được tới mô hình AI.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Không khôi phục được cấu hình mặc định.');
      setApiKey('');
      setStatusMsg(json.message);
      await loadConfig();
      onChanged?.();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Lỗi khôi phục mặc định.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="tac-panel p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-4 w-4 text-zinc-950" />
          <h3 className="font-display text-sm font-bold uppercase text-zinc-950">
            BỘ NÃO AI (ĐA MÔ HÌNH LLM / BYOK)
          </h3>
        </div>
        <span className="border border-zinc-950 bg-zinc-950 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
          {provider.toUpperCase()} · {model}
        </span>
      </div>

      <p className="text-xs text-zinc-600">
        Mặc định hệ thống hỗ trợ sẵn <strong>Google Gemini</strong>. Bạn có thể tự do chuyển sang{' '}
        <strong>OpenAI (GPT)</strong>, <strong>Anthropic Claude</strong>, <strong>OpenRouter</strong>,{' '}
        <strong>Groq</strong> hoặc <strong>Ollama / Custom Endpoint</strong> bằng API Key riêng bất kỳ lúc nào.
      </p>

      {/* Provider Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {providers.map((p) => {
          const active = p.id === provider;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectProvider(p.id)}
              className={`border p-2.5 text-left transition ${
                active
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-xs font-bold uppercase truncate">{p.name}</span>
                <span
                  className={`px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                    active ? 'bg-white text-zinc-950' : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {p.badge}
                </span>
              </div>
              <p className={`mt-1 font-mono text-[10px] truncate ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                {p.defaultModel}
              </p>
            </button>
          );
        })}
      </div>

      {currentPreset && (
        <div className="border-l-2 border-zinc-950 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-700">
          {currentPreset.note}
        </div>
      )}

      {/* Model & Endpoint Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="block text-[11px] font-bold uppercase text-zinc-800">Model ID (chọn nhanh hoặc tự gõ)</span>
          <input
            type="text"
            list="llm-model-presets"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Ví dụ: gpt-4o-mini, claude-sonnet-4-20250514..."
            className="w-full border border-zinc-950 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 focus:outline-none"
          />
          <datalist id="llm-model-presets">
            {(currentPreset?.models ?? []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>

        <label className="block space-y-1">
          <span className="block text-[11px] font-bold uppercase text-zinc-800">
            API Base URL {provider !== 'custom' ? '(Cố định chính thức)' : '(Local / Approved HTTPS)'}
          </span>
          <input
            type="url"
            value={baseUrl}
            readOnly={provider !== 'custom'}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="http://127.0.0.1:11434/v1"
            className={`w-full border px-3 py-1.5 font-mono text-xs focus:outline-none ${
              provider !== 'custom'
                ? 'border-zinc-200 bg-zinc-100 text-zinc-600 cursor-not-allowed'
                : 'border-zinc-950 bg-white text-zinc-950'
            }`}
          />
        </label>
      </div>

      {/* API Key Input */}
      <label className="block space-y-1">
        <span className="flex items-center justify-between text-[11px] font-bold uppercase text-zinc-800">
          <span className="inline-flex items-center gap-1">
            <KeyRound className="h-3.5 w-3.5" /> API Key riêng (BYOK)
          </span>
          <span className="font-mono text-[10px] font-normal text-zinc-500">
            {maskedKey
              ? `Đang lưu khóa riêng: ${maskedKey}`
              : usingServerGemini
                ? 'Đang dùng Gemini Key mặc định của hệ thống'
                : provider === 'custom'
                  ? 'Không bắt buộc cho Ollama cục bộ'
                  : 'Chưa có khóa'}
          </span>
        </span>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={
            provider === 'gemini'
              ? 'Để trống nếu dùng khóa Gemini mặc định, hoặc dán khóa riêng...'
              : 'Dán API Key mới (khóa được lưu an toàn ở phía máy chủ)...'
          }
          className="w-full border border-zinc-950 bg-white px-3 py-1.5 font-mono text-xs text-zinc-950 focus:outline-none"
        />
      </label>

      {errorMsg && (
        <div className="bg-zinc-950 px-3 py-2 text-xs font-semibold text-white">
          Lỗi: {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="flex items-center gap-2 border border-zinc-950 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-950">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSave()}
          className="tac-btn inline-flex items-center gap-1.5 border border-zinc-950 bg-zinc-950 px-3.5 py-1.5 text-xs font-bold uppercase text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" /> Lưu &amp; Áp dụng Model
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleTest()}
          className="tac-btn inline-flex items-center gap-1.5 border border-zinc-950 bg-white px-3.5 py-1.5 text-xs font-bold uppercase text-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5" /> Kiểm tra kết nối
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleReset()}
          className="tac-btn inline-flex items-center gap-1.5 border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase text-zinc-700 hover:border-zinc-950 hover:text-zinc-950 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Về Gemini mặc định
        </button>
      </div>
    </section>
  );
}
