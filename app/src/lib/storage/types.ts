/**
 * Storage abstraction adopted from myDrive's chunk-service/store-types.ts pattern.
 *
 * Pluggable backends so we can switch from local filesystem to S3 (or MinIO)
 * without touching upload/download/share routes.
 *
 * Reference: mydrive-reference/backend/services/chunk-service/store-types.ts
 */

export interface StorageGetParams {
  key: string; // identifier for the stored object (random nonce, not filename)
}

export interface StorageRangeParams extends StorageGetParams {
  start: number;
  end: number;
}

export interface StoragePutResult {
  key: string;
  sizeBytes: number;
}

export interface IStorageBackend {
  /** Stream the entire object */
  createReadStream(params: StorageGetParams): NodeJS.ReadableStream;
  /** Stream a byte range (used for HTTP range requests / video streaming) */
  createReadStreamWithRange(
    params: StorageRangeParams
  ): NodeJS.ReadableStream;
  /** Persist a buffer to storage. Returns the storage key. */
  putBuffer(buffer: Buffer, suggestedKey?: string): Promise<StoragePutResult>;
  /** Append a chunk buffer to a session-based file (used by chunked uploads) */
  appendChunk(sessionId: string, index: number, buffer: Buffer): Promise<void>;
  /** Finalize a chunked upload session by concatenating all chunks into a final object */
  finalizeChunks(sessionId: string, finalKey: string): Promise<StoragePutResult>;
  /** Permanent delete */
  remove(params: StorageGetParams): Promise<void>;
  /** Stat */
  stat(params: StorageGetParams): Promise<{ sizeBytes: number } | null>;
}
