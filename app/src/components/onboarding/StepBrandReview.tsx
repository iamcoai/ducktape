'use client';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardNavigation } from './WizardNavigation';
import { Palette, Building2 } from 'lucide-react';

export function StepBrandReview() {
  const { branding, updateBranding, setStep } = useOnboardingStore();

  if (!branding) return null;

  return (
    <div className="flex flex-col gap-[1rem] h-full">
      <div className="flex items-center gap-[0.5rem] text-[0.875rem] text-muted-foreground">
        <Palette className="h-[1rem] w-[1rem]" />
        Controleer en pas de branding aan voordat je verdergaat.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[1rem] flex-1 overflow-auto">
        {/* Company Name */}
        <div className="space-y-[0.375rem] sm:col-span-2">
          <label className="text-[0.8125rem] font-medium flex items-center gap-[0.375rem]">
            <Building2 className="h-[0.875rem] w-[0.875rem]" />
            Bedrijfsnaam
          </label>
          <Input
            value={branding.companyName}
            onChange={(e) => updateBranding({ companyName: e.target.value })}
          />
        </div>

        {/* Logo preview */}
        {branding.logo && (
          <div className="space-y-[0.375rem] sm:col-span-2">
            <label className="text-[0.8125rem] font-medium">Logo</label>
            <div className="flex items-center gap-[1rem]">
              <div className="h-[3rem] w-[3rem] rounded-md border bg-white flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={branding.logo} alt="Logo" className="max-h-full max-w-full object-contain" />
              </div>
              {branding.logos.length > 1 && (
                <div className="flex gap-[0.5rem]">
                  {branding.logos.slice(0, 5).map((logoUrl, i) => (
                    <button
                      key={i}
                      onClick={() => updateBranding({ logo: logoUrl })}
                      className={`h-[2.5rem] w-[2.5rem] rounded-md border bg-white flex items-center justify-center overflow-hidden transition-all ${
                        branding.logo === logoUrl ? 'ring-[0.125rem] ring-primary' : 'hover:ring-[0.125rem] hover:ring-muted-foreground'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={logoUrl} alt={`Logo ${i + 1}`} className="max-h-full max-w-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Primary Color */}
        <div className="space-y-[0.375rem]">
          <label className="text-[0.8125rem] font-medium">Hoofdkleur</label>
          <div className="flex items-center gap-[0.5rem]">
            <input
              type="color"
              value={branding.primaryColor}
              onChange={(e) => updateBranding({ primaryColor: e.target.value })}
              className="h-[2.25rem] w-[2.25rem] rounded-md border cursor-pointer"
            />
            <Input
              value={branding.primaryColor}
              onChange={(e) => updateBranding({ primaryColor: e.target.value })}
              className="font-mono text-[0.8125rem]"
            />
          </div>
        </div>

        {/* Secondary Color */}
        <div className="space-y-[0.375rem]">
          <label className="text-[0.8125rem] font-medium">Accentkleur</label>
          <div className="flex items-center gap-[0.5rem]">
            <input
              type="color"
              value={branding.secondaryColor}
              onChange={(e) => updateBranding({ secondaryColor: e.target.value })}
              className="h-[2.25rem] w-[2.25rem] rounded-md border cursor-pointer"
            />
            <Input
              value={branding.secondaryColor}
              onChange={(e) => updateBranding({ secondaryColor: e.target.value })}
              className="font-mono text-[0.8125rem]"
            />
          </div>
        </div>

        {/* Color preview */}
        <div className="sm:col-span-2 flex gap-[0.5rem]">
          <div
            className="h-[2rem] flex-1 rounded-md"
            style={{ backgroundColor: branding.primaryColor }}
          />
          <div
            className="h-[2rem] flex-1 rounded-md"
            style={{ backgroundColor: branding.secondaryColor }}
          />
        </div>

        {/* Tone of Voice */}
        <div className="space-y-[0.375rem] sm:col-span-2">
          <label className="text-[0.8125rem] font-medium">Communicatiestijl</label>
          <Textarea
            value={branding.toneOfVoice}
            onChange={(e) => updateBranding({ toneOfVoice: e.target.value })}
            rows={3}
            className="text-[0.8125rem]"
          />
        </div>
      </div>

      <WizardNavigation
        onPrevious={() => setStep(4)}
        onNext={() => setStep(6)}
        nextLabel="Werkruimte inrichten"
      />
    </div>
  );
}
