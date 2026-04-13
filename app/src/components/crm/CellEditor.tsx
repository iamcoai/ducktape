'use client';

/**
 * Type-aware inline cell editors for the CRM SpreadsheetTable.
 *
 * Each attribute type has a dedicated editor:
 *   - text / location          : free text input
 *   - phone_number             : tel input
 *   - url                      : text input + clickable link in display
 *   - number                   : number input
 *   - currency                 : number input + currency-formatted display
 *   - date                     : date input
 *   - timestamp                : read-only relative date
 *   - checkbox                 : click to toggle (no edit mode)
 *   - rating                   : clickable stars (no separate edit mode)
 *   - select                   : dropdown of defined options, colored pill display
 *   - multi_select             : popover chip picker limited to defined options
 *   - status                   : dropdown of colored status options
 *   - user                     : dropdown of users from /api/admin/users (passed in)
 *   - record                   : Many2One picker into the target object type
 *
 * The parent passes onCommit to persist; this component is purely
 * presentational + locally-stateful for editing.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ExternalLink, Star, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Many2One, type Many2OneOption } from '@/components/ui/many2one';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type AttributeDef = {
  id: string;
  slug: string;
  name: string;
  type: string;
  isSystem: boolean;
  options: string | null;
  systemField?: string | null;
};

export type UserMini = {
  id: string;
  name: string | null;
  email: string;
};

export type Choice = { id: string; label: string; color: string };

export interface CellEditorProps {
  value: unknown;
  attribute: AttributeDef;
  users?: UserMini[];
  onCommit: (next: unknown) => void | Promise<void>;
}

function parseOptions(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function formatCurrency(n: number, code: string): string {
  return new Intl.NumberFormat('nl-NL', {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 0,
  }).format(n);
}

function formatDate(raw: unknown, withTime: boolean): string {
  if (!raw) return '';
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return '';
  return withTime
    ? d.toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })
    : d.toLocaleDateString('nl-NL', { year: 'numeric', month: 'short', day: 'numeric' });
}

const cellWrapperBase =
  'w-full h-full flex items-center px-[0.625rem] py-[0.375rem] text-[0.8125rem] text-[#212b36]';

/* ------------------------------------------------------------------ */
/*  Read-only / muted display                                          */
/* ------------------------------------------------------------------ */

function Empty() {
  return <span className="text-gray-primary">—</span>;
}

/* ------------------------------------------------------------------ */
/*  Text-style editors                                                 */
/* ------------------------------------------------------------------ */

function TextCell({
  value,
  onCommit,
  inputType = 'text',
  placeholder,
}: {
  value: unknown;
  onCommit: (v: string | null) => void | Promise<void>;
  inputType?: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value == null ? '' : String(value));
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVal(value == null ? '' : String(value));
  }, [value]);

  useEffect(() => {
    if (editing) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [editing]);

  const commit = async () => {
    setEditing(false);
    await onCommit(val.trim() === '' ? null : val);
  };

  return (
    <div
      className={cn(cellWrapperBase, 'cursor-text')}
      onClick={(e) => {
        e.stopPropagation();
        if (!editing) setEditing(true);
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === 'F2') && !editing) {
          e.preventDefault();
          setEditing(true);
        }
      }}
      tabIndex={0}
    >
      {editing ? (
        <input
          ref={ref}
          type={inputType}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') {
              setEditing(false);
              setVal(value == null ? '' : String(value));
            }
          }}
          placeholder={placeholder}
          className="w-full bg-white border border-primary rounded-sm px-[0.375rem] py-[0.25rem] text-[0.8125rem] outline-none ring-2 ring-primary/20"
          onClick={(e) => e.stopPropagation()}
        />
      ) : value == null || value === '' ? (
        <Empty />
      ) : (
        <span className="truncate block">{String(value)}</span>
      )}
    </div>
  );
}

