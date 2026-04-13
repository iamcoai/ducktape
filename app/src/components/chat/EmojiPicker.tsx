'use client';

import { useState, useRef, useEffect } from 'react';
import { SmilePlus } from 'lucide-react';

/** Curated emoji grid — no external dependencies, zero bundle impact. */
const EMOJI_ROWS = [
  ['👍', '❤️', '😂', '🔥', '👀', '🎉', '💯', '🚀'],
  ['👏', '😍', '🤔', '😮', '😢', '🙏', '💪', '⭐'],
  ['✅', '❌', '💡', '🎯', '📈', '🧠', '⚡', '💎'],
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  alwaysVisible?: boolean;
  accentColor?: string;
  size?: 'sm' | 'md';
}

export function EmojiPicker({ onSelect, alwaysVisible, accentColor, size = 'md' }: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const iconSize = size === 'sm' ? 'h-[0.875rem] w-[0.875rem]' : 'h-[1rem] w-[1rem]';
  const btnSize = size === 'sm' ? 'h-[1.5rem] w-[1.5rem]' : 'h-[1.75rem] w-[1.75rem]';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`flex ${btnSize} items-center justify-center rounded-[0.25rem] text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 ${alwaysVisible ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
        title="Emoji"
      >
        <SmilePlus className={iconSize} />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-50 mb-[0.25rem] rounded-[0.5rem] border border-zinc-200 bg-white p-[0.375rem] shadow-[0_0.25rem_1rem_rgba(0,0,0,0.12)]">
          {EMOJI_ROWS.map((row, ri) => (
            <div key={ri} className="flex gap-[0.125rem]">
              {row.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => { onSelect(emoji); setOpen(false); }}
                  className="flex h-[2rem] w-[2rem] items-center justify-center rounded-[0.25rem] text-[1.125rem] transition hover:bg-zinc-100 hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
