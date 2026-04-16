/**
 * Soul System — shared types
 *
 * The soul layer is COCREATORS's identity substrate. Each of the 12 AI medewerkers
 * is assembled at runtime from a character template (`/soul/characters/{id}.md`)
 * + dynamic user/company context injected from the database.
 *
 * This file defines the contract between the template loader, the assembler,
 * and the turn orchestrator that drives the Socket.IO chat.
 */

/** The 12 canonical character ids — source of truth is `app/src/lib/onboard/team.ts` */
export type CharacterId =
  | 'alex' | 'linn'
  | 'sanne' | 'lisa' | 'max' | 'tim'
  | 'mark' | 'kevin' | 'jess' | 'sophie' | 'tom' | 'victor'
  // Dev Team
  | 'ravi' | 'daan' | 'eva' | 'nina';

/** Runtime UserContext — populated from User table (extended with soul fields) */
export interface UserContext {
  name: string;
  role: string;
  language: 'nl' | 'en';
  goals: string[];
  communicationStyle: string;
  notes: string;
}

/** Runtime CompanyContext — populated from BrandConfig */
export interface CompanyContext {
  name: string;
  website: string;
  industry: string;
  products: string[];
  valueProposition: string;
  toneOfVoice: string;
  targetAudience: string[];
  usps: string[];
  scrapedSummary: string;
  scrapedAt: Date | null;
}

/** Why a character is speaking in a turn — drives subtle UI affordances */
export type TurnReason =
  | 'explicit_mention'   // user @mentioned this character
  | 'team_broadcast'     // user asked the whole team
  | 'last_speaker'       // conversational continuity
  | 'handoff';           // another character called this one

/** A single planned turn — one character, one reason, one spot in the queue */
export interface PlannedTurn {
  characterId: CharacterId;
  reason: TurnReason;
  chainDepth: 0 | 1;     // 0 = original, 1 = handoff reply
  contextHint?: string;  // prefix for handoff replies ("Max heeft jou aangeroepen:")
  handoffBody?: string;  // body from the >>> @id ... >>> end block
  fromCharacterId?: CharacterId; // who triggered this handoff
}

/** Output of the planner */
export interface TurnPlan {
  turns: PlannedTurn[];
  cleanMessage: string;  // user message with @Name tokens stripped
}

/** Handoff block parsed from a character response */
export interface HandoffBlock {
  targetId: string;
  body: string;
  startIndex: number;
  endIndex: number;
}
