'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap, ArrowRight, Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

type Step = 'account' | 'api' | 'scrape' | 'complete';

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('account');
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    openrouterKey: '',
    websiteUrl: '',
  });

  const handleAccountSubmit = async () => {
    setIsLoading(true);
    try {
      await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
        }),
      });
      setStep('api');
    } catch {
      // handle error
    } finally {
      setIsLoading(false);
    }
  };

  const handleApiSubmit = async () => {
    setIsLoading(true);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key: 'openrouter_api_key',
          value: formData.openrouterKey,
        }),
      });
      setStep('scrape');
    } catch {
      // handle error
    } finally {
      setIsLoading(false);
    }
  };

  const openOnboardingWizard = useOnboardingStore((s) => s.open);

  const handleScrapeSubmit = () => {
    // Open the deep analysis wizard modal
    openOnboardingWizard();
  };

  const steps = [
    { id: 'account', label: 'Account' },
    { id: 'api', label: 'API Key' },
    { id: 'scrape', label: 'Website' },
    { id: 'complete', label: 'Done' },
  ];

  const currentIndex = steps.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-[1rem]">
      <div className="w-full max-w-[28rem]">
        {/* Progress */}
        <div className="flex items-center justify-center gap-[0.5rem] mb-[2rem]">
          {steps.map((s, i) => (
            <div key={s.id} className="flex items-center gap-[0.5rem]">
              <div
                className={`h-[2rem] w-[2rem] rounded-full flex items-center justify-center text-[0.75rem] font-bold ${
                  i <= currentIndex
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {i < currentIndex ? <Check className="h-[0.875rem] w-[0.875rem]" /> : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-[3rem] h-[0.125rem] ${i < currentIndex ? 'bg-primary' : 'bg-muted'}`} />
              )}
            </div>
          ))}
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-[0.5rem]">
              <Zap className="h-[2rem] w-[2rem] text-primary" />
            </div>
            <CardTitle>
              {step === 'account' && 'Create Admin Account'}
              {step === 'api' && 'Configure AI Provider'}
              {step === 'scrape' && 'Client Website (Optional)'}
              {step === 'complete' && 'Setup Complete!'}
            </CardTitle>
            <CardDescription>
              {step === 'account' && 'Set up your administrator account'}
              {step === 'api' && 'Enter your OpenRouter API key for AI access'}
              {step === 'scrape' && 'Auto-configure branding from a website'}
              {step === 'complete' && 'Your SOLARIF workspace is ready'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 'account' && (
              <div className="flex flex-col gap-[1rem]">
                <Input
                  placeholder="Full name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                <Input
                  type="email"
                  placeholder="Email address"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
                <Input
                  type="password"
                  placeholder="Password (min 8 characters)"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <Button onClick={handleAccountSubmit} disabled={isLoading} className="w-full">
                  Continue <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}

            {step === 'api' && (
              <div className="flex flex-col gap-[1rem]">
                <Input
                  type="password"
                  placeholder="sk-or-v1-..."
                  value={formData.openrouterKey}
                  onChange={(e) => setFormData({ ...formData, openrouterKey: e.target.value })}
                />
                <p className="text-[0.75rem] text-muted-foreground">
                  Get your API key from openrouter.ai/keys
                </p>
                <Button onClick={handleApiSubmit} disabled={isLoading} className="w-full">
                  Continue <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}

            {step === 'scrape' && (
              <div className="flex flex-col gap-[1rem]">
                <p className="text-[0.875rem] text-muted-foreground text-center">
                  Analyseer een klantwebsite en importeer alle bedrijfsinformatie
                  automatisch als knowledge base. Inclusief diensten, pricing,
                  voorwaarden, contactinfo en meer.
                </p>
                <Button onClick={handleScrapeSubmit} className="w-full gap-[0.5rem]">
                  <Sparkles className="h-[1rem] w-[1rem]" />
                  Launch Deep Website Analyse
                </Button>
                <Button variant="ghost" onClick={() => setStep('complete')} className="w-full text-muted-foreground">
                  Overslaan <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
                <OnboardingWizard />
              </div>
            )}

            {step === 'complete' && (
              <div className="flex flex-col gap-[1rem] text-center">
                <div className="mx-auto h-[4rem] w-[4rem] rounded-full bg-primary/10 flex items-center justify-center">
                  <Check className="h-[2rem] w-[2rem] text-primary" />
                </div>
                <p className="text-[0.875rem] text-muted-foreground">
                  Your AI Native Workspace is configured and ready to use.
                </p>
                <Button onClick={() => router.push('/')} className="w-full">
                  Go to Dashboard <ArrowRight className="h-[1rem] w-[1rem] ml-[0.5rem]" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
