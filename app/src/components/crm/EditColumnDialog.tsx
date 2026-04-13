'use client';

/**
 * EditColumnDialog — edit an existing CrmAttribute. The attribute type
 * is locked after creation (changing the type would invalidate stored
 * values), but every other field is editable: name, description,
 * type-specific options (choices for select/multi_select/status, max
 * for rating, currency code, target object).
 *
 * Submits via PATCH /api/crm/attributes/[id].
 */

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { defaultIconForType } from '@/lib/crm/attribute-icons';
import { IconPicker } from './IconPicker';
import type { AttributeDef } from './SpreadsheetTable';

const DEFAULT_COLORS = [
  '#3c85ee',
  '#10b981',
  '#f59e0b',
  '#a855f7',
  '#ef4444',
  '#6b7280',
  '#0ea5e9',
  '#ec4899',
];

interface Choice {
  id: string;
  label: string;
  color: string;
}

function slugId(label: string): string {
  return (
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32) || `opt_${Math.random().toString(36).slice(2, 7)}`
  );
}

function parseOptions(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

const TYPE_LABELS: Record<string, string> = {
  text: 'Tekst',
  number: 'Nummer',
  currency: 'Bedrag',
  checkbox: 'Checkbox',
  date: 'Datum',
  timestamp: 'Tijdstempel',
  rating: 'Rating',
  select: 'Selecteren',
  multi_select: 'Multi-select',
  status: 'Status',
  record: 'Relatie',
  user: 'Gebruiker',
  location: 'Locatie',
  phone_number: 'Telefoon',
  url: 'URL',
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  attribute: AttributeDef | null;
  onSaved: () => void;
}

export function EditColumnDialog({ open, onOpenChange, attribute, onSaved }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<string>('type');
  const [choices, setChoices] = useState<Choice[]>([]);
  const [newChoice, setNewChoice] = useState('');
  const [ratingMax, setRatingMax] = useState(5);
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [targetObject, setTargetObject] = useState<'company' | 'person' | 'deal'>('company');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load attribute values whenever the dialog is opened with a new attribute
  useEffect(() => {
    if (!attribute || !open) return;
    setName(attribute.name);
    setDescription(attribute.description ?? '');
    setIcon(attribute.icon ?? defaultIconForType(attribute.type));
    setError(null);
    setNewChoice('');

    const opts = parseOptions(attribute.options);
    if (Array.isArray(opts.choices)) {
      setChoices(
        (opts.choices as Choice[]).map((c) => ({
          id: String(c.id ?? slugId(c.label ?? '')),
          label: String(c.label ?? ''),
          color: typeof c.color === 'string' ? c.color : '#6b7280',
        }))
      );
    } else {
      setChoices([]);
    }
    setRatingMax(typeof opts.max === 'number' ? opts.max : 5);
    setCurrencyCode(typeof opts.code === 'string' ? opts.code : 'EUR');
    setTargetObject(
      opts.targetObject === 'person' || opts.targetObject === 'deal'
        ? opts.targetObject
        : 'company'
    );
  }, [attribute, open]);

  if (!attribute) return null;

  const needsChoices =
    attribute.type === 'select' ||
    attribute.type === 'multi_select' ||
    attribute.type === 'status';
  const needsRatingMax = attribute.type === 'rating';
  const needsCurrency = attribute.type === 'currency';
  const needsRecord = attribute.type === 'record';

  function addChoice() {
    const label = newChoice.trim();
    if (!label) return;
    if (choices.some((c) => c.label.toLowerCase() === label.toLowerCase())) return;
    const color = DEFAULT_COLORS[choices.length % DEFAULT_COLORS.length];
    setChoices([...choices, { id: slugId(label), label, color }]);
    setNewChoice('');
  }

  function updateChoiceColor(id: string, color: string) {
    setChoices(choices.map((c) => (c.id === id ? { ...c, color } : c)));
  }

  function removeChoice(id: string) {
    setChoices(choices.filter((c) => c.id !== id));
  }

  async function submit() {
    if (!attribute) return;
    if (!name.trim()) {
      setError('Naam is verplicht.');
      return;
    }
    if (needsChoices && choices.length === 0) {
      setError('Voeg minstens één optie toe.');
      return;
    }

    let options: Record<string, unknown> | null = null;
    if (needsChoices) options = { choices };
    else if (needsRatingMax) options = { max: ratingMax };
    else if (needsCurrency) options = { code: currencyCode };
    else if (needsRecord) options = { targetObject };

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/crm/attributes/${attribute.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          icon,
          options,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? `HTTP ${res.status}`);
        return;
      }
      onSaved();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Kolom bewerken</DialogTitle>
          <DialogDescription>
            Pas de naam, beschrijving en opties van deze kolom aan. Het type
            kan niet worden gewijzigd.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-[0.875rem]">
          <div>
            <label className="text-[0.75rem] text-gray-primary">Kolom naam</label>
            <div className="flex items-center gap-[0.5rem]">
              <IconPicker value={icon} onChange={setIcon} />
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                className="flex-1"
              />
            </div>
          </div>

          <div>
            <label className="text-[0.75rem] text-gray-primary">Type</label>
            <div className="flex items-center gap-[0.5rem] px-[0.625rem] py-[0.5rem] rounded-md bg-[#f6f5fd] text-[0.8125rem] text-[#212b36]">
              <span className="font-medium">{TYPE_LABELS[attribute.type] ?? attribute.type}</span>
              <span className="text-[0.6875rem] text-gray-primary">vergrendeld</span>
            </div>
          </div>

          {needsChoices && (
            <div>
              <label className="text-[0.75rem] text-gray-primary">
                Opties ({choices.length})
              </label>
              <div className="border border-gray-third rounded-md p-[0.5rem] space-y-[0.375rem]">
                {choices.length === 0 && (
                  <p className="text-[0.75rem] text-gray-primary m-0">
                    Nog geen opties. Voeg er hieronder één toe.
                  </p>
                )}
                {choices.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-[0.5rem] p-[0.25rem] rounded-md hover:bg-[#f6f5fd]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const idx = DEFAULT_COLORS.indexOf(c.color);
                        const next = DEFAULT_COLORS[(idx + 1) % DEFAULT_COLORS.length];
                        updateChoiceColor(c.id, next);
                      }}
                      className="h-[1rem] w-[1rem] rounded-full border border-white shadow-sm"
                      style={{ background: c.color }}
                      title="Klik om kleur te wisselen"
                    />
                    <span
                      className="flex-1 inline-flex items-center px-[0.5rem] py-[0.0625rem] rounded-full text-[0.75rem] text-white font-medium"
                      style={{ background: c.color }}
                    >
                      {c.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeChoice(c.id)}
                      className="text-gray-primary hover:text-destructive"
                      aria-label={`Verwijder ${c.label}`}
                    >
                      <Trash2 className="h-[0.8125rem] w-[0.8125rem]" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-[0.375rem] pt-[0.25rem] border-t border-gray-third">
                  <Input
                    value={newChoice}
                    onChange={(e) => setNewChoice(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChoice();
                      }
                    }}
                    placeholder="Nieuwe optie..."
                    className="h-[2rem] text-[0.8125rem]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={addChoice}
                    disabled={!newChoice.trim()}
                    className="h-[2rem] text-[0.8125rem]"
                  >
                    <Plus className="h-[0.875rem] w-[0.875rem]" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {needsRatingMax && (
            <div>
              <label className="text-[0.75rem] text-gray-primary">Maximum sterren</label>
              <Input
                type="number"
                min={3}
                max={10}
                value={ratingMax}
                onChange={(e) =>
                  setRatingMax(Math.max(3, Math.min(10, Number(e.target.value) || 5)))
                }
              />
            </div>
          )}

          {needsCurrency && (
            <div>
              <label className="text-[0.75rem] text-gray-primary">Valuta code</label>
              <Input
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value.toUpperCase().slice(0, 3))}
                placeholder="EUR"
              />
            </div>
          )}

          {needsRecord && (
            <div>
              <label className="text-[0.75rem] text-gray-primary">Koppelen naar</label>
              <div className="flex gap-[0.25rem] p-[0.25rem] bg-[#f6f5fd] rounded-md">
                {(['company', 'person', 'deal'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setTargetObject(o)}
                    className={cn(
                      'flex-1 px-[0.625rem] py-[0.375rem] rounded text-[0.8125rem] font-medium transition-colors',
                      targetObject === o
                        ? 'bg-white text-primary shadow-sm'
                        : 'text-gray-primary hover:text-[#212b36]'
                    )}
                  >
                    {o === 'company' ? 'Bedrijf' : o === 'person' ? 'Persoon' : 'Deal'}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="text-[0.75rem] text-gray-primary">
              Beschrijving (optioneel)
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Wat betekent deze kolom?"
            />
          </div>
          {error && <div className="text-[0.75rem] text-destructive">{error}</div>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuleren
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Opslaan…' : 'Opslaan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
