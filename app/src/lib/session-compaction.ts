/**
 * Session Compaction — translated from claw-code-main/rust/crates/runtime/src/compact.rs
 *
 * Summarises older messages into a compact system-level summary so long chats
 * don't exceed the provider context window. Recent messages are preserved verbatim.
 */

// ── Constants ────────────────────────────────────────────────────────────────

const COMPACT_CONTINUATION_PREAMBLE =
  'This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.\n\n';
const COMPACT_RECENT_MESSAGES_NOTE = 'Recent messages are preserved verbatim.';
const COMPACT_DIRECT_RESUME_INSTRUCTION =
  'Continue the conversation from where it left off without asking the user any further questions. Resume directly — do not acknowledge the summary, do not recap what was happening, and do not preface with continuation text.';

// ── Types ────────────────────────────────────────────────────────────────────

export interface CompactionMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | Array<{ type: string; text?: string; [key: string]: unknown }>;
}

export interface CompactionConfig {
  preserveRecentMessages: number;
  maxEstimatedTokens: number;
}

export interface CompactionResult {
  summary: string;
  formattedSummary: string;
  compactedMessages: CompactionMessage[];
  removedMessageCount: number;
}

export const DEFAULT_COMPACTION_CONFIG: CompactionConfig = {
  preserveRecentMessages: 4,
  maxEstimatedTokens: 10_000,
};

// ── Token estimation ─────────────────────────────────────────────────────────

function getMessageText(message: CompactionMessage): string {
  if (typeof message.content === 'string') return message.content;
  return message.content
    .map((block) => (block.text ?? JSON.stringify(block)))
    .join(' ');
}

function estimateMessageTokens(message: CompactionMessage): number {
  return Math.floor(getMessageText(message).length / 4) + 1;
}

export function estimateSessionTokens(messages: CompactionMessage[]): number {
  return messages.reduce((sum, m) => sum + estimateMessageTokens(m), 0);
}

// ── Compaction check ─────────────────────────────────────────────────────────

function compactedSummaryPrefixLen(messages: CompactionMessage[]): number {
  return extractExistingCompactedSummary(messages[0]) !== null ? 1 : 0;
}

export function shouldCompact(
  messages: CompactionMessage[],
  config: CompactionConfig = DEFAULT_COMPACTION_CONFIG,
): boolean {
  const start = compactedSummaryPrefixLen(messages);
  const compactable = messages.slice(start);

  return (
    compactable.length > config.preserveRecentMessages &&
    compactable.reduce((sum, m) => sum + estimateMessageTokens(m), 0) >=
      config.maxEstimatedTokens
  );
}

// ── Summary helpers ──────────────────────────────────────────────────────────

function truncateSummary(content: string, maxChars: number): string {
  if (content.length <= maxChars) return content;
  return content.slice(0, maxChars) + '…';
}

function extractTagBlock(content: string, tag: string): string | null {
  const start = `<${tag}>`;
  const end = `</${tag}>`;
  const startIdx = content.indexOf(start);
  if (startIdx === -1) return null;
  const afterStart = startIdx + start.length;
  const endIdx = content.indexOf(end, afterStart);
  if (endIdx === -1) return null;
  return content.slice(afterStart, endIdx);
}

function stripTagBlock(content: string, tag: string): string {
  const start = `<${tag}>`;
  const end = `</${tag}>`;
  const startIdx = content.indexOf(start);
  const endIdx = content.indexOf(end);
  if (startIdx === -1 || endIdx === -1) return content;
  return content.slice(0, startIdx) + content.slice(endIdx + end.length);
}

function collapseBlankLines(content: string): string {
  const lines = content.split('\n');
  const result: string[] = [];
  let lastBlank = false;
  for (const line of lines) {
    const isBlank = line.trim() === '';
    if (isBlank && lastBlank) continue;
    result.push(line);
    lastBlank = isBlank;
  }
  return result.join('\n');
}

export function formatCompactSummary(summary: string): string {
  const withoutAnalysis = stripTagBlock(summary, 'analysis');
  const summaryContent = extractTagBlock(withoutAnalysis, 'summary');
  const formatted = summaryContent
    ? withoutAnalysis.replace(
        `<summary>${summaryContent}</summary>`,
        `Summary:\n${summaryContent.trim()}`,
      )
    : withoutAnalysis;
  return collapseBlankLines(formatted).trim();
}

