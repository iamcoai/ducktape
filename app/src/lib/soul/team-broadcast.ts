/**
 * Team broadcast keyword detection.
 *
 * Determines whether a user message is addressed to "the whole team" rather
 * than a specific character. Pattern-based for predictability and zero LLM
 * overhead. Covers Dutch and English triggers.
 *
 * If this proves too rigid, upgrade to an AI coordinator call in Phase 2.
 */

const TEAM_TRIGGER_PATTERNS: RegExp[] = [
  // Dutch
  /\bteam\b/i,
  /\bjullie\b/i,
  /\biedereen\b/i,
  /\ballemaal\b/i,
  /\bwie\s+(van\s+jullie|weet|kan|heeft|denkt|vindt)/i,
  /\bwat\s+vinden\s+jullie\b/i,
  /\bwat\s+denken\s+jullie\b/i,
  /\bwat\s+zeggen\s+jullie\b/i,
  /\bhoe\s+zien\s+jullie\b/i,
  /\bcrew\b/i,

  // English (some users mix)
  /\beveryone\b/i,
  /\byou\s+all\b/i,
  /\byall\b/i,
  /\bwhat\s+do\s+you\s+think\b/i,
];

/**
 * True if the message semantically addresses the whole team.
 */
export function isTeamBroadcast(message: string): boolean {
  return TEAM_TRIGGER_PATTERNS.some((re) => re.test(message));
}
