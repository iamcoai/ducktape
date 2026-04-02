'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import {
  Zap,
  ArrowRight,
  Check,
  Sparkles,
  ExternalLink,
  Users,
  KeyRound,
  Shield,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { getAllProviders, getProvidersByGroup, validateApiKey } from '@/lib/providers/registry';
import type { ProviderGroup } from '@/lib/providers/types';

type Step = 'account' | 'provider' | 'team' | 'scrape' | 'complete';
type ProviderMode = null | 'oauth' | 'manual';

// Provider groups for display
const GROUP_LABELS: Record<ProviderGroup, string> = {
  recommended: 'Aanbevolen',
  popular: 'Populair',
  gateway: 'Gateway',
  more: 'Meer providers',
  china: 'China',
  custom: 'Custom endpoint',
};

const GROUP_ORDER: ProviderGroup[] = ['recommended', 'popular', 'gateway', 'more', 'custom'];

// Legacy compat for connected state display
const ALL_PROVIDERS = getAllProviders();

function SetupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState<Step>('account');
  const [providerMode, setProviderMode] = useState<ProviderMode>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [connectedProviders, setConnectedProviders] = useState<
    Array<{ provider: string; email: string }>
  >([]);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [activeApiKeyProvider, setActiveApiKeyProvider] = useState<string | null>(null);
  const [testingProvider, setTestingProvider] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [showMoreProviders, setShowMoreProviders] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // connectedProviders[0] used for legacy continue logic
  void connectedProviders;
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    openrouterKey: '',
  });

  // Handle OAuth callback redirect
  useEffect(() => {
    const status = searchParams.get('status');
    const provider = searchParams.get('provider');
    const email = searchParams.get('email');
    const error = searchParams.get('error');

    if (status === 'success' && provider) {
      setStep('provider');
      setProviderMode('oauth');
      setErrorMessage(null);
      setConnectedProviders((prev) => [...prev.filter((p) => p.provider !== provider), { provider, email: email || '' }]);
    } else if (error) {
      setStep('provider');
      setErrorMessage(`OAuth verbinding mislukt: ${error}. Probeer opnieuw of gebruik een API key.`);
    }
  }, [searchParams]);

  const handleAccountSubmit = async () => {
    if (!formData.name || !formData.email || formData.password.length < 8) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        // If setup already completed, still try to login and proceed
        if (data.error === 'Setup already completed') {
          const loginResult = await signIn('credentials', {
            email: formData.email,
            password: formData.password,
            redirect: false,
          });
          if (loginResult?.ok) {
            setStep('provider');
          } else {
            setErrorMessage('Account bestaat al. Controleer je wachtwoord en probeer opnieuw.');
          }
          return;
        }
        setErrorMessage('Account aanmaken mislukt. Probeer het opnieuw.');
        return;
      }

      // Account created — auto-login
      const loginResult = await signIn('credentials', {
        email: formData.email,
        password: formData.password,
        redirect: false,
      });

      if (!loginResult?.ok) {
        setErrorMessage('Account aangemaakt maar inloggen mislukt. Ga naar de loginpagina.');
        return;
      }

      // Proceed to step 2
      setStep('provider');
    } catch {
      setErrorMessage('Er ging iets mis. Controleer je internetverbinding en probeer opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  const [oauthStarted, setOauthStarted] = useState(false);

  const handleOAuthConnect = async (providerId: string) => {
    setErrorMessage(null);
    if (providerId === 'openai') {
      if (oauthStarted || isLoading) return; // Prevent double-click
      setOauthStarted(true);
      setIsLoading(true);

      try {
        const res = await fetch('/api/auth/provider/openai/oauth-start', {
          method: 'POST',
        });

        if (res.status === 409) {
          // OAuth already in progress
          setIsLoading(false);
          setOauthStarted(false);
          return;
        }

        if (!res.ok) {
          setErrorMessage('OpenAI verbinding starten mislukt. Probeer het opnieuw.');
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('No response stream');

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

            if (data.type === 'auth_url') {
              // Open OpenAI login in new tab (same as OpenClaw opens browser)
              window.open(data.url, '_blank');
            } else if (data.type === 'success') {
              setConnectedProviders((prev) => [...prev.filter((p) => p.provider !== 'openai'), { provider: 'openai', email: data.email || '' }]);
              setProviderMode('oauth');
            } else if (data.type === 'error') {
              setErrorMessage(`OpenAI verbinding mislukt: ${data.error || 'Onbekende fout'}. Probeer opnieuw.`);
            }
          }
        }
      } catch {
        setErrorMessage('Verbinding mislukt. Controleer je internetverbinding en probeer opnieuw.');
      } finally {
        setIsLoading(false);
        setOauthStarted(false);
      }
      return;
    }

    // Google — standard redirect flow
    window.location.href = `/api/auth/provider/${providerId}/authorize?returnUrl=/setup`;
  };

  const handleTestConnection = async (providerId: string) => {
    const provider = ALL_PROVIDERS.find((p) => p.id === providerId);
    if (!provider || !apiKeyInput) return;

    // Client-side prefix validation before hitting the API
    if (!validateApiKey(providerId, apiKeyInput)) {
      const prefix = provider.keyPrefix;
      setTestResult({ success: false, message: prefix ? `API key moet beginnen met "${prefix}"` : 'Ongeldige API key' });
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
    } catch {
      setTestResult({ success: false, message: 'Verbinding mislukt' });
    }
    setTestingProvider(false);
  };

  const handleApiKeySubmit = async (providerId: string) => {
    // Validate key format before saving
    if (!validateApiKey(providerId, apiKeyInput)) {
      const provider = ALL_PROVIDERS.find((p) => p.id === providerId);
      const prefix = provider?.keyPrefix;
      setErrorMessage(prefix ? `API key moet beginnen met "${prefix}"` : 'Ongeldige API key');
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
        setProviderMode('oauth');
        setActiveApiKeyProvider(null);
        setApiKeyInput('');
        setTestResult(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setErrorMessage(data.error || 'API key opslaan mislukt. Probeer het opnieuw.');
      }
    } catch {
      setErrorMessage('Er ging iets mis bij het opslaan van de API key. Probeer het opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualKeySubmit = async () => {
    if (!validateApiKey('openrouter', formData.openrouterKey)) {
      setErrorMessage('OpenRouter key moet beginnen met "sk-or-"');
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'openrouter_api_key',
          value: formData.openrouterKey,
        }),
      });
      if (res.ok) {
        // Manual key covers both admin and team — skip team step
        setStep('scrape');
      } else {
        setErrorMessage('OpenRouter key opslaan mislukt. Controleer de key en probeer opnieuw.');
      }
    } catch {
      setErrorMessage('Er ging iets mis. Controleer je internetverbinding en probeer opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTeamKeySubmit = async () => {
    if (formData.openrouterKey && !validateApiKey('openrouter', formData.openrouterKey)) {
      setErrorMessage('OpenRouter key moet beginnen met "sk-or-"');
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'openrouter_api_key',
          value: formData.openrouterKey,
        }),
      });
      if (res.ok) {
        setStep('scrape');
      } else {
        setErrorMessage('OpenRouter key opslaan mislukt. Controleer de key en probeer opnieuw.');
      }
    } catch {
      setErrorMessage('Er ging iets mis. Controleer je internetverbinding en probeer opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  const openOnboardingWizard = useOnboardingStore((s) => s.open);

  const steps = [
    { id: 'account', label: 'Account' },
    { id: 'provider', label: 'AI Provider' },
    { id: 'team', label: 'Team' },
    { id: 'scrape', label: 'Website' },
    { id: 'complete', label: 'Done' },
  ];

  // If manual mode was chosen, skip team step in progress display
  const visibleSteps =
    providerMode === 'manual'
      ? steps.filter((s) => s.id !== 'team')
      : steps;
  const currentIndex = visibleSteps.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-[1rem]">
      <div className="w-full max-w-[32rem]">
        {/* Progress */}
        <div className="flex items-center justify-center gap-[0.5rem] mb-[2rem]">
          {visibleSteps.map((s, i) => (
            <div key={s.id} className="flex items-center gap-[0.5rem]">
              <div
                className={`h-[2rem] w-[2rem] rounded-full flex items-center justify-center text-[0.75rem] font-bold ${
                  i <= currentIndex
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < currentIndex ? (
                  <Check className="h-[0.875rem] w-[0.875rem]" />
                ) : (
                  i + 1
                )}
              </div>
              {i < visibleSteps.length - 1 && (
                <div
                  className={`w-[2rem] h-[0.125rem] ${
                    i < currentIndex ? 'bg-primary' : 'bg-muted'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-[0.5rem]">
              {step === 'account' && (
                <Zap className="h-[2rem] w-[2rem] text-primary" />
              )}
              {step === 'provider' && (
                <Shield className="h-[2rem] w-[2rem] text-primary" />
              )}
              {step === 'team' && (
                <Users className="h-[2rem] w-[2rem] text-primary" />
              )}
              {step === 'scrape' && (
                <Sparkles className="h-[2rem] w-[2rem] text-primary" />
              )}
              {step === 'complete' && (
                <Check className="h-[2rem] w-[2rem] text-primary" />
              )}
            </div>
            <CardTitle>
              {step === 'account' && 'Create Admin Account'}
              {step === 'provider' && 'Connect AI Provider'}
              {step === 'team' && 'Team AI Access'}
              {step === 'scrape' && 'Client Website (Optional)'}
              {step === 'complete' && 'Setup Complete!'}
            </CardTitle>
            <CardDescription>
              {step === 'account' && 'Set up your administrator account'}
              {step === 'provider' &&
                'Connect directly via OAuth or use an OpenRouter API key'}
              {step === 'team' &&
                'Set up OpenRouter for your team members'}
              {step === 'scrape' && 'Auto-configure branding from a website'}
              {step === 'complete' && 'Your SOLARIF workspace is ready'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* Global error message */}
            {errorMessage && (
              <div className="mb-[1rem] rounded-[var(--radius)] border border-destructive/40 bg-destructive/10 px-[0.875rem] py-[0.625rem]">
                <p className="text-[0.8125rem] text-destructive">{errorMessage}</p>
              </div>
            )}

            {/* STEP 1: Account */}
            {step === 'account' && (
              <div className="flex flex-col gap-[1rem]">
                <Input
                  placeholder="Volledige naam"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    setErrorMessage(null);
                  }}
                />
                <Input
                  type="email"
                  placeholder="E-mailadres"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    setErrorMessage(null);
                  }}
                />
                <Input
                  type="password"
                  placeholder="Wachtwoord (minimaal 8 tekens)"
                  value={formData.password}
                  onChange={(e) => {
                    setFormData({ ...formData, password: e.target.value });
                    setErrorMessage(null);
                  }}
                />
                <Button
                  onClick={handleAccountSubmit}
                  disabled={isLoading}
                  className="w-full"
                >
                  Continue{' '}
                  <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}

            {/* STEP 2: AI Provider (40+ providers from OpenClaw registry) */}
            {step === 'provider' && (
              <div className="flex flex-col gap-[1rem]">
                {/* Connected providers list */}
                {connectedProviders.length > 0 && (
                  <div className="flex flex-col gap-[0.5rem]">
                    {connectedProviders.map((cp) => (
                      <div key={cp.provider} className="rounded-[var(--radius)] border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-[0.75rem] flex items-center gap-[0.75rem]">
                        <Check className="h-[1rem] w-[1rem] text-green-600 shrink-0" />
                        <div className="flex-1">
                          <p className="font-medium text-[0.8125rem]">
                            {ALL_PROVIDERS.find((p) => p.id === cp.provider)?.name || cp.provider}
                          </p>
                          {cp.email && <p className="text-[0.6875rem] text-muted-foreground">{cp.email}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* API key input for selected provider */}
                {activeApiKeyProvider && (
                  <div className="rounded-[var(--radius)] border p-[0.875rem]">
                    <p className="font-medium text-[0.875rem] mb-[0.5rem]">
                      {ALL_PROVIDERS.find((p) => p.id === activeApiKeyProvider)?.name} API Key
                    </p>
                    <Input
                      type="password"
                      placeholder={ALL_PROVIDERS.find((p) => p.id === activeApiKeyProvider)?.keyPrefix ? `${ALL_PROVIDERS.find((p) => p.id === activeApiKeyProvider)?.keyPrefix}...` : 'API Key'}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      className="mb-[0.5rem]"
                    />
                    <div className="flex gap-[0.5rem] mb-[0.5rem]">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTestConnection(activeApiKeyProvider)}
                        disabled={testingProvider || !apiKeyInput}
                      >
                        {testingProvider ? 'Testen...' : 'Test verbinding'}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleApiKeySubmit(activeApiKeyProvider)}
                        disabled={isLoading || !apiKeyInput}
                      >
                        Opslaan
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => { setActiveApiKeyProvider(null); setApiKeyInput(''); setTestResult(null); }}
                      >
                        Annuleren
                      </Button>
                    </div>
                    {testResult && (
                      <p className={`text-[0.75rem] ${testResult.success ? 'text-green-600' : 'text-red-500'}`}>
                        {testResult.message}
                      </p>
                    )}
                  </div>
                )}

                {/* Provider picker grid */}
                {!activeApiKeyProvider && (
                  <>
                    {GROUP_ORDER.filter((g) => g === 'recommended' || g === 'popular' || g === 'gateway' || showMoreProviders).map((group) => {
                      const providers = getProvidersByGroup(group);
                      if (providers.length === 0) return null;
                      const connectedIds = new Set(connectedProviders.map((c) => c.provider));
                      return (
                        <div key={group}>
                          <p className="text-[0.6875rem] font-medium text-muted-foreground uppercase tracking-wider mb-[0.5rem]">
                            {GROUP_LABELS[group]}
                          </p>
                          <div className="grid grid-cols-2 gap-[0.5rem]">
                            {providers.map((provider) => (
                              <button
                                key={provider.id}
                                onClick={() => {
                                  if (connectedIds.has(provider.id)) return;
                                  if (provider.authMethods.includes('oauth') && (provider.id === 'openai' || provider.id === 'google')) {
                                    handleOAuthConnect(provider.id);
                                  } else {
                                    setActiveApiKeyProvider(provider.id);
                                    setApiKeyInput('');
                                    setTestResult(null);
                                  }
                                }}
                                disabled={connectedIds.has(provider.id)}
                                className={`flex items-center gap-[0.5rem] rounded-[var(--radius)] border p-[0.625rem] text-left transition-colors text-[0.8125rem] ${
                                  connectedIds.has(provider.id)
                                    ? 'border-green-300 bg-green-50 dark:bg-green-950/20 dark:border-green-800'
                                    : 'hover:bg-accent cursor-pointer'
                                }`}
                              >
                                {connectedIds.has(provider.id) ? (
                                  <Check className="h-[0.875rem] w-[0.875rem] text-green-600 shrink-0" />
                                ) : provider.authMethods.includes('oauth') ? (
                                  <ExternalLink className="h-[0.875rem] w-[0.875rem] shrink-0 text-muted-foreground" />
                                ) : (
                                  <KeyRound className="h-[0.875rem] w-[0.875rem] shrink-0 text-muted-foreground" />
                                )}
                                <div>
                                  <p className="font-medium leading-tight">{provider.name}</p>
                                  <p className="text-[0.625rem] text-muted-foreground">
                                    {provider.authMethods.includes('oauth') ? 'OAuth' : 'API Key'}
                                    {provider.models.length > 0 && ` · ${provider.models.length} modellen`}
                                  </p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {!showMoreProviders && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowMoreProviders(true)}
                        className="text-muted-foreground"
                      >
                        Meer providers tonen (Moonshot, HuggingFace, Venice, Custom...)
                      </Button>
                    )}

                    <div className="relative my-[0.25rem]">
                      <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
                      <div className="relative flex justify-center text-[0.75rem]">
                        <span className="bg-card px-[0.5rem] text-muted-foreground">of</span>
                      </div>
                    </div>

                    {/* Manual OpenRouter key */}
                    {providerMode !== 'manual' && (
                      <Button variant="ghost" onClick={() => setProviderMode('manual')} className="w-full text-muted-foreground">
                        <KeyRound className="h-[1rem] w-[1rem] mr-[0.5rem]" />
                        Gebruik een OpenRouter API key
                      </Button>
                    )}

                    {providerMode === 'manual' && (
                      <div className="flex flex-col gap-[0.75rem]">
                        <Input
                          type="password"
                          placeholder="sk-or-v1-..."
                          value={formData.openrouterKey}
                          onChange={(e) => setFormData({ ...formData, openrouterKey: e.target.value })}
                        />
                        <p className="text-[0.75rem] text-muted-foreground">
                          Get your API key from openrouter.ai/keys
                        </p>
                        <Button onClick={handleManualKeySubmit} disabled={isLoading} className="w-full">
                          Continue <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                        </Button>
                      </div>
                    )}
                  </>
                )}

                {/* Continue button */}
                {connectedProviders.length > 0 && !activeApiKeyProvider && (
                  <Button onClick={() => setStep('team')} className="w-full">
                    Continue <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                  </Button>
                )}
              </div>
            )}

            {/* STEP 3: Team Setup (only after OAuth) */}
            {step === 'team' && (
              <div className="flex flex-col gap-[1rem]">
                <div className="rounded-[var(--radius)] border bg-muted/50 p-[0.875rem]">
                  <p className="text-[0.8125rem] text-muted-foreground">
                    Je bent verbonden via OAuth voor je eigen AI calls.
                    Medewerkers gebruiken OpenRouter — vul hieronder een
                    OpenRouter API key in zodat zij ook kunnen chatten.
                  </p>
                </div>

                <Input
                  type="password"
                  placeholder="sk-or-v1-..."
                  value={formData.openrouterKey}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      openrouterKey: e.target.value,
                    })
                  }
                />
                <p className="text-[0.75rem] text-muted-foreground">
                  Get your API key from openrouter.ai/keys
                </p>

                <Button
                  onClick={handleTeamKeySubmit}
                  disabled={isLoading}
                  className="w-full"
                >
                  Continue{' '}
                  <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>

                <Button
                  variant="ghost"
                  onClick={() => setStep('scrape')}
                  className="w-full text-muted-foreground"
                >
                  Later instellen{' '}
                  <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}

            {/* STEP 4: Website Scrape */}
            {step === 'scrape' && (
              <div className="flex flex-col gap-[1rem]">
                <p className="text-[0.875rem] text-muted-foreground text-center">
                  Analyseer een klantwebsite en importeer alle
                  bedrijfsinformatie automatisch als knowledge base. Inclusief
                  diensten, pricing, voorwaarden, contactinfo en meer.
                </p>
                <Button
                  onClick={() => openOnboardingWizard()}
                  className="w-full gap-[0.5rem]"
                >
                  <Sparkles className="h-[1rem] w-[1rem]" />
                  Launch Deep Website Analyse
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setStep('complete')}
                  className="w-full text-muted-foreground"
                >
                  Overslaan{' '}
                  <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
                <OnboardingWizard />
              </div>
            )}

            {/* STEP 5: Complete */}
            {step === 'complete' && (
              <div className="flex flex-col gap-[1rem] text-center">
                <div className="mx-auto h-[4rem] w-[4rem] rounded-full bg-primary/10 flex items-center justify-center">
                  <Check className="h-[2rem] w-[2rem] text-primary" />
                </div>
                <p className="text-[0.875rem] text-muted-foreground">
                  Your AI Native Workspace is configured and ready to use.
                </p>
                <Button
                  onClick={() => router.push('/')}
                  className="w-full"
                >
                  Go to Dashboard{' '}
                  <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <SetupContent />
    </Suspense>
  );
}
