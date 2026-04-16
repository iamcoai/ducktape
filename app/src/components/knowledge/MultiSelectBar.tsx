'use client';

/**
 * MultiSelectBar — COCREATORS Fortnite Design System
 *
 * Glass morphism floating pill with backdrop blur,
 * brand-colored accents, angled action buttons.
 */

import React, { useEffect } from 'react';
import { X, Trash2, RotateCcw, Download } from 'lucide-react';

interface MultiSelectBarProps {
  count: number;
  isTrash: boolean;
  onClose: () => void;
  onTrash: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onDownload: () => void;
}

export function MultiSelectBar({
  count,
  isTrash,
  onClose,
  onTrash,
  onDelete,
  onRestore,
  onDownload,
}: MultiSelectBarProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (count === 0) return null;

  return (
    <div className="flex justify-center items-center px-[1rem] pt-[0.75rem]">
      <div
        className={[
          'flex items-center justify-between gap-[1rem]',
          'px-[1.25rem] py-[0.5rem] min-w-[18rem] max-w-[36rem] w-full',
          // Glass morphism
          'bg-white/80 backdrop-blur-xl',
          'border border-white/60',
          'shadow-[0_8px_24px_rgba(37,99,235,0.1),0_2px_8px_rgba(0,0,0,0.04)]',
          // Fortnite cut
          '[clip-path:polygon(0_0,100%_0,100%_calc(100%-0.5rem),calc(100%-0.5rem)_100%,0_100%)]',
          // Animation
          'sf-animate-in',
        ].join(' ')}
      >
        {/* Left — close + count */}
        <div className="flex items-center gap-[0.75rem]">
          <button
            type="button"
            onClick={onClose}
            className="p-[0.25rem] rounded-[0.375rem] hover:bg-[var(--brand-primary-8)] transition-colors"
            aria-label="Sluiten"
          >
            <X className="w-[1rem] h-[1rem] text-slate-500" />
          </button>
          <div className="flex items-center gap-[0.375rem]">
            <span
              className="inline-flex items-center justify-center min-w-[1.375rem] h-[1.375rem] rounded-full text-[0.625rem] font-bold text-white"
              style={{ background: '#2563EB' }}
            >
              {count}
            </span>
            <span className="sf-label text-slate-500" style={{ fontSize: '0.625rem' }}>
              GESELECTEERD
            </span>
          </div>
        </div>

        {/* Right — action buttons */}
        <div className="flex items-center gap-[0.25rem]">
          {!isTrash && (
            <>
              <ActionBtn
                icon={<Trash2 className="w-[0.875rem] h-[0.875rem]" />}
                label="Verwijderen"
                onClick={onTrash}
              />
              <ActionBtn
                icon={<Download className="w-[0.875rem] h-[0.875rem]" />}
                label="Download"
                onClick={onDownload}
              />
            </>
          )}
          {isTrash && (
            <>
              <ActionBtn
                icon={<RotateCcw className="w-[0.875rem] h-[0.875rem]" />}
                label="Herstel"
                onClick={onRestore}
              />
              <ActionBtn
                icon={<Trash2 className="w-[0.875rem] h-[0.875rem]" />}
                label="Verwijder"
                onClick={onDelete}
                destructive
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ActionBtn({
  icon,
  label,
  onClick,
  destructive,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={[
        'flex items-center gap-[0.375rem] px-[0.625rem] py-[0.375rem] rounded-[0.375rem]',
        'text-[0.6875rem] font-semibold transition-all duration-150',
        destructive
          ? 'text-red-500 hover:bg-red-50 hover:text-red-600'
          : 'text-slate-600 hover:bg-[var(--brand-primary-8)] hover:text-[#2563EB]',
      ].join(' ')}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
