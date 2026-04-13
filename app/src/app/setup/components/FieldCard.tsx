'use client';

/**
 * Single editable field card for the specialist analysis step.
 * Renders different editors based on field type: text, textarea, select,
 * chips, ordered-list, number, currency.
 *
 * Each field has an AI suggestion (from the specialist) and can be
 * accepted as-is or edited by the user.
 */

import { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { FieldDef } from '@/lib/onboarding/specialist-prompts';

interface FieldCardProps {
  field: FieldDef;
  value: unknown;
  aiSuggestion?: unknown;
  onAccept: (value: unknown) => void;
  onChange: (value: unknown) => void;
  characterColor: string;
  accepted?: boolean;
}

export function FieldCard({
  field,
  value,
  aiSuggestion,
  onAccept,
  onChange,
  characterColor,
  accepted = false,
}: FieldCardProps) {
  const [editing, setEditing] = useState(false);
  const [localValue, setLocalValue] = useState<unknown>(value ?? aiSuggestion ?? '');

  const displayValue = value ?? aiSuggestion;
  const hasValue = displayValue !== undefined && displayValue !== null && displayValue !== '';

  function handleAccept() {
    const val = localValue || aiSuggestion;
    onAccept(val);
    setEditing(false);
  }

  function handleSaveEdit() {
    onChange(localValue);
    setEditing(false);
  }

  return (
    <div
      className={`sf-card p-[0.875rem] transition ${accepted ? 'border-emerald-200' : ''}`}
      style={{ borderTopColor: accepted ? '#10b981' : characterColor }}
    >
      {/* Header */}
      <div className="mb-[0.5rem] flex items-center justify-between">
        <label className="sf-label text-[0.6875rem]">
          {field.label}
          {field.required && <span className="ml-[0.25rem] text-red-400">*</span>}
        </label>
        {accepted && (
          <span className="flex items-center gap-[0.25rem] text-[0.625rem] text-emerald-600">
            <Check className="h-[0.625rem] w-[0.625rem]" />
            Geaccepteerd
          </span>
        )}
      </div>

      {/* Display mode */}
      {!editing && (
        <>
          <div className="min-h-[1.5rem] text-[0.875rem] text-zinc-800">
            {hasValue ? renderDisplayValue(field, displayValue) : (
              <span className="italic text-zinc-400">
                {field.placeholder || 'Nog niet ingevuld'}
              </span>
            )}
          </div>

          {/* Action buttons */}
          {!accepted && hasValue && (
            <div className="mt-[0.5rem] flex gap-[0.375rem]">
              <Button
                size="sm"
                variant="outline"
                className="h-[1.75rem] gap-[0.25rem] text-[0.6875rem]"
                onClick={handleAccept}
              >
                <Check className="h-[0.625rem] w-[0.625rem]" />
                Accepteren
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-[1.75rem] gap-[0.25rem] text-[0.6875rem]"
                onClick={() => setEditing(true)}
              >
                <Pencil className="h-[0.625rem] w-[0.625rem]" />
                Aanpassen
              </Button>
            </div>
          )}
          {!accepted && !hasValue && (
            <Button
              size="sm"
              variant="ghost"
              className="mt-[0.5rem] h-[1.75rem] gap-[0.25rem] text-[0.6875rem]"
              onClick={() => setEditing(true)}
            >
              <Pencil className="h-[0.625rem] w-[0.625rem]" />
              Invullen
            </Button>
          )}
        </>
      )}

      {/* Edit mode */}
      {editing && (
        <div className="space-y-[0.375rem]">
          {renderEditor(field, localValue, setLocalValue)}
          <div className="flex gap-[0.375rem]">
            <Button
              size="sm"
              className="h-[1.75rem] gap-[0.25rem] text-[0.6875rem]"
              onClick={handleSaveEdit}
            >
              <Check className="h-[0.625rem] w-[0.625rem]" />
              Opslaan
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-[1.75rem] gap-[0.25rem] text-[0.6875rem]"
              onClick={() => { setEditing(false); setLocalValue(value ?? aiSuggestion ?? ''); }}
            >
              <X className="h-[0.625rem] w-[0.625rem]" />
              Annuleren
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================
   Display Renderers
   ================================================================ */

function renderDisplayValue(field: FieldDef, value: unknown): React.ReactNode {
  if (field.type === 'chips' && Array.isArray(value)) {
    return (
      <div className="flex flex-wrap gap-[0.25rem]">
        {(value as string[]).map((chip) => (
          <span
            key={chip}
            className="rounded-full border border-zinc-200 bg-zinc-50 px-[0.5rem] py-[0.125rem] text-[0.75rem]"
          >
            {chip}
          </span>
        ))}
      </div>
    );
  }

  if (field.type === 'ordered-list' && Array.isArray(value)) {
    return (
      <ol className="list-inside list-decimal space-y-[0.125rem] text-[0.8125rem]">
        {(value as string[]).map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    );
  }

  if (field.type === 'currency') {
    return `€ ${Number(value).toLocaleString('nl-NL')}`;
  }

  if (field.type === 'number') {
    return `${value}`;
  }

  return String(value);
}

/* ================================================================
   Editor Renderers
   ================================================================ */

function renderEditor(
  field: FieldDef,
  value: unknown,
  setValue: (v: unknown) => void,
): React.ReactNode {
  switch (field.type) {
    case 'text':
      return (
        <Input
          value={String(value || '')}
          onChange={(e) => setValue(e.target.value)}
          placeholder={field.placeholder}
          autoFocus
        />
      );

    case 'textarea':
      return (
        <textarea
          value={String(value || '')}
          onChange={(e) => setValue(e.target.value)}
          placeholder={field.placeholder}
          rows={3}
          className="w-full rounded-[0.375rem] border border-zinc-200 px-[0.75rem] py-[0.5rem] text-[0.875rem] focus:border-zinc-400 focus:outline-none"
          autoFocus
        />
      );

    case 'select':
      return (
        <select
          value={String(value || '')}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-[0.375rem] border border-zinc-200 px-[0.75rem] py-[0.5rem] text-[0.875rem] focus:border-zinc-400 focus:outline-none"
        >
          <option value="">Selecteer...</option>
          {field.options?.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      );

    case 'number':
      return (
        <Input
          type="number"
          value={String(value || '')}
          onChange={(e) => setValue(Number(e.target.value))}
          placeholder={field.placeholder}
          autoFocus
        />
      );

    case 'currency':
      return (
        <div className="flex items-center gap-[0.375rem]">
          <span className="text-[0.875rem] text-zinc-500">€</span>
          <Input
            type="number"
            value={String(value || '')}
            onChange={(e) => setValue(Number(e.target.value))}
            placeholder="0"
            autoFocus
          />
        </div>
      );

    case 'chips':
      return <ChipEditor value={value} onChange={setValue} placeholder={field.placeholder} />;

    case 'ordered-list':
      return <OrderedListEditor value={value} onChange={setValue} />;

    default:
      return (
        <Input
          value={String(value || '')}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      );
  }
}

/* ================================================================
   Chip Editor
   ================================================================ */

function ChipEditor({
  value,
  onChange,
  placeholder,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  placeholder?: string;
}) {
  const chips = Array.isArray(value) ? (value as string[]) : [];
  const [input, setInput] = useState('');

  function addChip() {
    const trimmed = input.trim();
    if (trimmed && !chips.includes(trimmed)) {
      onChange([...chips, trimmed]);
    }
    setInput('');
  }

  function removeChip(chip: string) {
    onChange(chips.filter((c) => c !== chip));
  }

  return (
    <div>
      <div className="mb-[0.375rem] flex flex-wrap gap-[0.25rem]">
        {chips.map((chip) => (
          <span
            key={chip}
            className="flex items-center gap-[0.25rem] rounded-full border border-zinc-200 bg-zinc-50 px-[0.5rem] py-[0.125rem] text-[0.75rem]"
          >
            {chip}
            <button type="button" onClick={() => removeChip(chip)} className="text-zinc-400 hover:text-zinc-700">
              <X className="h-[0.5rem] w-[0.5rem]" />
            </button>
          </span>
        ))}
      </div>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addChip(); } }}
        placeholder={placeholder || 'Type en druk Enter'}
        autoFocus={chips.length === 0}
      />
    </div>
  );
}

/* ================================================================
   Ordered List Editor
   ================================================================ */

function OrderedListEditor({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const items = Array.isArray(value) ? (value as string[]) : [];
  const [input, setInput] = useState('');

  function addItem() {
    const trimmed = input.trim();
    if (trimmed) {
      onChange([...items, trimmed]);
      setInput('');
    }
  }

  function removeItem(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  return (
    <div>
      <ol className="mb-[0.375rem] list-inside list-decimal space-y-[0.25rem]">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-[0.375rem] text-[0.8125rem]">
            <span className="flex-1">{item}</span>
            <button type="button" onClick={() => removeItem(i)} className="text-zinc-400 hover:text-zinc-700">
              <X className="h-[0.625rem] w-[0.625rem]" />
            </button>
          </li>
        ))}
      </ol>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } }}
        placeholder="Voeg item toe en druk Enter"
      />
    </div>
  );
}
