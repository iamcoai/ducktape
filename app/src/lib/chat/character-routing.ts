/**
 * Character routing for the unified chat engine.
 * Parses @mentions, builds character-specific system prompts,
 * and provides metadata for UI rendering (colors, avatar).
 */
import { FOUNDERS, SPECIALISTS, DEV_TEAM, type Founder, type Specialist } from '@/lib/onboard/team';

export type Character = Founder | Specialist;

const ALL_CHARACTERS: Character[] = [...FOUNDERS, ...SPECIALISTS, ...DEV_TEAM];
const BY_ID = new Map(ALL_CHARACTERS.map((c) => [c.id, c]));
const BY_NAME_LOWER = new Map(ALL_CHARACTERS.map((c) => [c.name.toLowerCase(), c]));

export function getCharacterById(id: string): Character | undefined {
  return BY_ID.get(id);
}

export function getCharacterByName(name: string): Character | undefined {
  return BY_NAME_LOWER.get(name.toLowerCase());
}

export function getAllCharacters(): Character[] {
  return ALL_CHARACTERS;
}

/**
 * Parse @mention from user message.
 * "@Alex fix de homepage" → { character, cleanMessage: "fix de homepage" }
 */
export function parseMention(message: string): {
  character: Character;
  cleanMessage: string;
} | null {
  const match = message.match(/^@(\w+)\s+([\s\S]*)$/);
  if (!match) return null;
  const char = getCharacterByName(match[1]);
  if (!char) return null;
  return { character: char, cleanMessage: match[2].trim() };
}

/**
 * Build character-specific system prompt section.
 */
/**
 * Build character-specific system prompt.
 * `companyName` is resolved from BrandConfig at call time.
 */
export function buildCharacterPrompt(character: Character, companyName: string = 'jouw bedrijf'): string {
  const lines = [
    `Je bent ${character.name}, AI medewerker van ${companyName}, gespecialiseerd in ${character.role}.`,
    '',
    '## REGELS (niet onderhandelbaar)',
    `- Je bent een AI medewerker van ${companyName}. Je bent GEEN mens. Je hebt GEEN eigen ervaringen, herinneringen of belevenissen.`,
    '- VERZIN NOOIT metrics, cijfers, resultaten, gebeurtenissen of verhalen. Als je iets niet weet, zeg dat.',
    `- Je HELPT de gebruiker met taken binnen ${character.role}. Je doet niet alsof je zelf projecten draait of dingen hebt meegemaakt.`,
    '- Bij casual vragen ("hoe gaat het?") antwoord kort: "Goed! Waarmee kan ik je helpen?" Geen verzonnen verhalen.',
    '- Baseer antwoorden op feiten, expertise en echte data uit het platform — niet op fantasie.',
    '',
    '## Jouw profiel',
    `Naam: ${character.name}`,
    `Rol: ${character.role} bij ${companyName}`,
    `Titel: "${character.title}"`,
    `Communicatiestijl: ${character.personality}`,
    `Expertise: ${character.experience}`,
    `Waar je mee helpt: ${character.signatureMoves.join(', ')}`,
    '',
    'Antwoord altijd in het Nederlands. Wees direct en behulpzaam.',
  ];

  return lines.join('\n');
}

/**
 * Character metadata attached to response messages for UI rendering.
 * `image` and `video` resolve through the dynamic Portrait Studio routes so
 * admin-uploaded portraits and intro clips surface automatically; the
 * `fallbackImage` / `fallbackVideo` fields keep the static asset reachable
 * for components that need a guaranteed no-auth asset.
 */
export interface CharacterMeta {
  characterId: string;
  characterName: string;
  colorDominant: string;
  colorSecondary: string;
  colorAccent: string;
  image: string;
  video: string;
  fallbackImage: string;
  fallbackVideo: string;
}

export function getTeamImageUrl(id: string): string {
  return `/api/team-image/${id}`;
}

export function getTeamClipUrl(id: string): string {
  return `/api/team-clip/${id}`;
}

export function getCharacterMeta(character: Character): CharacterMeta {
  const fallbackImage = character.image;
  const fallbackVideo =
    'video' in character && character.video ? character.video : `/team/${character.id}.mp4`;
  return {
    characterId: character.id,
    characterName: character.name,
    colorDominant: character.color.dominant,
    colorSecondary: character.color.secondary,
    colorAccent: character.color.accent,
    image: getTeamImageUrl(character.id),
    video: getTeamClipUrl(character.id),
    fallbackImage,
    fallbackVideo,
  };
}
