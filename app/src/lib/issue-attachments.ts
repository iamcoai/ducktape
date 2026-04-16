import path from 'path';
import { createHash } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';

const STORAGE_ROOT = process.env.COCREATORS_ATTACHMENT_STORAGE_PATH
  ? path.resolve(process.env.COCREATORS_ATTACHMENT_STORAGE_PATH)
  : path.join(process.cwd(), 'storage', 'issue-attachments');

function sanitizeFilename(input: string | null | undefined) {
  const fallback = 'attachment';
  if (!input) return fallback;
  const cleaned = input
    .replace(/[\\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120);
  return cleaned || fallback;
}

function objectKeyToPath(objectKey: string) {
  const segments = objectKey.split('/').filter(Boolean);
  return path.join(STORAGE_ROOT, ...segments);
}

export async function storeIssueAttachment(input: {
  issueId: string;
  objectId: string;
  buffer: Buffer;
  contentType: string;
  originalFilename?: string | null;
}) {
  const filename = sanitizeFilename(input.originalFilename);
  const objectKey = path.posix.join(input.issueId, `${input.objectId}-${filename}`);
  const filePath = objectKeyToPath(objectKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, input.buffer);
  const sha256 = createHash('sha256').update(input.buffer).digest('hex');
  return {
    provider: 'local_fs',
    objectKey,
    contentType: input.contentType,
    byteSize: input.buffer.byteLength,
    sha256,
    originalFilename: input.originalFilename ?? null,
  };
}

export async function readIssueAttachment(objectKey: string) {
  const filePath = objectKeyToPath(objectKey);
  return readFile(filePath);
}

export async function deleteIssueAttachment(objectKey: string) {
  const filePath = objectKeyToPath(objectKey);
  await unlink(filePath);
}

export function attachmentContentPath(attachmentId: string) {
  return `/api/attachments/${attachmentId}/content`;
}
