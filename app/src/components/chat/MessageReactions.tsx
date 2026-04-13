'use client';

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface ReactionData {
  emoji: string;
  count: number;
  reacted: boolean;
}

interface MessageReactionsProps {
  reactions: ReactionData[];
  /** Character's dominant color for the "has reacted" pill highlight */
  accentColor?: string;
  onToggle: (emoji: string) => void;
}

export function MessageReactions({ reactions, accentColor, onToggle }: MessageReactionsProps) {
  if (!reactions || reactions.length === 0) return null;

  const highlight = accentColor || '#3BA7E0';

  return (
    <TooltipProvider delayDuration={300}>
      <div className="mt-[0.375rem] flex flex-wrap gap-[0.25rem]">
        {reactions.map((r) => (
          <Tooltip key={r.emoji}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onToggle(r.emoji)}
                className={cn(
                  'inline-flex items-center gap-[0.25rem] rounded-full px-[0.5rem] py-[0.125rem] text-[0.75rem] transition-colors border',
                  r.reacted
                    ? 'text-zinc-900'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300'
                )}
                style={r.reacted ? {
                  borderColor: `${highlight}66`,
                  backgroundColor: `${highlight}14`,
                } : undefined}
              >
                <span>{r.emoji}</span>
                <span className="font-mono text-[0.625rem]">{r.count}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-zinc-800 text-[0.6875rem] text-white">
              {r.reacted ? 'Jij' : 'Klik om te reageren'}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
