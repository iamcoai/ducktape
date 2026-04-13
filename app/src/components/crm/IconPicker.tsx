'use client';

/**
 * IconPicker — popover with category tabs and a search input that lets
 * the user pick a lucide icon for a CRM column. The selected icon slug
 * (e.g. "building-2") is returned via onChange and stored on
 * CrmAttribute.icon.
 *
 * The icon registry is curated in app/src/lib/crm/attribute-icons.ts so
 * we only bundle the icons we actually expose.
 */

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ICON_CATEGORIES, getIcon, type IconEntry } from '@/lib/crm/attribute-icons';

interface Props {
  value: string | null;
  onChange: (slug: string) => void;
  /** Render the trigger inline (used inside a dialog row). */
  triggerClassName?: string;
}

export function IconPicker({ value, onChange, triggerClassName }: Props) {
  const [open, setOpen] = useState(false);
  const [activeCat, setActiveCat] = useState(ICON_CATEGORIES[0].id);
  const [query, setQuery] = useState('');

  const Current = getIcon(value);

  const visibleIcons: IconEntry[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      // Search across all categories
      const all: IconEntry[] = [];
      for (const cat of ICON_CATEGORIES) {
        for (const ic of cat.icons) {
          if (
            ic.label.toLowerCase().includes(q) ||
            ic.slug.toLowerCase().includes(q)
          ) {
            all.push(ic);
          }
        }
      }
      return all;
    }
    const cat = ICON_CATEGORIES.find((c) => c.id === activeCat) ?? ICON_CATEGORIES[0];
    return cat.icons;
  }, [activeCat, query]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center justify-center h-[2.25rem] w-[2.25rem] rounded-md border border-gray-third bg-white hover:border-primary text-[#212b36] transition-colors',
          open && 'border-primary',
          triggerClassName
        )}
        aria-label="Kies icoon"
      >
        <Current className="h-[1.125rem] w-[1.125rem]" />
      </button>

      {open && (
        <>
          {/* Click-outside catcher */}
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-[0.25rem] z-40 w-[22rem] bg-white border border-gray-third rounded-md shadow-lg">
            {/* Search */}
            <div className="relative p-[0.5rem] border-b border-gray-third">
              <Search className="absolute left-[1rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-gray-primary pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek icoon..."
                autoFocus
                className="w-full pl-[1.75rem] pr-[0.5rem] py-[0.375rem] text-[0.8125rem] bg-[#f6f5fd] border-0 rounded-md outline-none"
              />
            </div>

            {/* Category tabs (hidden during search) */}
            {!query && (
              <div className="flex gap-[0.125rem] px-[0.5rem] py-[0.375rem] border-b border-gray-third overflow-x-auto">
                {ICON_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCat(cat.id)}
                    className={cn(
                      'shrink-0 px-[0.5rem] py-[0.25rem] rounded-md text-[0.6875rem] font-medium whitespace-nowrap transition-colors',
                      activeCat === cat.id
                        ? 'bg-[#f6f5fd] text-primary'
                        : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-[#212b36]'
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}

            {/* Icon grid */}
            <div className="p-[0.5rem] max-h-[16rem] overflow-y-auto">
              {visibleIcons.length === 0 ? (
                <p className="text-[0.75rem] text-gray-primary text-center py-[1rem] m-0">
                  Geen icons gevonden voor &quot;{query}&quot;.
                </p>
              ) : (
                <div className="grid grid-cols-8 gap-[0.25rem]">
                  {visibleIcons.map((ic) => {
                    const Icon = ic.Component;
                    const isActive = value === ic.slug;
                    return (
                      <button
                        key={ic.slug}
                        type="button"
                        onClick={() => {
                          onChange(ic.slug);
                          setOpen(false);
                          setQuery('');
                        }}
                        title={ic.label}
                        className={cn(
                          'inline-flex items-center justify-center h-[2rem] w-[2rem] rounded-md transition-colors',
                          isActive
                            ? 'bg-primary text-white'
                            : 'text-gray-primary hover:bg-[#f6f5fd] hover:text-[#212b36]'
                        )}
                      >
                        <Icon className="h-[1rem] w-[1rem]" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
