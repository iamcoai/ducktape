'use client';

import { useState } from 'react';
import { ArrowRight, Globe, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSetupStore } from '@/lib/stores/setup-store';

export function StepUrl({ onNext }: { onNext: () => void }) {
  const { setWebsiteUrl, setInputMethod } = useSetupStore();
  const [url, setUrl] = useState('');

  const handleContinue = () => {
    const trimmed = url.trim();
    if (trimmed) {
      // Normalize URL
      const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
      setWebsiteUrl(normalized);
      setInputMethod('website');
    }
    onNext();
  };

  const handleManual = () => {
    setWebsiteUrl(null);
    setInputMethod('manual');
    onNext();
  };

  return (
    <div className="sf-card mx-auto max-w-[28rem] p-[2rem]">
      <div className="mb-[1.5rem] flex flex-col items-center text-center">
        <div className="mb-[0.75rem] flex h-[3rem] w-[3rem] items-center justify-center rounded-full bg-[var(--brand-primary-15)]">
          <Globe className="h-[1.5rem] w-[1.5rem] text-[var(--brand-primary)]" />
        </div>
        <h1 className="sf-heading text-[1.5rem]">Wat is je website?</h1>
        <p className="mt-[0.25rem] text-[0.875rem] text-zinc-500">
          We gebruiken je website om je bedrijf te leren kennen. Je AI team analyseert de content, branding en structuur.
        </p>
      </div>

      <div className="space-y-[0.75rem]">
        <Input
          placeholder="www.jouwbedrijf.nl"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && url.trim() && handleContinue()}
          className="text-center text-[1rem]"
          autoFocus
        />

        <Button
          className="w-full gap-[0.5rem]"
          onClick={handleContinue}
          disabled={!url.trim()}
        >
          Verder
          <ArrowRight className="h-[0.875rem] w-[0.875rem]" />
        </Button>

        <div className="relative flex items-center py-[0.5rem]">
          <div className="flex-1 border-t border-zinc-200" />
          <span className="px-[0.75rem] text-[0.75rem] text-zinc-400">of</span>
          <div className="flex-1 border-t border-zinc-200" />
        </div>

        <button
          type="button"
          onClick={handleManual}
          className="flex w-full items-center justify-center gap-[0.5rem] rounded-[0.375rem] border border-zinc-200 py-[0.625rem] text-[0.8125rem] text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900"
        >
          <FileText className="h-[0.875rem] w-[0.875rem]" />
          Geen website? Start handmatig
        </button>
      </div>
    </div>
  );
}
