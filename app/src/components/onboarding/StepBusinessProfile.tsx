'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { WizardNavigation } from './WizardNavigation';
import { BRANCH_OPTIONS } from '@/lib/branch-templates';
import { Plus, X, Pencil, Check } from 'lucide-react';

function InlineField({
  label,
  value,
  onSave,
  tooltip,
}: {
  label: string;
  value: string;
  onSave: (v: string) => void;
  tooltip?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const handleSave = () => {
    onSave(draft);
    setEditing(false);
  };

  return (
    <div className="flex items-start gap-[0.5rem] py-[0.5rem] border-b last:border-0">
      <span className="text-[0.8125rem] text-muted-foreground w-[7rem] shrink-0 pt-[0.125rem]" title={tooltip}>
        {label}
      </span>
      {editing ? (
        <div className="flex items-center gap-[0.375rem] flex-1">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="h-[1.75rem] text-[0.8125rem]"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') setEditing(false); }}
            autoFocus
          />
          <Button size="icon" variant="ghost" onClick={handleSave} className="h-[1.75rem] w-[1.75rem] shrink-0">
            <Check className="h-[0.875rem] w-[0.875rem] text-green-500" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-[0.375rem] flex-1 group">
          <span className="text-[0.8125rem] flex-1">{value || '—'}</span>
          <button
            onClick={() => { setDraft(value); setEditing(true); }}
            className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
          >
            <Pencil className="h-[0.75rem] w-[0.75rem] text-muted-foreground hover:text-foreground" />
          </button>
        </div>
      )}
    </div>
  );
}

function TagListField({
  label,
  items,
  onAdd,
  onRemove,
  placeholder,
}: {
  label: string;
  items: string[];
  onAdd: (v: string) => void;
  onRemove: (i: number) => void;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onAdd(trimmed);
      setDraft('');
    }
  };

  return (
    <div className="flex items-start gap-[0.5rem] py-[0.5rem] border-b last:border-0">
      <span className="text-[0.8125rem] text-muted-foreground w-[7rem] shrink-0 pt-[0.125rem]">
        {label}
      </span>
      <div className="flex-1 space-y-[0.5rem]">
        <div className="flex flex-wrap gap-[0.375rem]">
          {items.map((item, i) => (
            <Badge key={i} variant="secondary" className="gap-[0.25rem] text-[0.75rem]">
              {item}
              <button onClick={() => onRemove(i)} className="hover:text-destructive transition-colors">
                <X className="h-[0.625rem] w-[0.625rem]" />
              </button>
            </Badge>
          ))}
        </div>
        <div className="flex items-center gap-[0.375rem]">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            className="h-[1.75rem] text-[0.8125rem]"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(); } }}
          />
          <Button size="icon" variant="ghost" onClick={handleAdd} className="h-[1.75rem] w-[1.75rem] shrink-0">
            <Plus className="h-[0.875rem] w-[0.875rem]" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function StepBusinessProfile() {
  const { businessProfile, updateBusinessProfileField, setStep } = useOnboardingStore();

  if (!businessProfile) return null;

  const handleAddDienst = (v: string) => {
    updateBusinessProfileField('diensten', [...businessProfile.diensten, v]);
  };
  const handleRemoveDienst = (i: number) => {
    updateBusinessProfileField('diensten', businessProfile.diensten.filter((_, idx) => idx !== i));
  };

  const handleAddKernwaarde = (v: string) => {
    updateBusinessProfileField('kernwaarden', [...businessProfile.kernwaarden, v]);
  };
  const handleRemoveKernwaarde = (i: number) => {
    updateBusinessProfileField('kernwaarden', businessProfile.kernwaarden.filter((_, idx) => idx !== i));
  };

  return (
    <div className="flex flex-col gap-[0.75rem] h-full">
      <div className="text-[0.875rem] text-muted-foreground">
        Dit hebben we gevonden over je bedrijf. Pas aan wat niet klopt.
      </div>

      <div className="flex-1 overflow-auto rounded-md border px-[0.75rem]">
        {/* Naam */}
        <InlineField
          label="Naam"
          value={businessProfile.naam}
          onSave={(v) => updateBusinessProfileField('naam', v)}
        />

        {/* Branche */}
        <div className="flex items-start gap-[0.5rem] py-[0.5rem] border-b">
          <span className="text-[0.8125rem] text-muted-foreground w-[7rem] shrink-0 pt-[0.125rem]">
            Branche
          </span>
          <Select
            value={businessProfile.branche}
            onValueChange={(v) => updateBusinessProfileField('branche', v)}
          >
            <SelectTrigger className="h-[1.75rem] text-[0.8125rem] flex-1">
              <SelectValue placeholder="Kies branche..." />
            </SelectTrigger>
            <SelectContent>
              {BRANCH_OPTIONS.map((opt) => (
                <SelectItem key={opt} value={opt} className="text-[0.8125rem]">
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Diensten */}
        <TagListField
          label="Diensten"
          items={businessProfile.diensten}
          onAdd={handleAddDienst}
          onRemove={handleRemoveDienst}
          placeholder="Dienst toevoegen..."
        />

        {/* Regio */}
        <InlineField
          label="Regio"
          value={businessProfile.regio}
          onSave={(v) => updateBusinessProfileField('regio', v)}
        />

        {/* Doelgroep */}
        <InlineField
          label="Doelgroep"
          value={businessProfile.doelgroep}
          onSave={(v) => updateBusinessProfileField('doelgroep', v)}
          tooltip="Wie zijn je klanten?"
        />

        {/* Hoe communiceer je */}
        <InlineField
          label="Hoe communiceer je"
          value={businessProfile.communicatiestijl}
          onSave={(v) => updateBusinessProfileField('communicatiestijl', v)}
          tooltip="Hoe praat je met je klanten? (bijv. formeel, informeel, speels)"
        />

        {/* Aantal medewerkers */}
        <div className="flex items-start gap-[0.5rem] py-[0.5rem] border-b last:border-0">
          <span className="text-[0.8125rem] text-muted-foreground w-[7rem] shrink-0 pt-[0.125rem]">
            Medewerkers
          </span>
          <span className="text-[0.8125rem] flex-1">
            {businessProfile.aantalMedewerkers
              ? `${businessProfile.aantalMedewerkers} medewerkers`
              : <span className="text-muted-foreground">Onbekend</span>}
          </span>
        </div>

        {/* Kernwaarden */}
        <TagListField
          label="Kernwaarden"
          items={businessProfile.kernwaarden}
          onAdd={handleAddKernwaarde}
          onRemove={handleRemoveKernwaarde}
          placeholder="Waarde toevoegen..."
        />
      </div>

      <WizardNavigation
        onPrevious={() => setStep(3)}
        onNext={() => setStep(5)}
        nextLabel="Doorgaan"
      />
    </div>
  );
}
