'use client';

import { Globe, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

export function StepUrlInput() {
  const { url, setUrl, setStep, setInputMethod } = useOnboardingStore();

  const handleStart = () => {
    const domain = url.replace(/^https?:\/\//, '').trim();
    if (!domain) return;
    setUrl(`https://${domain}`);
    setStep(2);
  };

  return (
    <div className="flex flex-col items-center gap-[1.5rem] py-[1rem]">
      <div className="flex h-[3.5rem] w-[3.5rem] items-center justify-center rounded-full bg-primary/10">
        <Globe className="h-[1.75rem] w-[1.75rem] text-primary" />
      </div>

      <div className="text-center space-y-[0.5rem]">
        <h3 className="text-[1.125rem] font-semibold">Website Analyse</h3>
        <p className="text-[0.875rem] text-muted-foreground max-w-[24rem]">
          Voer je website URL in. We scannen alle pagina&apos;s en richten je
          werkruimte automatisch in.
        </p>
      </div>

      <div className="w-full max-w-[24rem] space-y-[1rem]">
        <div className="flex items-center border rounded-[var(--radius)] overflow-hidden">
          <span className="px-[0.75rem] text-[0.875rem] text-muted-foreground bg-muted h-full flex items-center border-r">
            https://
          </span>
          <input
            placeholder="voorbeeld.nl"
            value={url.replace(/^https?:\/\//, '')}
            onChange={(e) => setUrl(e.target.value.replace(/^https?:\/\//, ''))}
            onKeyDown={(e) => e.key === 'Enter' && handleStart()}
            className="flex-1 px-[0.75rem] py-[0.5rem] text-[0.875rem] bg-transparent outline-none"
          />
        </div>

        <Button onClick={handleStart} disabled={!url.trim()} className="w-full gap-[0.5rem]">
          <Sparkles className="h-[1rem] w-[1rem]" />
          Start Website Scan
        </Button>
      </div>

      <p className="text-[0.75rem] text-muted-foreground">
        Sitemap, robots.txt en alle interne links worden automatisch gevolgd.
      </p>

      <button
        type="button"
        onClick={() => setInputMethod('manual')}
        className="text-[0.8125rem] text-muted-foreground hover:text-foreground transition-colors"
      >
        Geen website? Vul je bedrijfsgegevens handmatig in →
      </button>
    </div>
  );
}
