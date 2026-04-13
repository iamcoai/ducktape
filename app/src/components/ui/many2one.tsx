'use client';

/**
 * Many2one — generic searchable relation picker (Odoo pattern).
 *
 * Modeled after Odoo's `Many2OneField` widget: a combobox that queries a
 * backend endpoint by a search term, shows live results, allows picking
 * one, supports inline "Create new" (quick-create), clear, and keyboard
 * navigation.
 *
 * Usage:
 *   <Many2One
 *     value={contactId}
 *     display={contactLabel}
 *     placeholder="Kies een klant..."
 *     fetchOptions={async (q) => {
 *       const res = await fetch(`/api/contacts?search=${q}&limit=20`);
 *       const data = await res.json();
 *       return data.contacts.map(c => ({ id: c.id, label: c.name, hint: c.email }));
 *     }}
 *     onChange={(id, option) => setContactId(id)}
 *     quickCreate={{
 *       label: (q) => `+ Nieuw contact "${q}"`,
 *       onCreate: async (q) => {
 *         const res = await fetch('/api/contacts', { method: 'POST', ... });
 *         const c = await res.json();
 *         return { id: c.id, label: c.name };
 *       },
 *     }}
 *   />
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Search, X, ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Many2OneOption {
  id: string;
  label: string;
  hint?: string;
  secondary?: string;
}

interface QuickCreateConfig {
  label: (query: string) => string;
  onCreate: (query: string) => Promise<Many2OneOption | null>;
}

interface Many2OneProps {
  value: string | null;
  /** Display label for the currently selected value. If null + value !== null,
   * the component will show the raw id until `display` is set. */
  display: string | null;
  placeholder?: string;
  fetchOptions: (query: string) => Promise<Many2OneOption[]>;
  onChange: (id: string | null, option: Many2OneOption | null) => void;
  quickCreate?: QuickCreateConfig;
  disabled?: boolean;
  className?: string;
  autoOpen?: boolean;
}

export function Many2One({
  value,
  display,
  placeholder = 'Zoeken...',
  fetchOptions,
  onChange,
  quickCreate,
  disabled = false,
  className,
  autoOpen = false,
}: Many2OneProps) {
  const [open, setOpen] = useState(autoOpen);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<Many2OneOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [creating, setCreating] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (!rootRef.current) return;
      if (rootRef.current.contains(e.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  // Fetch on open + on query change (debounced)
  const runFetch = useCallback(
    async (q: string) => {
      setLoading(true);
      try {
        const result = await fetchOptions(q);
        setOptions(result);
        setHighlighted(0);
      } finally {
        setLoading(false);
      }
    },
    [fetchOptions]
  );

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runFetch(query), 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [open, query, runFetch]);

  // Auto focus input when opening
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  function pick(option: Many2OneOption) {
    onChange(option.id, option);
    setOpen(false);
    setQuery('');
  }

  async function runQuickCreate() {
    if (!quickCreate || !query.trim() || creating) return;
    setCreating(true);
    try {
      const created = await quickCreate.onCreate(query.trim());
      if (created) {
        onChange(created.id, created);
        setOpen(false);
        setQuery('');
      }
    } finally {
      setCreating(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    const totalItems = options.length + (quickCreate && query.trim() ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => Math.min(totalItems - 1, h + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(0, h - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlighted < options.length) {
        pick(options[highlighted]);
      } else if (quickCreate && query.trim()) {
        runQuickCreate();
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const showQuickCreate = useMemo(
    () =>
      !!quickCreate &&
      query.trim().length > 0 &&
      !options.some((o) => o.label.toLowerCase() === query.trim().toLowerCase()),
    [quickCreate, query, options]
  );

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {/* Trigger */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          'w-full flex items-center gap-[0.375rem] rounded-md border px-[0.625rem] py-[0.5rem] text-left text-[0.8125rem] transition-colors',
          'bg-white border-gray-third hover:border-primary',
          disabled && 'opacity-50 cursor-not-allowed',
          !value && 'text-gray-primary'
        )}
      >
        <span className="flex-1 truncate text-foreground">
          {value && display ? display : <span className="text-gray-primary">{placeholder}</span>}
        </span>
        {value && !disabled && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange(null, null);
            }}
            className="text-gray-primary hover:text-destructive p-[0.125rem]"
            title="Wissen"
          >
            <X className="h-[0.75rem] w-[0.75rem]" />
          </span>
        )}
        <ChevronDown className="h-[0.75rem] w-[0.75rem] text-gray-primary shrink-0" />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 mt-[0.25rem] z-50 border border-gray-third rounded-md bg-white shadow-lg overflow-hidden">
          <div className="relative border-b">
            <Search className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-gray-primary" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Zoeken..."
              className="w-full pl-[2rem] pr-[0.75rem] py-[0.5rem] text-[0.8125rem] outline-none bg-white text-[#212b36]"
            />
          </div>
          <div className="max-h-[16rem] overflow-y-auto">
            {loading ? (
              <p className="text-[0.75rem] text-gray-primary text-center py-[1rem]">
                Zoeken…
              </p>
            ) : options.length === 0 && !showQuickCreate ? (
              <p className="text-[0.75rem] text-gray-primary text-center py-[1rem]">
                Geen resultaten.
              </p>
            ) : (
              <>
                {options.map((o, idx) => {
                  const isSelected = value === o.id;
                  const isHighlighted = idx === highlighted;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onMouseEnter={() => setHighlighted(idx)}
                      onClick={() => pick(o)}
                      className={cn(
                        'w-full text-left flex items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] text-[0.8125rem] transition-colors',
                        isHighlighted && 'bg-[#f6f5fd]',
                        isSelected && 'bg-primary/10'
                      )}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-[#212b36] truncate">
                          {o.label}
                        </div>
                        {o.hint && (
                          <div className="text-[0.6875rem] text-gray-primary truncate">
                            {o.hint}
                          </div>
                        )}
                        {o.secondary && (
                          <div className="text-[0.625rem] text-gray-primary truncate">
                            {o.secondary}
                          </div>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="h-[0.875rem] w-[0.875rem] text-primary shrink-0" />
                      )}
                    </button>
                  );
                })}
                {showQuickCreate && quickCreate && (
                  <button
                    type="button"
                    onMouseEnter={() => setHighlighted(options.length)}
                    onClick={runQuickCreate}
                    disabled={creating}
                    className={cn(
                      'w-full text-left flex items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] text-[0.8125rem] border-t transition-colors',
                      highlighted === options.length && 'bg-[#f6f5fd]',
                      'text-primary font-medium'
                    )}
                  >
                    {creating ? 'Aanmaken…' : quickCreate.label(query.trim())}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
