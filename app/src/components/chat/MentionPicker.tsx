'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { getAllCharacters } from '@/lib/chat/character-routing';

interface Props {
  query: string;
  onSelect: (name: string) => void;
  onClose: () => void;
  visible: boolean;
}

export function MentionPicker({ query, onSelect, onClose, visible }: Props) {
  const chars = getAllCharacters();
  const filtered = query
    ? chars.filter((c) => c.name.toLowerCase().startsWith(query.toLowerCase()))
    : chars;

  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => setSelectedIdx(0), [query]);

  useEffect(() => {
    if (!visible) return;
    function handle(e: KeyboardEvent) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && filtered[selectedIdx]) {
        e.preventDefault();
        onSelect(filtered[selectedIdx].name);
      } else if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [visible, filtered, selectedIdx, onSelect, onClose]);

  if (!visible || filtered.length === 0) return null;

  return (
    <div className="absolute bottom-full left-0 mb-[0.5rem] w-[18rem] overflow-hidden rounded-[0.5rem] border border-border bg-popover shadow-[0_0.5rem_1.5rem_rgba(24,24,27,0.12)]">
      <div className="px-[0.5rem] py-[0.375rem] text-[0.625rem] uppercase tracking-[0.2em] text-muted-foreground">
        Team — typ om te filteren
      </div>
      <div className="max-h-[18rem] overflow-y-auto">
        {filtered.map((char, i) => (
          <button
            key={char.id}
            type="button"
            onClick={() => onSelect(char.name)}
            className="flex w-full items-center gap-[0.625rem] px-[0.75rem] py-[0.5rem] text-left transition hover:bg-accent"
            style={{
              background: i === selectedIdx ? `${char.color.dominant}0F` : undefined,
            }}
          >
            <div
              className="relative h-[2rem] w-[2rem] shrink-0 overflow-hidden rounded-full border"
              style={{ borderColor: char.color.dominant }}
            >
              <Image
                src={`/api/team-image/${char.id}`}
                alt={char.name}
                fill
                sizes="2.5rem"
                className="object-cover object-top"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-[0.375rem]">
                <span
                  className="text-[0.8125rem] font-semibold"
                  style={{ color: char.color.dominant }}
                >
                  {char.name}
                </span>
                <span className="truncate text-[0.6875rem] text-muted-foreground">
                  {char.role}
                </span>
              </div>
              <div className="truncate text-[0.6875rem] italic text-muted-foreground">
                {char.tagline}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
