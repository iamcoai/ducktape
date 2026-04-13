export const DEFAULT_ALLOWED_TYPES: readonly string[] = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/markdown',
  'text/plain',
  'application/json',
  'text/csv',
  'text/html',
];

export function parseAllowedTypes(raw: string | undefined): string[] {
  if (!raw) return [...DEFAULT_ALLOWED_TYPES];
  const parsed = raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0);
  return parsed.length > 0 ? parsed : [...DEFAULT_ALLOWED_TYPES];
}

export function matchesContentType(contentType: string, allowedPatterns: string[]): boolean {
  const normalized = contentType.toLowerCase();
  return allowedPatterns.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.endsWith('/*') || pattern.endsWith('.*')) {
      return normalized.startsWith(pattern.slice(0, -1));
    }
    return normalized === pattern;
  });
}

const allowedPatterns = parseAllowedTypes(process.env.PAPERCLIP_ALLOWED_ATTACHMENT_TYPES);

export function isAllowedContentType(contentType: string): boolean {
  return matchesContentType(contentType, allowedPatterns);
}

export const MAX_ATTACHMENT_BYTES =
  Number(process.env.PAPERCLIP_ATTACHMENT_MAX_BYTES) || 10 * 1024 * 1024;
