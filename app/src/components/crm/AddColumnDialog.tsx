'use client';

/**
 * AddColumnDialog — picks an attribute type, configures its options,
 * and creates a new custom CrmAttribute for the current objectType.
 *
 * The dialog has three sections:
 *   1. Basic info (name + description)
 *   2. Type picker — grid of all 14 attribute types
 *   3. Type-specific options editor:
 *      - select / multi_select / status : list of {label, color} choices
 *      - rating : max star count (default 5)
 *      - currency : currency code (default EUR)
 *      - record : target object type
 *      - everything else : no extra config
 */

import React, { useState } from 'react';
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
import {
  Calendar,
  CheckSquare,
  DollarSign,
  Hash,
  Link2,
  List,
  MapPin,
  Phone,
  Plus,
  Star,
  Tag,
  Trash2,
  Type,
  User as UserIcon,
  Users as UsersIcon,
  Clock,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { defaultIconForType } from '@/lib/crm/attribute-icons';
import { IconPicker } from './IconPicker';

type AttrTypeId =
  | 'text'
  | 'number'
  | 'checkbox'
  | 'date'
  | 'rating'
  | 'timestamp'
  | 'select'
  | 'multi_select'
  | 'currency'
  | 'record'
  | 'user'
  | 'status'
  | 'location'
  | 'phone_number'
  | 'url';

type AttrType = {
  id: AttrTypeId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
};

const ATTR_TYPES: AttrType[] = [
  { id: 'text',         label: 'Tekst',        icon: Type,        description: 'Vrije tekst' },
  { id: 'number',       label: 'Nummer',       icon: Hash,        description: 'Hele of decimale getallen' },
  { id: 'currency',     label: 'Bedrag',       icon: DollarSign,  description: 'Geldbedragen met valuta' },
  { id: 'checkbox',     label: 'Checkbox',     icon: CheckSquare, description: 'Ja of nee waarde' },
  { id: 'date',         label: 'Datum',        icon: Calendar,    description: 'Alleen datum, geen tijd' },
  { id: 'timestamp',    label: 'Tijdstempel',  icon: Clock,       description: 'Datum en tijd' },
  { id: 'rating',       label: 'Rating',       icon: Star,        description: 'Sterren beoordeling' },
  { id: 'select',       label: 'Selecteren',   icon: List,        description: 'Eén optie uit een lijst' },
  { id: 'multi_select', label: 'Multi-select', icon: Tag,         description: 'Meerdere tags uit een lijst' },
  { id: 'status',       label: 'Status',       icon: Zap,         description: 'Gekleurde status pill' },
  { id: 'record',       label: 'Relatie',      icon: UsersIcon,   description: 'Koppeling naar ander record' },
  { id: 'user',         label: 'Gebruiker',    icon: UserIcon,    description: 'Toewijzing aan een gebruiker' },
  { id: 'location',     label: 'Locatie',      icon: MapPin,      description: 'Adres of plaats' },
  { id: 'phone_number', label: 'Telefoon',     icon: Phone,       description: 'Telefoonnummer' },
  { id: 'url',          label: 'URL',          icon: Link2,       description: 'Webadres' },
];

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
  return label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32)
    || `opt_${Math.random().toString(36).slice(2, 7)}`;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  objectType: 'company' | 'person' | 'deal';
  onCreated: (attrId: string) => void;
}

export function AddColumnDialog({ open, onOpenChange, objectType, onCreated }: Props) {
  const [name, setName] = useState('');
  const [type, setType] = useState<AttrTypeId>('text');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<string>(defaultIconForType('text'));
  const [iconTouched, setIconTouched] = useState(false);

  // Type-specific options state
  const [choices, setChoices] = useState<Choice[]>([]);
  const [newChoice, setNewChoice] = useState('');
  const [ratingMax, setRatingMax] = useState(5);
  const [currencyCode, setCurrencyCode] = useState('EUR');
  const [targetObject, setTargetObject] = useState<'company' | 'person' | 'deal'>('company');

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the user picks a different type, switch the icon to the default
  // for that type — unless they have explicitly customised it already.
  function pickType(next: AttrTypeId) {
    setType(next);
    if (!iconTouched) setIcon(defaultIconForType(next));
  }

  const needsChoices = type === 'select' || type === 'multi_select' || type === 'status';
  const needsRatingMax = type === 'rating';
  const needsCurrency = type === 'currency';
  const needsRecord = type === 'record';

  function resetForm() {
    setName('');
    setDescription('');
    setType('text');
    setIcon(defaultIconForType('text'));
    setIconTouched(false);
    setChoices([]);
    setNewChoice('');
    setRatingMax(5);
    setCurrencyCode('EUR');
    setTargetObject('company');
    setError(null);
  }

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
    if (!name.trim()) {
      setError('Naam is verplicht.');
      return;
    }
    if (needsChoices && choices.length === 0) {
      setError('Voeg minstens één optie toe.');
      return;
    }

    // Build type-specific options JSON
    let options: Record<string, unknown> | null = null;
    if (needsChoices) options = { choices };
    else if (needsRatingMax) options = { max: ratingMax };
    else if (needsCurrency) options = { code: currencyCode };
    else if (needsRecord) options = { targetObject };

    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/crm/attributes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objectType,
          name: name.trim(),
          type,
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
      onCreated(body.id);
      onOpenChange(false);
      resetForm();
    } finally {
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) resetForm(); }}>
      <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Kolom toevoegen</DialogTitle>
          <DialogDescription>
            Maak een nieuw attribuut aan. AI-autofill kan je later per kolom instellen.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-[0.875rem]">
          <div>
            <label className="text-[0.75rem] text-gray-primary">Kolom naam</label>
            <div className="flex items-center gap-[0.5rem]">
              <IconPicker
                value={icon}
                onChange={(slug) => {
                  setIcon(slug);
                  setIconTouched(true);
                }}
              />
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="bv. Industrie"
                autoFocus
                className="flex-1"
              />
            </div>
          </div>
          <div>
            <label className="text-[0.75rem] text-gray-primary">Type</label>
            <div className="grid grid-cols-3 gap-[0.375rem] max-h-[14rem] overflow-y-auto pr-[0.125rem]">
              {ATTR_TYPES.map((t) => {
                const Icon = t.icon;
                const active = type === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => pickType(t.id)}
                    className={cn(
                      'border rounded-md px-[0.625rem] py-[0.5rem] text-left text-[0.75rem] flex items-start gap-[0.5rem] transition-colors',
                      active
                        ? 'border-primary bg-[#f6f5fd] text-[#212b36]'
                        : 'border-gray-third hover:border-primary text-[#212b36]'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-[0.875rem] w-[0.875rem] mt-[0.0625rem] shrink-0',
                        active ? 'text-primary' : 'text-gray-primary'
                      )}
                    />
                    <span className="flex flex-col">
                      <span className="font-medium">{t.label}</span>
                      <span className="text-[0.6875rem] text-gray-primary">{t.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Type-specific options ------------------------------------ */}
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
                onChange={(e) => setRatingMax(Math.max(3, Math.min(10, Number(e.target.value) || 5)))}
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
          <Button onClick={submit} disabled={creating}>
            {creating ? 'Aanmaken…' : 'Aanmaken'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