export function getCompactContinuationMessage(
  summary: string,
  suppressFollowUpQuestions: boolean,
  recentMessagesPreserved: boolean,
): string {
  let base = `${COMPACT_CONTINUATION_PREAMBLE}${formatCompactSummary(summary)}`;

  if (recentMessagesPreserved) {
    base += `\n\n${COMPACT_RECENT_MESSAGES_NOTE}`;
  }

  if (suppressFollowUpQuestions) {
    base += `\n${COMPACT_DIRECT_RESUME_INSTRUCTION}`;
  }

  return base;
}

// ── Summarise messages ───────────────────────────────────────────────────────

function firstTextBlock(message: CompactionMessage): string | null {
  const text = getMessageText(message).trim();
  return text || null;
}

function collectRecentRoleSummaries(
  messages: CompactionMessage[],
  role: CompactionMessage['role'],
  limit: number,
): string[] {
  return messages
    .filter((m) => m.role === role)
    .reverse()
    .map((m) => firstTextBlock(m))
    .filter((t): t is string => t !== null)
    .slice(0, limit)
    .map((t) => truncateSummary(t, 160))
    .reverse();
}

function inferPendingWork(messages: CompactionMessage[]): string[] {
  return messages
    .slice()
    .reverse()
    .map((m) => firstTextBlock(m))
    .filter((t): t is string => t !== null)
    .filter((text) => {
      const lower = text.toLowerCase();
      return (
        lower.includes('todo') ||
        lower.includes('next') ||
        lower.includes('pending') ||
        lower.includes('follow up') ||
        lower.includes('remaining')
      );
    })
    .slice(0, 3)
    .map((t) => truncateSummary(t, 160))
    .reverse();
}

function hasInterestingExtension(candidate: string): boolean {
  const ext = candidate.split('.').pop()?.toLowerCase() ?? '';
  return ['rs', 'ts', 'tsx', 'js', 'json', 'md', 'prisma'].includes(ext);
}