function NumberCell({
  value,
  onCommit,
  prefix,
  formatter,
}: {
  value: unknown;
  onCommit: (v: number | null) => void | Promise<void>;
  prefix?: string;
  formatter?: (n: number) => string;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value == null ? '' : String(value));
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVal(value == null ? '' : String(value));
  }, [value]);

  useEffect(() => {
    if (editing) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [editing]);

  const commit = async () => {
    setEditing(false);
    if (val.trim() === '') {
      await onCommit(null);
      return;
    }
    const n = Number(val);
    if (Number.isNaN(n)) {
      setVal(value == null ? '' : String(value));
      return;
    }
    await onCommit(n);
  };

  const display = (() => {
    if (value == null || value === '') return <Empty />;
    const n = Number(value);
    if (Number.isNaN(n)) return <Empty />;
    if (formatter) return <span className="tabular-nums">{formatter(n)}</span>;
    return <span className="tabular-nums">{n.toLocaleString('nl-NL')}</span>;
  })();

  return (
    <div
      className={cn(cellWrapperBase, 'cursor-text')}
      onClick={(e) => {
        e.stopPropagation();
        if (!editing) setEditing(true);
      }}
      tabIndex={0}
    >
      {editing ? (
        <div className="flex items-center gap-[0.25rem] w-full">
          {prefix && <span className="text-gray-primary">{prefix}</span>}
          <input
            ref={ref}
            type="number"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit();
              }
              if (e.key === 'Escape') {
                setEditing(false);
                setVal(value == null ? '' : String(value));
              }
            }}
            className="flex-1 bg-white border border-primary rounded-sm px-[0.375rem] py-[0.25rem] text-[0.8125rem] outline-none ring-2 ring-primary/20"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : (
        display
      )}
    </div>
  );
}

function DateCell({
  value,
  onCommit,
  withTime,
}: {
  value: unknown;
  onCommit: (v: string | null) => void | Promise<void>;
  withTime: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const init = value ? String(value).slice(0, withTime ? 16 : 10) : '';
  const [val, setVal] = useState(init);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVal(value ? String(value).slice(0, withTime ? 16 : 10) : '');
  }, [value, withTime]);

  useEffect(() => {
    if (editing) ref.current?.focus();
  }, [editing]);

  const commit = async () => {
    setEditing(false);
    await onCommit(val || null);
  };

  return (
    <div
      className={cn(cellWrapperBase, 'cursor-text')}
      onClick={(e) => {
        e.stopPropagation();
        if (!editing) setEditing(true);
      }}
      tabIndex={0}
    >
      {editing ? (
        <input
          ref={ref}
          type={withTime ? 'datetime-local' : 'date'}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-full bg-white border border-primary rounded-sm px-[0.375rem] py-[0.25rem] text-[0.8125rem] outline-none ring-2 ring-primary/20"
          onClick={(e) => e.stopPropagation()}
        />
      ) : value == null || value === '' ? (
        <Empty />
      ) : (
        <span className="tabular-nums whitespace-nowrap">{formatDate(value, withTime)}</span>
      )}
    </div>
  );
}

function CheckboxCell({
  value,
  onCommit,
}: {
  value: unknown;
  onCommit: (v: boolean) => void | Promise<void>;
}) {
  return (
    <div className={cellWrapperBase}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCommit(!value);
        }}
        className={cn(
          'inline-flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded border transition-colors',
          value
            ? 'bg-primary border-primary text-white'
            : 'bg-white border-gray-third text-transparent hover:border-primary'
        )}
        aria-label={value ? 'Aangevinkt' : 'Niet aangevinkt'}
      >
        <Check className="h-[0.8125rem] w-[0.8125rem]" />
      </button>
    </div>
  );
}

