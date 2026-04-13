'use client';

import Image from 'next/image';
import type { CharacterMeta } from '@/lib/chat/character-routing';

interface Props {
  content: string;
  role: 'user' | 'assistant';
  characterMeta?: CharacterMeta | null;
  toolCalls?: { name: string; input: unknown; result: string; error?: string }[];
  timestamp?: string;
}

export function CharacterBubble({ content, role, characterMeta, toolCalls, timestamp }: Props) {
  const char = characterMeta;
  const isAssistant = role === 'assistant';

  return (
    <div className={`flex gap-[0.75rem] ${isAssistant ? '' : 'flex-row-reverse'}`}>
      {/* Avatar */}
      {isAssistant && char && (
        <div className="shrink-0">
          <div
            className="relative h-[2.25rem] w-[2.25rem] overflow-hidden rounded-full border-[2px]"
            style={{ borderColor: char.colorDominant }}
          >
            <Image
              src={char.image}
              alt={char.characterName}
              fill
              sizes="2.5rem"
              className="object-cover object-top"
            />
          </div>
        </div>
      )}

      <div className={`max-w-[75%] space-y-[0.5rem] ${isAssistant ? '' : 'items-end'}`}>
        {/* Name + timestamp */}
        {isAssistant && char && (
          <div className="flex items-center gap-[0.375rem]">
            <span
              className="text-[0.8125rem] font-semibold"
              style={{ color: char.colorDominant }}
            >
              {char.characterName}
            </span>
            {timestamp && (
              <span className="text-[0.6875rem] text-muted-foreground">{timestamp}</span>
            )}
          </div>
        )}

        {/* Tool calls (collapsible) */}
        {toolCalls?.map((tc, i) => (
          <ToolBlock
            key={i}
            name={tc.name}
            input={tc.input}
            result={tc.result}
            error={tc.error}
            color={char?.colorDominant}
          />
        ))}

        {/* Message bubble */}
        <div
          className="rounded-[0.5rem] px-[0.875rem] py-[0.625rem] text-[0.875rem] leading-[1.55]"
          style={
            isAssistant && char
              ? {
                  background: `${char.colorDominant}0A`,
                  borderLeft: `3px solid ${char.colorDominant}`,
                }
              : {
                  background: 'hsl(var(--color-muted))',
                }
          }
        >
          {content}
        </div>
      </div>
    </div>
  );
}

function ToolBlock({
  name,
  input,
  result,
  error,
  color,
}: {
  name: string;
  input: unknown;
  result: string;
  error?: string;
  color?: string;
}) {
  return (
    <details
      className="group rounded-[0.375rem] border text-[0.75rem]"
      style={{ borderColor: `${color || '#71717A'}33` }}
    >
      <summary
        className="flex cursor-pointer items-center gap-[0.375rem] px-[0.75rem] py-[0.375rem] font-mono"
        style={{ color: color || '#71717A' }}
      >
        <span className="text-[0.5625rem] uppercase tracking-[0.15em] opacity-60">tool</span>
        <span className="font-semibold">{name}</span>
        {error && <span className="ml-auto text-red-500 text-[0.625rem]">error</span>}
      </summary>
      <div
        className="border-t px-[0.75rem] py-[0.5rem]"
        style={{ borderColor: `${color || '#71717A'}22` }}
      >
        <pre className="max-h-[12rem] overflow-auto whitespace-pre-wrap text-[0.6875rem] text-muted-foreground">
          {error || result.slice(0, 3000)}
        </pre>
      </div>
    </details>
  );
}
