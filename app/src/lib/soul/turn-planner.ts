/**
 * Turn Planner — decides WHO responds to a user message and in WHAT ORDER.
 *
 * This is the heart of the Slack-style team chat. A single user message can
 * trigger one or many characters to respond, and the rules that decide are:
 *
 *   Rule 1 (highest priority): explicit @mentions
 *     -> Only those characters respond, in order of appearance in the message.
 *
 *   Rule 2: team broadcast keyword + existing session team
 *     -> All session team members respond, in their picker order.
 *     -> Triggered by "team", "jullie", "iedereen", "wat vinden jullie", etc.
 *
 *   Rule 3: last speaker continuity
 *     -> When the message is a conversational follow-up (no mention, no
 *        broadcast keyword) and there is a last-speaker, only that character
 *        responds. Keeps threads coherent without spamming the whole team.
 *
 *   Rule 4: first turn with session team but no mention and no keyword
 *     -> All session team members respond. This is the common case when the
 *        picker has just been used and the user sends the opening message.
 *
 *   Rule 5: empty state
 *     -> Returns an empty plan. The socket server emits `chat:hint` so the
 *        UI can prompt the user to pick a teammate.
 *
 * The planner is a PURE function — no I/O, no async. Easy to unit test.
 */
import { parseAllMentions } from './mentions';
import { isTeamBroadcast } from './team-broadcast';
import { getCharacterById } from '@/lib/chat/character-routing';
import type { CharacterId, PlannedTurn, TurnPlan } from './types';

export interface PlanInput {
  userMessage: string;
  sessionTeamIds: CharacterId[];
  lastSpeakerId: CharacterId | null;
}

export function planTurns(input: PlanInput): TurnPlan {
  const { userMessage, sessionTeamIds, lastSpeakerId } = input;

  const parsed = parseAllMentions(userMessage);

  // ── Rule 1: explicit @mentions win ──
  if (parsed.characters.length > 0) {
    return {
      turns: parsed.characters.map(
        (c): PlannedTurn => ({
          characterId: c.id as CharacterId,
          reason: 'explicit_mention',
          chainDepth: 0,
        })
      ),
      cleanMessage: parsed.cleanMessage,
    };
  }

  const hasTeam = sessionTeamIds.length > 0;
  const teamKeyword = isTeamBroadcast(userMessage);

  // ── Rule 2: team broadcast keyword + session team ──
  if (teamKeyword && hasTeam) {
    return {
      turns: sessionTeamIds
        .filter((id) => !!getCharacterById(id))
        .map(
          (id): PlannedTurn => ({
            characterId: id,
            reason: 'team_broadcast',
            chainDepth: 0,
          })
        ),
      cleanMessage: userMessage,
    };
  }

  // ── Rule 3: last speaker continuity ──
  if (lastSpeakerId && getCharacterById(lastSpeakerId)) {
    return {
      turns: [
        {
          characterId: lastSpeakerId,
          reason: 'last_speaker',
          chainDepth: 0,
        },
      ],
      cleanMessage: userMessage,
    };
  }

  // ── Rule 4: first turn with team, no mention, no keyword ──
  if (hasTeam) {
    return {
      turns: sessionTeamIds
        .filter((id) => !!getCharacterById(id))
        .map(
          (id): PlannedTurn => ({
            characterId: id,
            reason: 'team_broadcast',
            chainDepth: 0,
          })
        ),
      cleanMessage: userMessage,
    };
  }

  // ── Rule 5: empty state ──
  return { turns: [], cleanMessage: userMessage };
}