function RatingCell({
  value,
  onCommit,
  max,
}: {
  value: unknown;
  onCommit: (v: number) => void | Promise<void>;
  max: number;
}) {
  const current = Number(value ?? 0);
  const [hover, setHover] = useState<number | null>(null);
  const display = hover ?? current;
  return (
    <div className={cellWrapperBase}>
      <div className="flex items-center gap-[0.125rem]">
        {Array.from({ length: max }).map((_, i) => (
          <button
            key={i}
            type="button"
            onMouseEnter={() => setHover(i + 1)}
            onMouseLeave={() => setHover(null)}
            onClick={(e) => {
              e.stopPropagation();
              onCommit(i + 1 === current ? 0 : i + 1);
            }}
            className="p-[0.0625rem]"
            aria-label={`${i + 1} ster${i === 0 ? '' : 'ren'}`}
          >
            <Star
              className={cn(
                'h-[0.9375rem] w-[0.9375rem] transition-colors',
                i < display ? 'fill-yellow-400 text-yellow-400' : 'text-gray-third'
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

function UrlCell({
  value,
  onCommit,
}: {
  value: unknown;
  onCommit: (v: string | null) => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value == null ? '' : String(value));
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVal(value == null ? '' : String(value));
  }, [value]);

  useEffect(() => {
    if (editing) {
      ref.current?.focus();
      ref.current?.select();
    }
  }, [editing]);

  const commit = async () => {
    setEditing(false);
    await onCommit(val.trim() === '' ? null : val);
  };

  if (editing) {
    return (
      <div className={cn(cellWrapperBase, 'cursor-text')}>
        <input
          ref={ref}
          type="text"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-full bg-white border border-primary rounded-sm px-[0.375rem] py-[0.25rem] text-[0.8125rem] outline-none ring-2 ring-primary/20"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    );
  }

  if (value == null || value === '') {
    return (
      <div
        className={cn(cellWrapperBase, 'cursor-text')}
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        tabIndex={0}
      >
        <Empty />
      </div>
    );
  }

  const s = String(value);
  const href = s.startsWith('http') ? s : `https://${s}`;
  return (
    <div
      className={cn(cellWrapperBase, 'cursor-text justify-between gap-[0.25rem]')}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
    >
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-[0.25rem] text-primary hover:underline truncate"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="truncate">{s}</span>
        <ExternalLink className="h-[0.75rem] w-[0.75rem] shrink-0" />
      </a>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        className="text-gray-primary hover:text-primary text-[0.625rem] opacity-0 hover:opacity-100"
        title="Bewerken"
      >
        ✎
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Choice-based editors (select / multi_select / status)              */
/* ------------------------------------------------------------------ */

function getChoices(attribute: AttributeDef): Choice[] {
  const opts = parseOptions(attribute.options);
  const raw = (opts.choices as unknown) ?? [];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is Choice => !!c && typeof c === 'object' && 'id' in c && 'label' in c)
    .map((c) => ({
      id: String(c.id),
      label: String(c.label),
      color: typeof c.color === 'string' ? c.color : '#6b7280',
    }));
}

function ChoicePill({ choice, size = 'sm' }: { choice: Choice; size?: 'sm' | 'xs' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full text-white font-medium max-w-[10rem] truncate',
        size === 'sm'
          ? 'px-[0.5rem] py-[0.0625rem] text-[0.6875rem]'
          : 'px-[0.375rem] py-0 text-[0.625rem]'
      )}
      style={{ background: choice.color }}
    >
      {choice.label}
    </span>
  );
}

function SelectCell({
  value,
  attribute,
  onCommit,
}: {
  value: unknown;
  attribute: AttributeDef;
  onCommit: (v: string | null) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const choices = getChoices(attribute);

  // Free-text fallback when no options are defined: behave as a single
  // text input. This keeps system attributes like "Industrie" usable
  // before the user has configured choices. Hook order is preserved by
  // calling all hooks above this branch.
  if (choices.length === 0) {
    return <TextCell value={value} onCommit={onCommit} />;
  }

  const current = value ? choices.find((c) => c.id === String(value)) : null;

  return (
    <div className={cn(cellWrapperBase, 'cursor-pointer relative')}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="flex items-center gap-[0.25rem] w-full text-left"
      >
        {current ? <ChoicePill choice={current} /> : <Empty />}
        <ChevronDown className="h-[0.75rem] w-[0.75rem] text-gray-primary ml-auto opacity-0 hover:opacity-100" />
      </button>
      {open && (
        <div className="absolute left-[0.5rem] top-full z-30 mt-[0.125rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[12rem]">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onCommit(c.id);
                setOpen(false);
              }}
              className="w-full px-[0.625rem] py-[0.375rem] text-left hover:bg-[#f6f5fd] flex items-center gap-[0.5rem]"
            >
              <ChoicePill choice={c} />
              {String(value) === c.id && (
                <Check className="h-[0.75rem] w-[0.75rem] text-primary ml-auto" />
              )}
            </button>
          ))}
          {current && (
            <>
              <div className="my-[0.125rem] border-t border-gray-third" />
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onCommit(null);
                  setOpen(false);
                }}
                className="w-full px-[0.625rem] py-[0.375rem] text-left text-[0.75rem] text-gray-primary hover:bg-[#f6f5fd]"
              >
                Wissen
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MultiSelectCell({
  value,
  attribute,
  onCommit,
}: {
  value: unknown;
  attribute: AttributeDef;
  onCommit: (v: string[] | null) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [freeInput, setFreeInput] = useState('');
  const choices = getChoices(attribute);
  const isFreeTagMode = choices.length === 0; // free-text tags when no options are defined
  const selected: string[] = Array.isArray(value) ? value.map((v) => String(v)) : [];

  // In choice mode: render colored pills from the option set
  // In free-tag mode: render plain pills with the raw text
  const selectedChoices = isFreeTagMode
    ? selected.map((s) => ({ id: s, label: s, color: '#6b7280' } as Choice))
    : (selected.map((id) => choices.find((c) => c.id === id)).filter(Boolean) as Choice[]);

  function toggle(id: string) {
    const next = selected.includes(id)
      ? selected.filter((x) => x !== id)
      : [...selected, id];
    onCommit(next.length === 0 ? null : next);
  }

  function addFreeTag() {
    const t = freeInput.trim();
    if (!t) return;
    if (selected.includes(t)) {
      setFreeInput('');
      return;
    }
    onCommit([...selected, t]);
    setFreeInput('');
  }

  function removeFreeTag(t: string) {
    const next = selected.filter((x) => x !== t);
    onCommit(next.length === 0 ? null : next);
  }

  return (
    <div className={cn(cellWrapperBase, 'cursor-pointer relative')}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 250)}
        className="flex items-center gap-[0.25rem] w-full text-left flex-wrap"
      >
        {selectedChoices.length === 0 ? (
          <Empty />
        ) : (
          <div className="flex flex-wrap gap-[0.1875rem]">
            {selectedChoices.slice(0, 3).map((c) => (
              <ChoicePill key={c.id} choice={c} />
            ))}
            {selectedChoices.length > 3 && (
              <span className="text-[0.6875rem] text-gray-primary">+{selectedChoices.length - 3}</span>
            )}
          </div>
        )}
      </button>
      {open && (
        <div
          className="absolute left-[0.5rem] top-full z-30 mt-[0.125rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[14rem] max-h-[16rem] overflow-y-auto"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {isFreeTagMode ? (
            <>
              {selectedChoices.length > 0 && (
                <div className="px-[0.5rem] py-[0.25rem] flex flex-wrap gap-[0.1875rem] border-b border-gray-third">
                  {selectedChoices.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-[0.125rem] px-[0.375rem] py-[0.0625rem] rounded-full text-[0.6875rem] bg-[#f6f5fd] text-[#212b36]"
                    >
                      {c.label}
                      <button
                        type="button"
                        onClick={() => removeFreeTag(c.id)}
                        className="text-gray-primary hover:text-destructive"
                        aria-label={`Verwijder ${c.label}`}
                      >
                        <X className="h-[0.625rem] w-[0.625rem]" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="px-[0.5rem] py-[0.375rem]">
                <input
                  autoFocus
                  value={freeInput}
                  onChange={(e) => setFreeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addFreeTag();
                    }
                    if (e.key === 'Escape') setOpen(false);
                  }}
                  onBlur={() => {
                    if (freeInput.trim()) addFreeTag();
                  }}
                  placeholder="Tag toevoegen…"
                  className="w-full bg-[#f6f5fd] border-0 rounded-sm px-[0.375rem] py-[0.25rem] text-[0.8125rem] outline-none"
                />
              </div>
            </>
          ) : (
            <>
              {choices.map((c) => {
                const isSel = selected.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      toggle(c.id);
                    }}
                    className="w-full px-[0.625rem] py-[0.375rem] text-left hover:bg-[#f6f5fd] flex items-center gap-[0.5rem]"
                  >
                    <span
                      className={cn(
                        'h-[0.875rem] w-[0.875rem] rounded border flex items-center justify-center',
                        isSel
                          ? 'bg-primary border-primary text-white'
                          : 'border-gray-third text-transparent'
                      )}
                    >
                      <Check className="h-[0.625rem] w-[0.625rem]" />
                    </span>
                    <ChoicePill choice={c} />
                  </button>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function UserCell({
  value,
  users,
  onCommit,
}: {
  value: unknown;
  users: UserMini[];
  onCommit: (v: string | null) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const current = value ? users.find((u) => u.id === String(value)) : null;
  const initials = (u: UserMini) =>
    (u.name ?? u.email)
      .split(/\s|@/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();

  return (
    <div className={cn(cellWrapperBase, 'cursor-pointer relative')}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="flex items-center gap-[0.5rem] w-full text-left"
      >
        {current ? (
          <>
            <span className="h-[1.25rem] w-[1.25rem] rounded-full bg-primary/10 text-primary inline-flex items-center justify-center text-[0.625rem] font-semibold">
              {initials(current)}
            </span>
            <span className="truncate">{current.name ?? current.email}</span>
          </>
        ) : (
          <Empty />
        )}
      </button>
      {open && (
        <div className="absolute left-[0.5rem] top-full z-30 mt-[0.125rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[14rem] max-h-[14rem] overflow-y-auto">
          {users.length === 0 && (
            <p className="px-[0.625rem] py-[0.5rem] text-[0.75rem] text-gray-primary m-0">
              Geen gebruikers gevonden.
            </p>
          )}
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onCommit(u.id);
                setOpen(false);
              }}
              className="w-full px-[0.625rem] py-[0.375rem] text-left hover:bg-[#f6f5fd] flex items-center gap-[0.5rem]"
            >
              <span className="h-[1.25rem] w-[1.25rem] rounded-full bg-primary/10 text-primary inline-flex items-center justify-center text-[0.625rem] font-semibold">
                {initials(u)}
              </span>
              <div className="flex flex-col flex-1 min-w-0">
                <span className="truncate text-[0.8125rem]">{u.name ?? u.email}</span>
                {u.name && <span className="truncate text-[0.625rem] text-gray-primary">{u.email}</span>}
              </div>
              {String(value) === u.id && <Check className="h-[0.75rem] w-[0.75rem] text-primary" />}
            </button>
          ))}
          {current && (
            <>
              <div className="my-[0.125rem] border-t border-gray-third" />
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onCommit(null);
                  setOpen(false);
                }}
                className="w-full px-[0.625rem] py-[0.375rem] text-left text-[0.75rem] text-gray-primary hover:bg-[#f6f5fd]"
              >
                Wissen
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function RecordCell({
  value,
  attribute,
  onCommit,
}: {
  value: unknown;
  attribute: AttributeDef;
  onCommit: (v: { id: string; label: string } | null) => void | Promise<void>;
}) {
  const opts = parseOptions(attribute.options);
  const target = (opts.targetObject as string) ?? 'company';

  // Value shape on disk: { id, label } object stored as JSON
  const current = value && typeof value === 'object' && 'id' in (value as object)
    ? (value as { id: string; label: string })
    : null;

  const fetchOptions = React.useCallback(
    async (q: string): Promise<Many2OneOption[]> => {
      // For "company" / "person" we use the contacts API. Deals would
      // hit /api/crm. Defaults to contacts.
      const url =
        target === 'deal'
          ? `/api/crm?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`
          : `/api/contacts?limit=20${q ? `&search=${encodeURIComponent(q)}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      const list = Array.isArray(data) ? data : data.contacts ?? data.leads ?? [];
      return list.map(
        (c: { id: string; name: string; email?: string | null }) => ({
          id: c.id,
          label: c.name,
          hint: c.email ?? undefined,
        })
      );
    },
    [target]
  );

  return (
    <div className={cellWrapperBase} onClick={(e) => e.stopPropagation()}>
      <Many2One
        value={current?.id ?? null}
        display={current?.label ?? null}
        placeholder="Kies record..."
        fetchOptions={fetchOptions}
        onChange={(id, option) => {
          if (!id || !option) {
            onCommit(null);
            return;
          }
          onCommit({ id, label: option.label });
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main entry — dispatches by attribute type                          */
/* ------------------------------------------------------------------ */

export function CellEditor({ value, attribute, users, onCommit }: CellEditorProps) {
  const opts = parseOptions(attribute.options);

  // Read-only system attributes
  if (
    attribute.type === 'timestamp' ||
    attribute.slug === 'last_interaction' ||
    attribute.slug === 'created_at'
  ) {
    return (
      <div className={cellWrapperBase}>
        {value == null || value === '' ? (
          <Empty />
        ) : (
          <span className="tabular-nums whitespace-nowrap">{formatDate(value, true)}</span>
        )}
      </div>
    );
  }

  switch (attribute.type) {
    case 'text':
    case 'location':
      return <TextCell value={value} onCommit={onCommit} />;
    case 'phone_number':
      return <TextCell value={value} onCommit={onCommit} inputType="tel" />;
    case 'url':
      return <UrlCell value={value} onCommit={onCommit} />;
    case 'number':
      return <NumberCell value={value} onCommit={onCommit} />;
    case 'currency':
      return (
        <NumberCell
          value={value}
          onCommit={onCommit}
          prefix={(opts.code as string) ?? 'EUR'}
          formatter={(n) => formatCurrency(n, (opts.code as string) ?? 'EUR')}
        />
      );
    case 'date':
      return <DateCell value={value} onCommit={onCommit} withTime={false} />;
    case 'checkbox':
      return <CheckboxCell value={value} onCommit={onCommit} />;
    case 'rating':
      return (
        <RatingCell
          value={value}
          onCommit={onCommit}
          max={(opts.max as number) ?? 5}
        />
      );
    case 'select':
      return <SelectCell value={value} attribute={attribute} onCommit={onCommit} />;
    case 'status':
      // Status is rendered identically to select in MVP — same dropdown of
      // colored options. Differentiation only matters for filtering / saved
      // views and we keep it on the type field for that purpose.
      return <SelectCell value={value} attribute={attribute} onCommit={onCommit} />;
    case 'multi_select':
      return <MultiSelectCell value={value} attribute={attribute} onCommit={onCommit} />;
    case 'user':
      return <UserCell value={value} users={users ?? []} onCommit={onCommit} />;
    case 'record':
      return <RecordCell value={value} attribute={attribute} onCommit={onCommit} />;
    default:
      return <TextCell value={value} onCommit={onCommit} />;
  }
}
