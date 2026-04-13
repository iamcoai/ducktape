export const ISSUE_DOCUMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

export function normalizeIssueDocumentKey(rawKey: string) {
  const normalized = rawKey.trim().toLowerCase();
  if (!normalized || !ISSUE_DOCUMENT_KEY_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}
