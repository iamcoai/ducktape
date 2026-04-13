/**
 * Multi-mention parser for user messages.
 *
 * The legacy `parseMention` in character-routing.ts only matched a single
 * @Name token at the START of the message. That broke any "@Alex @Sanne
 * wat vinden jullie?" style prompts. This parser finds ALL @mentions
 * anywhere in the text, dedupes them, preserves order-of-appearance, and
 * returns a cleaned message with the @Name tokens stripped.
 */
import { getCharacterByName, type Character } from '@/lib/chat/character-routing';

export interface ParsedMentions {
  /** Characters in order of first appearance, deduped */
  characters: Character[];
  /** The original message with all @Name tokens removed */
  cleanMessage: string;
}

/**
 * Parse every @Name token in the message.
 *
 * Matching rules:
 *   - @Name must be followed by a non-word boundary (space, punctuation, EOL)
 *   - Name lookup is case-insensitive (see getCharacterByName)
 *   - Unknown names are ignored (treated as plain text, not stripped)
 *   - Duplicate mentions of the same character appear once in the result
 */
export function parseAllMentions(message: string): ParsedMentions {
  const regex = /@(\w+)/g;
  const characters: Character[] = [];
  const seen = new Set<string>();
  const knownMatches: RegExpExecArray[] = [];

  let match: RegExpExecArray | null;
  while ((match = regex.exec(message)) !== null) {
    const char = getCharacterByName(match[1]);
    if (!char) continue; // Unknown mention — leave it in the text
    if (seen.has(char.id)) continue;
    characters.push(char);
    seen.add(char.id);
    knownMatches.push(match);
  }

  // Build cleanMessage by stripping only the KNOWN @mentions (and trailing space)
  let cleanMessage = message;
  // Process in reverse so indices stay valid
  for (let i = knownMatches.length - 1; i >= 0; i--) {
    const m = knownMatches[i];
    const start = m.index;
    const end = start + m[0].length;
    // Consume one trailing whitespace character if present
    const stripEnd = message[end] === ' ' ? end + 1 : end;
    cleanMessage = cleanMessage.slice(0, start) + cleanMessage.slice(stripEnd);
  }
  cleanMessage = cleanMessage.trim();
  if (!cleanMessage) cleanMessage = message.trim(); // Fallback: all text was @mentions

  return { characters, cleanMessage };
}