function extractFileCandidates(content: string): string[] {
  return content
    .split(/\s+/)
    .map((token) => token.replace(/^[,.:;)("'`]+|[,.:;)("'`]+$/g, ''))
    .filter((c) => c.includes('/') && hasInterestingExtension(c));
}

function collectKeyFiles(messages: CompactionMessage[]): string[] {
  const files = messages
    .flatMap((m) => extractFileCandidates(getMessageText(m)));
  const unique = [...new Set(files)].sort();
  return unique.slice(0, 8);
}

function inferCurrentWork(messages: CompactionMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const text = firstTextBlock(messages[i]);
    if (text) return truncateSummary(text, 200);
  }
  return null;
}

function summarizeMessages(messages: CompactionMessage[]): string {
  const userCount = messages.filter((m) => m.role === 'user').length;
  const assistantCount = messages.filter((m) => m.role === 'assistant').length;
  const toolCount = messages.filter((m) => m.role === 'tool').length;

  const lines: string[] = [
    '<summary>',
    'Conversation summary:',
    `- Scope: ${messages.length} earlier messages compacted (user=${userCount}, assistant=${assistantCount}, tool=${toolCount}).`,
  ];

  const recentUserRequests = collectRecentRoleSummaries(messages, 'user', 3);
  if (recentUserRequests.length > 0) {
    lines.push('- Recent user requests:');
    recentUserRequests.forEach((r) => lines.push(`  - ${r}`));
  }

  const pendingWork = inferPendingWork(messages);
  if (pendingWork.length > 0) {
    lines.push('- Pending work:');
    pendingWork.forEach((p) => lines.push(`  - ${p}`));
  }

  const keyFiles = collectKeyFiles(messages);
  if (keyFiles.length > 0) {
    lines.push(`- Key files referenced: ${keyFiles.join(', ')}.`);
  }

  const currentWork = inferCurrentWork(messages);
  if (currentWork) {
    lines.push(`- Current work: ${currentWork}`);
  }

  lines.push('- Key timeline:');
  for (const message of messages) {
    const text = getMessageText(message);
    lines.push(`  - ${message.role}: ${truncateSummary(text, 160)}`);
  }

  lines.push('</summary>');
  return lines.join('\n');
}

// ── Merge summaries ──────────────────────────────────────────────────────────

function extractSummaryHighlights(summary: string): string[] {
  const lines: string[] = [];
  let inTimeline = false;

  for (const line of formatCompactSummary(summary).split('\n')) {
    const trimmed = line.trimEnd();
    if (!trimmed || trimmed === 'Summary:' || trimmed === 'Conversation summary:') continue;
    if (trimmed === '- Key timeline:') { inTimeline = true; continue; }
    if (inTimeline) continue;
    lines.push(trimmed);
  }

  return lines;
}

function extractSummaryTimeline(summary: string): string[] {
  const lines: string[] = [];
  let inTimeline = false;

  for (const line of formatCompactSummary(summary).split('\n')) {
    const trimmed = line.trimEnd();
    if (trimmed === '- Key timeline:') { inTimeline = true; continue; }
    if (!inTimeline) continue;
    if (!trimmed) break;
    lines.push(trimmed);
  }

  return lines;
}

function mergeCompactSummaries(existingSummary: string | null, newSummary: string): string {
  if (!existingSummary) return newSummary;

  const previousHighlights = extractSummaryHighlights(existingSummary);
  const newFormattedSummary = formatCompactSummary(newSummary);
  const newHighlights = extractSummaryHighlights(newFormattedSummary);
  const newTimeline = extractSummaryTimeline(newFormattedSummary);

  const lines: string[] = ['<summary>', 'Conversation summary:'];

  if (previousHighlights.length > 0) {
    lines.push('- Previously compacted context:');
    previousHighlights.forEach((l) => lines.push(`  ${l}`));
  }

  if (newHighlights.length > 0) {
    lines.push('- Newly compacted context:');
    newHighlights.forEach((l) => lines.push(`  ${l}`));
  }

  if (newTimeline.length > 0) {
    lines.push('- Key timeline:');
    newTimeline.forEach((l) => lines.push(`  ${l}`));
  }

  lines.push('</summary>');
  return lines.join('\n');
}

// ── Extract existing summary ─────────────────────────────────────────────────

function extractExistingCompactedSummary(message: CompactionMessage | undefined): string | null {
  if (!message || message.role !== 'system') return null;

  const text = firstTextBlock(message);
  if (!text) return null;

  if (!text.startsWith(COMPACT_CONTINUATION_PREAMBLE)) return null;

  let summary = text.slice(COMPACT_CONTINUATION_PREAMBLE.length);
  const recentNote = `\n\n${COMPACT_RECENT_MESSAGES_NOTE}`;
  const resumeNote = `\n${COMPACT_DIRECT_RESUME_INSTRUCTION}`;

  const recentIdx = summary.indexOf(recentNote);
  if (recentIdx !== -1) summary = summary.slice(0, recentIdx);

  const resumeIdx = summary.indexOf(resumeNote);
  if (resumeIdx !== -1) summary = summary.slice(0, resumeIdx);

  return summary.trim();
}

// ── Main compaction entry point ───────────────────────────────────────────────

export function compactMessages(
  messages: CompactionMessage[],
  config: CompactionConfig = DEFAULT_COMPACTION_CONFIG,
): CompactionResult {
  if (!shouldCompact(messages, config)) {
    return {
      summary: '',
      formattedSummary: '',
      compactedMessages: messages,
      removedMessageCount: 0,
    };
  }

  const existingSummary = extractExistingCompactedSummary(messages[0]);
  const compactedPrefixLen = existingSummary !== null ? 1 : 0;
  const keepFrom = Math.max(messages.length - config.preserveRecentMessages, compactedPrefixLen);
  const removed = messages.slice(compactedPrefixLen, keepFrom);
  const preserved = messages.slice(keepFrom);

  const summary = mergeCompactSummaries(existingSummary, summarizeMessages(removed));
  const formattedSummary = formatCompactSummary(summary);
  const continuation = getCompactContinuationMessage(summary, true, preserved.length > 0);

  const compactedMessages: CompactionMessage[] = [
    { role: 'system', content: continuation },
    ...preserved,
  ];

  return {
    summary,
    formattedSummary,
    compactedMessages,
    removedMessageCount: removed.length,
  };
}
