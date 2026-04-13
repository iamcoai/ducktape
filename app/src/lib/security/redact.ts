/**
 * Secret redaction for agent output.
 *
 * Scans text for known secret patterns (API keys, tokens, passwords,
 * connection strings) and replaces them with safe placeholders.
 * Applied to all agent output before DB persistence and Socket.IO broadcast.
 *
 * Patterns ported from proven open-source reference implementation.
 */
import { homedir, userInfo } from 'os';

interface SecretPattern {
  re: RegExp;
  replacement: string;
}

// Patterns checked in order; first match wins per position.
const patterns: SecretPattern[] = [
  // AWS access key IDs (always start with AKIA)
  { re: /\bAKIA[0-9A-Z]{16}\b/g, replacement: '[REDACTED AWS KEY]' },

  // AWS secret access keys (40 char base64-ish, preceded by common separator)
  { re: /(?:aws_secret_access_key|secret_?access_?key)\s*[=:]\s*[A-Za-z0-9/+=]{40}/gi, replacement: '[REDACTED AWS SECRET]' },

  // PEM private keys (multi-line)
  { re: /-----BEGIN[A-Z\s]*PRIVATE KEY-----[\s\S]*?-----END[A-Z\s]*PRIVATE KEY-----/g, replacement: '[REDACTED PRIVATE KEY]' },

  // GitHub tokens (classic PAT, fine-grained, OAuth, etc.)
  { re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{36,255}\b/g, replacement: '[REDACTED GITHUB TOKEN]' },

  // OpenAI / Anthropic API keys
  { re: /\bsk-[A-Za-z0-9_-]{20,}\b/g, replacement: '[REDACTED API KEY]' },

  // Slack tokens
  { re: /\bxox[bporas]-[A-Za-z0-9-]{10,}\b/g, replacement: '[REDACTED SLACK TOKEN]' },

  // GitLab personal access tokens
  { re: /\bglpat-[A-Za-z0-9_-]{20,}\b/g, replacement: '[REDACTED GITLAB TOKEN]' },

  // JWT tokens (three base64url segments)
  { re: /\bey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: '[REDACTED JWT]' },

  // Generic "Bearer <token>" in output
  { re: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*\b/gi, replacement: 'Bearer [REDACTED]' },

  // Connection strings with embedded passwords
  { re: /(?:postgres|mysql|mongodb|redis|amqp)(?:ql)?:\/\/[^:\s]+:[^@\s]+@/gi, replacement: '[REDACTED CONNECTION STRING]@' },

  // Generic key=value patterns for common secret env var names
  { re: /(?:API_KEY|API_SECRET|SECRET_KEY|SECRET|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|DATABASE_URL|DB_PASSWORD|DB_URL|REDIS_URL|PASSWORD|TOKEN)\s*[=:]\s*\S+/gi, replacement: '[REDACTED CREDENTIAL]' },
];

// Home directory + username for path redaction (resolved once at module load)
let homeDirectory = '';
let currentUsername = '';
try {
  homeDirectory = homedir();
  currentUsername = userInfo().username;
} catch {
  // Running in edge runtime or restricted env — skip path redaction
}

/**
 * Scan text for known secret patterns and replace with safe placeholders.
 * Also masks the local user's home directory path.
 */
export function redactText(s: string): string {
  for (const p of patterns) {
    // Reset lastIndex for global regexes
    p.re.lastIndex = 0;
    s = s.replace(p.re, p.replacement);
  }

  // Redact home directory paths (e.g. /Users/john/ → /Users/****/)
  if (homeDirectory && currentUsername) {
    const masked = homeDirectory.replace(currentUsername, '****');
    s = s.replaceAll(homeDirectory, masked);
  }

  return s;
}

/**
 * Redact all string values in a key-value map.
 * Non-string values are preserved as-is.
 */
export function redactMap(m: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(m)) {
    out[k] = typeof v === 'string' ? redactText(v) : v;
  }
  return out;
}
