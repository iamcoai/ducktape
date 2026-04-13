'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { Zap, ArrowRight, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSetupStore } from '@/lib/stores/setup-store';

export function StepAccount({ onNext }: { onNext: () => void }) {
  const setAccountCreated = useSetupStore((s) => s.setAccountCreated);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const handleSubmit = async () => {
    if (!formData.name || !formData.email || formData.password.length < 8) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const data = await res.json();
        if (data.error === 'Setup already completed') {
          const loginResult = await signIn('credentials', {
            email: formData.email,
            password: formData.password,
            redirect: false,
          });
          if (loginResult?.ok) {
            setAccountCreated();
            onNext();
          } else {
            setErrorMessage('Account bestaat al. Controleer je wachtwoord.');
          }
          return;
        }
        setErrorMessage('Account aanmaken mislukt. Probeer het opnieuw.');
        return;
      }

      const loginResult = await signIn('credentials', {
        email: formData.email,
        password: formData.password,
        redirect: false,
      });

      if (!loginResult?.ok) {
        setErrorMessage('Account aangemaakt maar inloggen mislukt.');
        return;
      }

      setAccountCreated();
      onNext();
    } catch {
      setErrorMessage('Er ging iets mis. Probeer het opnieuw.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="sf-card mx-auto max-w-[28rem] p-[2rem]">
      <div className="mb-[1.5rem] flex flex-col items-center text-center">
        <div className="mb-[0.75rem] flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          <Zap className="h-[1.5rem] w-[1.5rem] text-[var(--brand-primary)]" />
        </div>
        <h1 className="sf-heading text-[1.5rem]">Maak je account aan</h1>
        <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
          Even je gegevens invullen, dan gaan we je bedrijf leren kennen.
        </p>
      </div>

      <div className="space-y-[0.75rem]">
        <div>
          <label className="sf-label mb-[0.25rem] block text-[0.75rem]">Naam</label>
          <Input
            placeholder="Je naam"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            disabled={isLoading}
          />
        </div>
        <div>
          <label className="sf-label mb-[0.25rem] block text-[0.75rem]">E-mail</label>
          <Input
            type="email"
            placeholder="email@bedrijf.nl"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            disabled={isLoading}
          />
        </div>
        <div>
          <label className="sf-label mb-[0.25rem] block text-[0.75rem]">Wachtwoord</label>
          <Input
            type="password"
            placeholder="Minimaal 8 tekens"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            disabled={isLoading}
          />
        </div>

        {errorMessage && (
          <div className="rounded-[0.375rem] border border-red-200 bg-red-50 px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-red-700">
            {errorMessage}
          </div>
        )}

        <Button
          className="w-full gap-[0.5rem]"
          onClick={handleSubmit}
          disabled={isLoading || !formData.name || !formData.email || formData.password.length < 8}
        >
          {isLoading ? 'Bezig...' : 'Account aanmaken'}
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>

        <p className="flex items-center justify-center gap-[0.375rem] text-[0.75rem] text-zinc-400">
          <Shield className="h-[0.75rem] w-[0.75rem]" />
          Je gegevens blijven lokaal op je eigen server
        </p>
      </div>
    </div>
  );
}
