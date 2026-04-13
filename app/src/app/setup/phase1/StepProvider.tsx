'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Check, KeyRound, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSetupStore } from '@/lib/stores/setup-store';
import { getAllProviders, getProvidersByGroup, validateApiKey } from '@/lib/providers/registry';
import type { ProviderGroup } from '@/lib/providers/types';

const GROUP_LABELS: Record<ProviderGroup, string> = {
  recommended: 'Aanbevolen',
  popular: 'Populair',
  gateway: 'Gateway',
  more: 'Meer providers',
  china: 'China',
  custom: 'Custom endpoint',
};

const GROUP_ORDER: ProviderGroup[] = ['recommended', 'popular', 'gateway', 'more', 'custom'];
const ALL_PROVIDERS = getAllProviders();

export function StepProvider({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const setProviderConnected = useSetupStore((s) => s.setProviderConnected);
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectedProviders, setConnectedProviders] = useState<{ provider: string; email: string }[]>([]);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testingProvider, setTestingProvider] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [oauthStarted, setOauthStarted] = useState(false);

  // Handle OAuth callback
  useEffect(() => {
    const status = searchParams.get('status');
    const provider = searchParams.get('provider');
    const email = searchParams.get('email');
    const error = searchParams.get('error');

    if (status === 'success' && provider) {
      setConnectedProviders((prev) => [...prev.filter((p) => p.provider !== provider), { provider, email: email || '' }]);
    } else if (error) {
      setErrorMessage(`OAuth mislukt: ${error}`);
    }
  }, [searchParams]);

  const handleOAuth = async (providerId: string) => {
    setErrorMessage(null);
    if (providerId === 'openai') {
      if (oauthStarted || isLoading) return;
      setOauthStarted(true);
      setIsLoading(true);
      try {
        const res = await fetch('/api/auth/provider/openai/oauth-start', { method: 'POST' });
        if (res.status === 409) { setIsLoading(false); setOauthStarted(false); return; }
        if (!res.ok) { setErrorMessage('OpenAI verbinding starten mislukt.'); return; }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('No stream');
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const data = JSON.parse(line.slice(6));
            if (data.type === 'auth_url') window.open(data.url, '_blank');
            else if (data.type === 'success') {
              setConnectedProviders((prev) => [...prev.filter((p) => p.provider !== 'openai'), { provider: 'openai', email: data.email || '' }]);
            } else if (data.type === 'error') {
              setErrorMessage(`OpenAI mislukt: ${data.error}`);
            }
          }
        }
      } catch { setErrorMessage('Verbinding mislukt.'); }
      finally { setIsLoading(false); setOauthStarted(false); }
      return;
    }
    window.location.href = `/api/auth/provider/${providerId}/authorize?returnUrl=/setup`;
  };

  const handleTestKey = async (providerId: string) => {
    const provider = ALL_PROVIDERS.find((p) => p.id === providerId);
    if (!provider || !apiKeyInput) return;
    if (!validateApiKey(providerId, apiKeyInput)) {
      setTestResult({ success: false, message: provider.keyPrefix ? `Key moet beginnen met "${provider.keyPrefix}"` : 'Ongeldige key' });
      return;
    }
    setTestingProvider(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/auth/provider/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId, apiKey: apiKeyInput, baseUrl: provider.baseUrl }),
      });
      const data = await res.json();
      setTestResult({ success: data.success, message: data.success ? 'Verbinding succesvol!' : data.error || 'Mislukt' });
    } catch { setTestResult({ success: false, message: 'Verbinding mislukt' }); }
    setTestingProvider(false);
  };

  const handleSaveKey = async (providerId: string) => {
    if (!validateApiKey(providerId, apiKeyInput)) {
      const p = ALL_PROVIDERS.find((x) => x.id === providerId);
      setErrorMessage(p?.keyPrefix ? `Key moet beginnen met "${p.keyPrefix}"` : 'Ongeldige key');
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/provider/apikey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId, apiKey: apiKeyInput }),
      });
      if (res.ok) {
        setConnectedProviders((prev) => [...prev.filter((p) => p.provider !== providerId), { provider: providerId, email: '' }]);
        setActiveProvider(null);
        setApiKeyInput('');
        setTestResult(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || 'Opslaan mislukt.');
      }
    } catch { setErrorMessage('Er ging iets mis.'); }
    finally { setIsLoading(false); }
  };

  const hasConnection = connectedProviders.length > 0;

  const visibleGroups = showMore ? GROUP_ORDER : GROUP_ORDER.slice(0, 2);

  return (
    <div className="sf-card mx-auto max-w-[36rem] p-[2rem]">
      <div className="mb-[1.5rem] flex flex-col items-center text-center">
        <div className="mb-[0.75rem] flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          <KeyRound className="h-[1.5rem] w-[1.5rem] text-[var(--brand-primary)]" />
        </div>
        <h1 className="sf-heading text-[1.5rem]">Verbind een AI provider</h1>
        <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
          Je AI team heeft een provider nodig om te kunnen werken.
        </p>
      </div>

      {hasConnection && (
        <div className="mb-[1rem] rounded-[0.375rem] border border-emerald-200 bg-emerald-50 p-[0.75rem]">
          <div className="flex items-center gap-[0.5rem] text-[0.875rem] font-medium text-emerald-700">
            <Check className="h-[1rem] w-[1rem]" />
            {connectedProviders.map((cp) => cp.provider).join(', ')} verbonden
          </div>
        </div>
      )}

      {/* Provider list */}
      <div className="space-y-[1rem]">
        {visibleGroups.map((groupKey) => {
          const providers = getProvidersByGroup(groupKey);
          if (!providers?.length) return null;
          return (
            <div key={groupKey}>
              <h3 className="sf-label mb-[0.5rem] text-[0.6875rem]">{GROUP_LABELS[groupKey]}</h3>
              <div className="grid grid-cols-2 gap-[0.5rem]">
                {providers.map((p) => {
                  const isConnected = connectedProviders.some((c) => c.provider === p.id);
                  const isActive = activeProvider === p.id;
                  return (
                    <div key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (p.oauthConfig) handleOAuth(p.id);
                          else setActiveProvider(isActive ? null : p.id);
                        }}
                        className={`w-full rounded-[0.375rem] border p-[0.625rem] text-left text-[0.8125rem] transition hover:border-zinc-400 ${
                          isConnected ? 'border-emerald-300 bg-emerald-50' : isActive ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-5)]' : 'border-zinc-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{p.name}</span>
                          {isConnected && <Check className="h-[0.875rem] w-[0.875rem] text-emerald-500" />}
                          {p.oauthConfig && !isConnected && <ExternalLink className="h-[0.75rem] w-[0.75rem] text-zinc-400" />}
                        </div>
                      </button>

                      {/* API key input */}
                      {isActive && !p.oauthConfig && (
                        <div className="mt-[0.5rem] space-y-[0.375rem]">
                          <Input
                            type="password"
                            placeholder={p.keyPrefix ? `${p.keyPrefix}...` : 'API key'}
                            value={apiKeyInput}
                            onChange={(e) => { setApiKeyInput(e.target.value); setTestResult(null); }}
                          />
                          <div className="flex gap-[0.375rem]">
                            <Button size="sm" variant="outline" onClick={() => handleTestKey(p.id)} disabled={testingProvider || !apiKeyInput}>
                              {testingProvider ? 'Testen...' : 'Test'}
                            </Button>
                            <Button size="sm" onClick={() => handleSaveKey(p.id)} disabled={isLoading || !apiKeyInput}>
                              Opslaan
                            </Button>
                          </div>
                          {testResult && (
                            <p className={`text-[0.75rem] ${testResult.success ? 'text-emerald-600' : 'text-red-600'}`}>
                              {testResult.message}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {!showMore && (
        <button
          type="button"
          onClick={() => setShowMore(true)}
          className="mt-[0.75rem] w-full text-center text-[0.8125rem] text-zinc-500 hover:text-zinc-700"
        >
          Meer providers tonen...
        </button>
      )}

      {errorMessage && (
        <div className="mt-[0.75rem] rounded-[0.375rem] border border-red-200 bg-red-50 px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-red-700">
          {errorMessage}
        </div>
      )}

      <div className="mt-[1.5rem] flex items-center justify-between">
        <button
          type="button"
          onClick={() => { onSkip(); }}
          className="text-[0.8125rem] text-zinc-400 hover:text-zinc-600"
        >
          Later instellen
        </button>
        <Button
          onClick={() => { setProviderConnected(); onNext(); }}
          disabled={!hasConnection}
          className="gap-[0.5rem]"
        >
          Verder
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>
    </div>
  );
}
