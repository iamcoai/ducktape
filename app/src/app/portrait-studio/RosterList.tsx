'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAllCharacters } from '@/lib/chat/character-routing';
import { TEAM_12_CHARACTER_IDS } from '@/lib/portrait-studio/identity-seeds';

interface StatusShape {
  hasActivePortrait: boolean;
  hasActiveClip: boolean;
}

async function fetchRosterStatus(): Promise<Record<string, StatusShape>> {
  const chars = getAllCharacters().filter((c) => TEAM_12_CHARACTER_IDS.includes(c.id));
  const out: Record<string, StatusShape> = {};
  // Parallel batch: fetch active portrait+clip for each character.
  await Promise.all(
    chars.map(async (c) => {
      const [p, cl] = await Promise.all([
        fetch(`/api/portrait-studio/portraits/${c.id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/portrait-studio/clips/${c.id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      out[c.id] = {
        hasActivePortrait: !!p?.active,
        hasActiveClip: !!cl?.active,
      };
    })
  );
  return out;
}

export function RosterList(props: {
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const characters = useMemo(
    () => getAllCharacters().filter((c) => TEAM_12_CHARACTER_IDS.includes(c.id)),
    []
  );
  const status = useQuery({
    queryKey: ['roster-status'],
    queryFn: fetchRosterStatus,
    staleTime: 60_000,
  });

  return (
    <ul className="py-[0.5rem]">
      {characters.map((c) => {
        const st = status.data?.[c.id];
        const active = c.id === props.selectedId;
        const accent = c.color.dominant;
        return (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => props.onSelect(c.id)}
              className={`group flex w-full items-center gap-[0.625rem] px-[0.75rem] py-[0.5rem] transition ${
                active
                  ? 'bg-[#3BA7E0]/10 border-l-[3px]'
                  : 'hover:bg-slate-50 border-l-[3px] border-transparent'
              }`}
              style={{ borderLeftColor: active ? accent : 'transparent' }}
            >
              <div
                className="h-[3rem] w-[3rem] rounded-[0.5rem] overflow-hidden flex-shrink-0"
                style={{
                  boxShadow: `0 0 0 2px ${accent}30`,
                  transform: active ? 'skewX(-4deg)' : 'skewX(-2deg)',
                  transition: 'transform 240ms ease',
                }}
              >
                <img
                  src={`/api/team-image/${c.id}`}
                  alt={c.name}
                  className="h-full w-full object-cover object-top"
                  style={{ transform: active ? 'skewX(4deg)' : 'skewX(2deg)' }}
                />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="text-[0.875rem] font-semibold text-slate-900 truncate">
                  {c.name}
                </div>
                <div className="text-[0.75rem] text-slate-500 truncate">
                  {c.role}
                </div>
                <div className="mt-[0.25rem] flex items-center gap-[0.25rem]">
                  <Pill
                    label={st?.hasActivePortrait ? 'Portret: custom' : 'Portret: standaard'}
                    tone={st?.hasActivePortrait ? 'brand' : 'muted'}
                  />
                  <Pill
                    label={st?.hasActiveClip ? 'Clip: custom' : 'Clip: standaard'}
                    tone={st?.hasActiveClip ? 'brand' : 'muted'}
                  />
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Pill(props: { label: string; tone: 'brand' | 'muted' }) {
  return (
    <span
      className={`inline-block text-[0.5625rem] leading-[1] px-[0.375rem] py-[0.125rem] rounded-full border ${
        props.tone === 'brand'
          ? 'bg-[#3BA7E0]/10 text-[#1E6FA8] border-[#3BA7E0]/30'
          : 'bg-slate-100 text-slate-500 border-slate-200'
      }`}
    >
      {props.label}
    </span>
  );
}
