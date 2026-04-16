'use client';

/**
 * ParentBar — COCREATORS Fortnite Design System
 *
 * Glass morphism breadcrumb trail with brand accents,
 * angled back button, chevron separators.
 */

import React from 'react';
import { ArrowLeft, ChevronRight, Home, Trash2 } from 'lucide-react';

export interface BreadcrumbCrumb {
  id: string | null;
  name: string;
}

interface ParentBarProps {
  trail: BreadcrumbCrumb[];
  isTrash?: boolean;
  onNavigate: (folderId: string | null) => void;
}

export function ParentBar({ trail, isTrash, onNavigate }: ParentBarProps) {
  if (trail.length === 0) return <div />;
  const last = trail[trail.length - 1];

  return (
    <div
      className={[
        'flex items-center mb-[1.25rem]',
        'bg-white/70 backdrop-blur-md',
        'border border-white/50',
        'rounded-[0.625rem]',
        'shadow-[0_2px_8px_rgba(37,99,235,0.04)]',
        'overflow-hidden',
        'sf-animate-in',
      ].join(' ')}
    >
      {/* Back button — left section with accent border */}
      <button
        type="button"
        onClick={() => {
          if (trail.length === 1) onNavigate(null);
          else onNavigate(trail[trail.length - 2].id);
        }}
        className={[
          'flex items-center justify-center',
          'h-full px-[0.75rem] py-[0.625rem]',
          'border-r border-[var(--brand-primary-15)]',
          'text-slate-500 hover:text-[#2563EB] hover:bg-[var(--brand-primary-5)]',
          'transition-all duration-150',
        ].join(' ')}
        aria-label="Terug"
      >
        <ArrowLeft className="w-[1rem] h-[1rem]" />
      </button>

      {/* Breadcrumb trail */}
      <div className="flex items-center px-[0.625rem] py-[0.5rem] gap-[0.25rem] overflow-x-auto min-w-0">
        {/* Root link */}
        <button
          type="button"
          className="flex items-center gap-[0.25rem] px-[0.375rem] py-[0.125rem] rounded-[0.375rem] text-slate-500 hover:text-[#2563EB] hover:bg-[var(--brand-primary-5)] transition-colors shrink-0"
          onClick={() => onNavigate(null)}
        >
          {isTrash ? (
            <Trash2 className="w-[0.75rem] h-[0.75rem]" />
          ) : (
            <Home className="w-[0.75rem] h-[0.75rem]" />
          )}
          <span className="text-[0.75rem] font-medium">
            {isTrash ? 'Prullenbak' : 'Home'}
          </span>
        </button>

        {/* Intermediate crumbs */}
        {trail.slice(0, -1).map((c) => (
          <React.Fragment key={c.id ?? 'root'}>
            <ChevronRight className="w-[0.75rem] h-[0.75rem] text-slate-300 shrink-0" />
            <button
              type="button"
              onClick={() => onNavigate(c.id)}
              className="text-[0.75rem] font-medium text-slate-500 hover:text-[#2563EB] hover:bg-[var(--brand-primary-5)] px-[0.375rem] py-[0.125rem] rounded-[0.375rem] transition-colors whitespace-nowrap max-w-[10rem] sm:max-w-[18rem] overflow-hidden text-ellipsis shrink-0"
            >
              {c.name}
            </button>
          </React.Fragment>
        ))}

        {/* Current (active) crumb */}
        <ChevronRight className="w-[0.75rem] h-[0.75rem] text-slate-300 shrink-0" />
        <span className="text-[0.75rem] font-semibold text-[#2563EB] px-[0.375rem] py-[0.125rem] bg-[var(--brand-primary-5)] rounded-[0.375rem] whitespace-nowrap max-w-[10rem] sm:max-w-[18rem] overflow-hidden text-ellipsis shrink-0">
          {last.name}
        </span>
      </div>
    </div>
  );
}
