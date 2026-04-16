/**
 * Local filesystem backend.
 *
 * Adopted from myDrive's FilesystemActions
 * (mydrive-reference/backend/services/chunk-service/actions/file-system-actions.ts).
 *
 * Layout:
 *   <root>/files/<storageKey>            -> finalized objects
 *   <root>/uploads/<sessionId>/<index>   -> upload chunks (deleted after finalize)
 *   <root>/thumbnails/<storageKey>.webp  -> generated previews
 */

import { promises as fsp, createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  IStorageBackend,
  StorageGetParams,
  StoragePutResult,
  StorageRangeParams,
} from './types';

const STORAGE_ROOT =
  process.env.COCREATORS_STORAGE_ROOT ??
  path.join(process.cwd(), 'storage', 'knowledge');

const FILES_DIR = path.join(STORAGE_ROOT, 'files');
const UPLOADS_DIR = path.join(STORAGE_ROOT, 'uploads');
const THUMBNAILS_DIR = path.join(STORAGE_ROOT, 'thumbnails');

async function ensureDirs() {
  for (const dir of [FILES_DIR, UPLOADS_DIR, THUMBNAILS_DIR]) {
    await fsp.mkdir(dir, { recursive: true });
  }
}

function resolveFilePath(key: string): string {
  // Defence-in-depth against path traversal
  if (key.includes('..') || key.includes('/') || key.includes('\\')) {
    throw new Error(`Illegal storage key: ${key}`);
  }
  return path.join(FILES_DIR, key);
}

function resolveChunkPath(sessionId: string, index: number): string {
  if (sessionId.includes('..') || sessionId.includes('/')) {
    throw new Error(`Illegal session id: ${sessionId}`);
  }
  return path.join(UPLOADS_DIR, sessionId, `${index}.bin`);
}

class LocalBackend implements IStorageBackend {
  createReadStream(params: StorageGetParams): NodeJS.ReadableStream {
    return createReadStream(resolveFilePath(params.key));
  }

  createReadStreamWithRange(params: StorageRangeParams): NodeJS.ReadableStream {
    return createReadStream(resolveFilePath(params.key), {
      start: params.start,
      end: params.end,
    });
  }

  async putBuffer(
    buffer: Buffer,
    suggestedKey?: string
  ): Promise<StoragePutResult> {
    await ensureDirs();
    const key = suggestedKey ?? crypto.randomBytes(16).toString('hex');
    const fp = resolveFilePath(key);
    await fsp.writeFile(fp, buffer);
    return { key, sizeBytes: buffer.length };
  }

  async appendChunk(
    sessionId: string,
    index: number,
    buffer: Buffer
  ): Promise<void> {
    await ensureDirs();
    const sessionDir = path.join(UPLOADS_DIR, sessionId);
    await fsp.mkdir(sessionDir, { recursive: true });
    await fsp.writeFile(resolveChunkPath(sessionId, index), buffer);
  }

  async finalizeChunks(
    sessionId: string,
    finalKey: string
  ): Promise<StoragePutResult> {
    await ensureDirs();
    const sessionDir = path.join(UPLOADS_DIR, sessionId);
    const entries = await fsp.readdir(sessionDir);
    // Numeric sort by chunk index
    entries.sort((a, b) => parseInt(a) - parseInt(b));
    const targetPath = resolveFilePath(finalKey);
    await new Promise<void>((resolve, reject) => {
      const ws = createWriteStream(targetPath);
      ws.on('error', reject);
      ws.on('close', resolve);
      (async () => {
        try {
          for (const entry of entries) {
            const buf = await fsp.readFile(path.join(sessionDir, entry));
            ws.write(buf);
          }
          ws.end();
        } catch (err) {
          reject(err);
        }
      })();
    });
    // Cleanup chunks
    for (const entry of entries) {
      await fsp.unlink(path.join(sessionDir, entry)).catch(() => {});
    }
    await fsp.rmdir(sessionDir).catch(() => {});
    const stat = await fsp.stat(targetPath);
    return { key: finalKey, sizeBytes: stat.size };
  }

  async remove(params: StorageGetParams): Promise<void> {
    await fsp.unlink(resolveFilePath(params.key)).catch(() => {});
  }

  async stat(
    params: StorageGetParams
  ): Promise<{ sizeBytes: number } | null> {
    try {
      const s = await fsp.stat(resolveFilePath(params.key));
      return { sizeBytes: s.size };
    } catch {
      return null;
    }
  }
}

export const localBackend = new LocalBackend();

export function thumbnailPath(storageKey: string): string {
  return path.join(THUMBNAILS_DIR, `${storageKey}.webp`);
}

export function ensureStorageDirs(): Promise<void> {
  return ensureDirs();
}
