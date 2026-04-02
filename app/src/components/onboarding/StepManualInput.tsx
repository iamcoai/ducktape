'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { BRANCH_OPTIONS } from '@/lib/branch-templates';
import { Building2, ChevronRight } from 'lucide-react';

const EMPLOYEE_OPTIONS = ['1-5', '5-10', '10-25', '25-50', '50+'] as const;
const STYLE_OPTIONS = ['Formeel', 'Informeel', 'Speels', 'Zakelijk'] as const;

export function StepManualInput() {
  const { setStep, setInputMethod, setManualInput } = useOnboardingStore();

  const [companyName, setCompanyName] = useState('');
  const [branch, setBranch] = useState('');
  const [services, setServices] = useState('');
  const [region, setRegion] = useState('');
  const [employeeCount, setEmployeeCount] = useState('');
  const [communicationStyle, setCommunicationStyle] = useState('');
  const [uniqueness, setUniqueness] = useState('');

  const isValid = companyName.trim() && branch && services.trim() && region.trim() && employeeCount && communicationStyle;

  const handleSubmit = () => {
    if (!isValid) return;
    setManualInput({
      companyName: companyName.trim(),
      branch,
      services: services.trim(),
      region: region.trim(),
      employeeCount: employeeCount as '1-5' | '5-10' | '10-25' | '25-50' | '50+',
      communicationStyle: communicationStyle as 'Formeel' | 'Informeel' | 'Speels' | 'Zakelijk',
      uniqueness: uniqueness.trim(),
    });
    setStep(3);
  };

  return (
    <div className="flex flex-col gap-[1rem] h-full overflow-auto">
      <div className="flex items-center gap-[0.5rem] text-[0.875rem] text-muted-foreground">
        <Building2 className="h-[1rem] w-[1rem] shrink-0" />
        Vertel ons over je bedrijf. We richten je werkruimte in op basis van jouw informatie.
      </div>

      <div className="grid grid-cols-1 gap-[0.875rem] flex-1">
        {/* Bedrijfsnaam */}
        <div className="space-y-[0.375rem]">
          <label className="text-[0.8125rem] font-medium">
            Bedrijfsnaam <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder="Bijvoorbeeld: Van der Berg Installatietechniek"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </div>

        {/* Branche + Regio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.875rem]">
          <div className="space-y-[0.375rem]">
            <label className="text-[0.8125rem] font-medium">
              Branche <span className="text-destructive">*</span>
            </label>
            <Select value={branch} onValueChange={setBranch}>
              <SelectTrigger>
                <SelectValue placeholder="Kies je branche" />
              </SelectTrigger>
              <SelectContent>
                {BRANCH_OPTIONS.map((b) => (
                  <SelectItem key={b} value={b}>{b}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-[0.375rem]">
            <label className="text-[0.8125rem] font-medium">
              Regio / werkgebied <span className="text-destructive">*</span>
            </label>
            <Input
              placeholder="Bijvoorbeeld: Zuid-Holland"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
            />
          </div>
        </div>

        {/* Diensten */}
        <div className="space-y-[0.375rem]">
          <label className="text-[0.8125rem] font-medium">
            Wat doe je? <span className="text-destructive">*</span>
          </label>
          <Textarea
            placeholder="Bijvoorbeeld: Wij installeren CV-ketels en warmtepompen bij particulieren en woningcorporaties."
            value={services}
            onChange={(e) => setServices(e.target.value)}
            className="resize-none"
            rows={3}
          />
        </div>

        {/* Medewerkers + Stijl */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[0.875rem]">
          <div className="space-y-[0.375rem]">
            <label className="text-[0.8125rem] font-medium">
              Hoeveel mensen werken er? <span className="text-destructive">*</span>
            </label>
            <Select value={employeeCount} onValueChange={setEmployeeCount}>
              <SelectTrigger>
                <SelectValue placeholder="Kies een aantal" />
              </SelectTrigger>
              <SelectContent>
                {EMPLOYEE_OPTIONS.map((opt) => (
                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-[0.375rem]">
            <label className="text-[0.8125rem] font-medium">
              Hoe praat je met klanten? <span className="text-destructive">*</span>
            </label>
            <Select value={communicationStyle} onValueChange={setCommunicationStyle}>
              <SelectTrigger>
                <SelectValue placeholder="Kies een stijl" />
              </SelectTrigger>
              <SelectContent>
                {STYLE_OPTIONS.map((s) => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Uniek */}
        <div className="space-y-[0.375rem]">
          <label className="text-[0.8125rem] font-medium">
            Wat maakt je bedrijf uniek?{' '}
            <span className="text-muted-foreground font-normal">(optioneel)</span>
          </label>
          <Textarea
            placeholder="Bijvoorbeeld: We werken altijd op de dag zelf, zonder wachttijden."
            value={uniqueness}
            onChange={(e) => setUniqueness(e.target.value)}
            className="resize-none"
            rows={2}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-[1rem] border-t mt-auto">
        <button
          type="button"
          onClick={() => setInputMethod('website')}
          className="text-[0.8125rem] text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Ik heb wel een website
        </button>
        <Button onClick={handleSubmit} disabled={!isValid} className="gap-[0.375rem]">
          Doorgaan
          <ChevronRight className="h-[1rem] w-[1rem]" />
        </Button>
      </div>
    </div>
  );
}
