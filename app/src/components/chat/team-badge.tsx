'use client';

import Image from 'next/image';
import { Users, Plus, X } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { getAllCharacters } from '@/lib/chat/character-routing';

/**
 * TeamBadge — compact avatar stack in the chat header showing who is
 * currently "in the room" for this session. Click to open a popover
 * that lets the user add/remove characters on the fly.
 *
 * Ties into useChatSocket.setTeamMemberIds to persist changes server-side.
 */
export function TeamBadge({
  teamMemberIds,
  onChange,
}: {
  teamMemberIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const all = getAllCharacters();

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const inTeam = all.filter((c) => teamMemberIds.includes(c.id));
  const outOfTeam = all.filter((c) => !teamMemberIds.includes(c.id));

  if (teamMemberIds.length === 0) return null;

  const toggle = (id: string) => {
    if (teamMemberIds.includes(id)) {
      onChange(teamMemberIds.filter((x) => x !== id));
    } else {
      onChange([...teamMemberIds, id]);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex items-center gap-[0.375rem] rounded-[0.5rem] border border-zinc-200 bg-white px-[0.5rem] py-[0.25rem] transition hover:border-zinc-300 hover:bg-zinc-50',
          open && 'border-[#3BA7E0] shadow-[0_0_0_2px_rgba(59,167,224,0.1)]'
        )}
        title="Team in dit gesprek"
      >
        <Users className="h-[0.75rem] w-[0.75rem] text-zinc-500" />
        <div className="flex items-center -space-x-[0.375rem]">
          {inTeam.slice(0, 5).map((char) => (
            <div
              key={char.id}
              className="relative h-[1.25rem] w-[1.25rem] overflow-hidden rounded-full border-[1.5px] border-white"
              style={{ boxShadow: `0 0 0 1px ${char.color.dominant}` }}
            >
              <Image src={`/api/team-image/${char.id}`} alt={char.name} fill sizes="1.5rem" className="object-cover object-top" />
            </div>
          ))}
        </div>
        {inTeam.length > 5 && (
          <span className="text-[0.6875rem] font-medium text-zinc-500">+{inTeam.length - 5}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+0.375rem)] z-50 w-[18rem] rounded-[0.625rem] border border-zinc-200 bg-white shadow-[0_0.75rem_2rem_rgba(0,0,0,0.1)]">
          <div className="border-b border-zinc-100 px-[0.875rem] py-[0.5rem]">
            <div className="flex items-center gap-[0.375rem] text-[0.75rem] font-semibold text-zinc-700">
              <Users className="h-[0.75rem] w-[0.75rem]" />
              Team in dit gesprek ({inTeam.length})
            </div>
          </div>
          <div className="max-h-[20rem] overflow-y-auto py-[0.25rem]">
            {inTeam.length > 0 && (
              <div className="px-[0.5rem] pb-[0.25rem]">
                <div className="px-[0.375rem] pb-[0.25rem] pt-[0.375rem] text-[0.625rem] font-semibold uppercase tracking-[0.05em] text-zinc-400">
                  In de room
                </div>
                {inTeam.map((char) => (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => toggle(char.id)}
                    className="group flex w-full items-center gap-[0.5rem] rounded-[0.375rem] px-[0.375rem] py-[0.3125rem] text-left transition hover:bg-zinc-50"
                  >
                    <div
                      className="relative h-[1.75rem] w-[1.75rem] shrink-0 overflow-hidden rounded-full border-[1.5px]"
                      style={{ borderColor: char.color.dominant }}
                    >
                      <Image src={`/api/team-image/${char.id}`} alt={char.name} fill sizes="2rem" className="object-cover object-top" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.8125rem] font-semibold text-zinc-800 truncate">{char.name}</div>
                      <div className="text-[0.6875rem] text-zinc-500 truncate">{char.role}</div>
                    </div>
                    <X className="h-[0.875rem] w-[0.875rem] shrink-0 text-zinc-300 opacity-0 transition group-hover:opacity-100 group-hover:text-red-400" />
                  </button>
                ))}
              </div>
            )}
            {outOfTeam.length > 0 && (
              <div className="border-t border-zinc-100 px-[0.5rem] py-[0.25rem]">
                <div className="px-[0.375rem] pb-[0.25rem] pt-[0.375rem] text-[0.625rem] font-semibold uppercase tracking-[0.05em] text-zinc-400">
                  Toevoegen
                </div>
                {outOfTeam.map((char) => (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => toggle(char.id)}
                    className="group flex w-full items-center gap-[0.5rem] rounded-[0.375rem] px-[0.375rem] py-[0.3125rem] text-left transition hover:bg-zinc-50"
                  >
                    <div
                      className="relative h-[1.75rem] w-[1.75rem] shrink-0 overflow-hidden rounded-full border-[1.5px] border-zinc-200"
                    >
                      <Image src={`/api/team-image/${char.id}`} alt={char.name} fill sizes="2rem" className="object-cover object-top opacity-60" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[0.8125rem] font-medium text-zinc-700 truncate">{char.name}</div>
                      <div className="text-[0.6875rem] text-zinc-400 truncate">{char.role}</div>
                    </div>
                    <Plus className="h-[0.875rem] w-[0.875rem] shrink-0 text-zinc-300 opacity-0 transition group-hover:opacity-100 group-hover:text-[#3BA7E0]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
