'use client';

import { CornerDownRight } from 'lucide-react';
import { getCharacterById } from '@/lib/chat/character-routing';

/**
 * HandoffChip — small visual marker that appears between two character
 * messages when the second was triggered by a >>> @id handoff block in
 * the first. Shows: "↳ antwoord aan @Max".
 */
export function HandoffChip({ fromCharacterId }: { fromCharacterId: string }) {
  const char = getCharacterById(fromCharacterId);
  if (!char) return null;
  const color = char.color.dominant;

  return (
    <div className="flex items-center gap-[0.375rem] pl-[5rem] py-[0.125rem] mb-[-0.375rem]">
      <CornerDownRight
        className="h-[0.75rem] w-[0.75rem]"
        style={{ color }}
      />
      <span className="text-[0.6875rem] font-medium text-zinc-500">
        antwoord aan{' '}
        <span className="font-semibold" style={{ color }}>
          @{char.name}
        </span>
      </span>
    </div>
  );
}

/**
 * HandoffOutgoingChip — appears UNDER a character message when they
 * triggered a handoff. Shows: "↳ vroeg @Jess om hulp".
 */
export function HandoffOutgoingChip({ toCharacterIds }: { toCharacterIds: string[] }) {
  if (toCharacterIds.length === 0) return null;
  const chars = toCharacterIds.map(getCharacterById).filter(Boolean);
  if (chars.length === 0) return null;

  return (
    <div className="mt-[0.375rem] flex flex-wrap items-center gap-[0.375rem] pl-[0.125rem]">
      <span className="text-[0.6875rem] text-zinc-400">→ vroeg</span>
      {chars.map((c) => (
        <span
          key={c!.id}
          className="inline-flex items-center gap-[0.25rem] rounded-[0.25rem] px-[0.375rem] py-[0.0625rem] text-[0.6875rem] font-semibold"
          style={{
            backgroundColor: `${c!.color.dominant}14`,
            color: c!.color.dominant,
          }}
        >
          @{c!.name}
        </span>
      ))}
      <span className="text-[0.6875rem] text-zinc-400">om hulp</span>
    </div>
  );
}
