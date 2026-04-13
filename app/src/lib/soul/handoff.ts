/**
 * Handoff block parser.
 *
 * Soul templates teach characters to request help from a colleague using
 * an explicit block syntax:
 *
 *     >>> @jess
 *     [context and the specific question]
 *     >>> end
 *
 * This parser extracts those blocks so the turn executor can spawn the
 * named colleague as a chained turn. Replaces the legacy `@(\w+)` regex
 * which was brittle and caught false positives.
 */
import { getCharacterById } from '@/lib/chat/character-routing';
import type { HandoffBlock } from './types';

/**
 * Parse all valid handoff blocks from a character response.
 *
 * Rules:
 *   - Block opens with `>>> @<id>` on its own line (leading whitespace allowed)
 *   - Block closes with `>>> end` on its own line
 *   - Body is everything between (inclusive of empty lines)
 *   - Unknown target ids are logged and skipped
 *   - Multiple blocks in one response are all returned (but the executor
 *     will only honor the FIRST one per user turn due to the handoff budget)
 */
export function parseHandoffBlocks(text: string): HandoffBlock[] {
  const blocks: HandoffBlock[] = [];

  // Pattern 1: Formal block syntax — >>> @id\n...\n>>> end
  const formalRegex = /^[ \t]*>>>[ \t]*@(\w+)[ \t]*\r?\n([\s\S]*?)^[ \t]*>>>[ \t]*end[ \t]*$/gm;
  let match: RegExpExecArray | null;

  while ((match = formalRegex.exec(text)) !== null) {
    const targetId = match[1].toLowerCase();
    const body = match[2].trim();
    if (!getCharacterById(targetId)) continue;
    if (!body) continue;
    blocks.push({ targetId, body, startIndex: match.index, endIndex: match.index + match[0].length });
  }

  // Pattern 2: Informal "terug naar @name" / "voor @name" / "naar @name" at end of message.
  // Characters often write this as plain text instead of the formal block syntax.
  // Only match if no formal blocks were found (avoid double-counting).
  if (blocks.length === 0) {
    const informalRegex = /(?:terug naar|voor|naar|vraag aan|check bij|overleg met)\s+@(\w+)/gi;
    let informalMatch: RegExpExecArray | null;
    while ((informalMatch = informalRegex.exec(text)) !== null) {
      const targetId = informalMatch[1].toLowerCase();
      if (!getCharacterById(targetId)) continue;
      // Use the last ~200 chars before the match as context body
      const contextStart = Math.max(0, informalMatch.index - 200);
      const body = text.slice(contextStart, informalMatch.index).trim().split('\n').slice(-3).join('\n');
      blocks.push({
        targetId,
        body: body || `Collega vraagt om reactie van ${targetId}`,
        startIndex: informalMatch.index,
        endIndex: informalMatch.index + informalMatch[0].length,
      });
      break; // Only one informal handoff per message
    }
  }

  return blocks;
}

/**
 * Remove all handoff blocks from a character response so the visible content
 * shown to the user no longer contains the raw `>>> @id ... >>> end` syntax.
 * The blocks live on as planned turns in the executor.
 */
export function stripHandoffBlocks(text: string): string {
  // Strip formal >>> blocks
  let result = text.replace(/^[ \t]*>>>[ \t]*@\w+[ \t]*\r?\n[\s\S]*?^[ \t]*>>>[ \t]*end[ \t]*$/gm, '');
  // Strip informal "terug naar @name" lines (keep the content above them)
  result = result.replace(/\n*(?:terug naar|voor|naar|vraag aan|check bij|overleg met)\s+@\w+\s*$/gim, '');
  return result.replace(/\n{3,}/g, '\n\n').trim();
}
