/**
 * Storage backend factory.
 *
 * Adopted from myDrive's getStorageActions() pattern
 * (mydrive-reference/backend/services/chunk-service/actions/helper-actions.ts).
 *
 * Returns a backend implementation based on environment configuration.
 * Cycle 1: only `local`. S3 is the next backend to plug in.
 */

import { localBackend } from './local-backend';
import type { IStorageBackend } from './types';

const BACKEND = process.env.COCREATORS_STORAGE_BACKEND ?? 'local';

export function getStorageBackend(name?: string): IStorageBackend {
  const target = (name ?? BACKEND).toLowerCase();
  if (target === 'local') return localBackend;
  // Future:
  //   if (target === 's3') return s3Backend;
  throw new Error(`Unknown storage backend: ${target}`);
}

export type { IStorageBackend } from './types';
export { localBackend, ensureStorageDirs, thumbnailPath } from './local-backend';
