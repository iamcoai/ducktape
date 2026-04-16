'use client';

/**
 * ContextMenu — COCREATORS Fortnite Design System
 *
 * Glass morphism floating menu with backdrop blur,
 * diagonal cut bottom-right, brand-colored hover states.
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface ContextMenuItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  destructive?: boolean;
  onClick: () => void;
}

interface ContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
}

export function ContextMenu({ open, x, y, items, onClose }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  // Viewport clamping
  useLayoutEffect(() => {
    if (!open || !ref.current) {
      setCoords(null);
      return;
    }
    const el = ref.current;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    let nx = x;
    let ny = y;
    if (nx + w > winW) nx = winW - w - 10;
    if (ny + h > winH) ny = winH - h - 10;
    if (nx < 0) nx = 10;
    if (ny < 0) ny = 10;
    setCoords({ x: nx, y: ny });
  }, [open, x, y]);

  // Click outside + Escape close
  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (!ref.current) return;
      if (ref.current.contains(e.target as Node)) return;
      onClose();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    const t = setTimeout(() => {
      document.addEventListener('mousedown', onPointer);
      document.addEventListener('keydown', onKey);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const node = (
    <div
      ref={ref}
      role="menu"
      className={cn(
        'fixed min-w-[13rem] z-[9999] overflow-hidden',
        // Glass morphism
        'bg-white/80 backdrop-blur-xl',
        'border border-white/60',
        'shadow-[0_8px_32px_rgba(37,99,235,0.12),0_2px_8px_rgba(0,0,0,0.06)]',
        // Fortnite diagonal cut
        '[clip-path:polygon(0_0,100%_0,100%_calc(100%-0.625rem),calc(100%-0.625rem)_100%,0_100%)]',
        // Transition
        coords ? 'opacity-100 scale-100' : 'opacity-0 scale-95',
        'transition-all duration-150 origin-top-left'
      )}
      style={
        coords
          ? { left: coords.x, top: coords.y }
          : { left: x, top: y, visibility: 'hidden' }
      }
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top accent line */}
      <div className="h-[0.125rem] bg-gradient-to-r from-[#2563EB] via-[#2563EB]/60 to-transparent" />

      <div className="py-[0.25rem]">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              onClose();
              item.onClick();
            }}
            className={cn(
              'w-full flex items-center gap-[0.5rem] px-[0.875rem] py-[0.5rem] text-left',
              'text-[0.8125rem] font-medium transition-all duration-150',
              item.destructive
                ? 'text-red-500 hover:text-red-600 hover:bg-red-50/80'
                : 'text-slate-700 hover:text-[#2563EB] hover:bg-[var(--brand-primary-8)]',
              // Subtle indent on hover
              'hover:pl-[1rem]'
            )}
          >
            {item.icon && (
              <span className="shrink-0 opacity-70">{item.icon}</span>
            )}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
