/**
 * Portrait Studio storage — dedicated layer alongside Knowledge's LocalBackend.
 *
 * LocalBackend flattens keys (no slashes) because it serves one namespace.
 * Portrait Studio uses nested keys `portrait/<characterId>/<cuid>.png` so
 * we can browse by character on disk; we therefore skip LocalBackend and
 * write directly to the portrait/clip/refs subtree.
 *
 * Layout (under `app/storage/`):
 *   portrait/<characterId>/<cuid>.png       finalized portraits
 *   portrait/<characterId>/<cuid>.webp      256×256 thumb
 *   portrait/refs/<cuid>.<ext>              ref uploads
 *   clip/<characterId>/<cuid>.mp4           finalized clips
 *   clip/<characterId>/<cuid>.webp          static poster
 */

import { promises as fsp, createReadStream } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const STORAGE_ROOT = process.env.COCREATORS_PORTRAIT_STORAGE_ROOT ??
  path.join(process.cwd(), 'storage');

const PORTRAIT_DIR = path.join(STORAGE_ROOT, 'portrait');
const REF_DIR = path.join(PORTRAIT_DIR, 'refs');
const CLIP_DIR = path.join(STORAGE_ROOT, 'clip');

function cuid(): string {
  return crypto.randomBytes(12).toString('hex');
}

function assertSafeId(id: string): void {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error(`Illegal portrait storage id: ${id}`);
  }
}

function assertSafeKey(key: string): void {
  // allow nested: portrait/alex/abc.png  — but never ..
  if (key.includes('..') || key.includes('\\')) {
    throw new Error(`Illegal storage key: ${key}`);
  }
}

async function ensureDir(p: string): Promise<void> {
  await fsp.mkdir(p, { recursive: true });
}

export function resolvePortraitPath(key: string): string {
  assertSafeKey(key);
  return path.join(STORAGE_ROOT, key);
}

export interface SavePortraitResult {
  key: string;        // e.g. "portrait/alex/abcdef.png"
  previewKey: string; // e.g. "portrait/alex/abcdef.webp"
  sizeBytes: number;
}

export async function savePortraitBuffer(
  characterId: string,
  buf: Buffer
): Promise<SavePortraitResult> {
  assertSafeId(characterId);
  const dir = path.join(PORTRAIT_DIR, characterId);
  await ensureDir(dir);
  const id = cuid();
  const key = `portrait/${characterId}/${id}.png`;
  const previewKey = `portrait/${characterId}/${id}.webp`;
  await fsp.writeFile(resolvePortraitPath(key), buf);
  // Generate thumb; don't block on failure.
  try {
    const thumb = await sharp(buf)
      .resize(256, 256, { fit: 'cover' })
      .webp({ quality: 80 })
      .toBuffer();
    await fsp.writeFile(resolvePortraitPath(previewKey), thumb);
  } catch (err) {
    console.warn('[portrait-studio] preview generation failed', err);
  }
  return { key, previewKey, sizeBytes: buf.length };
}

export interface SaveClipResult {
  key: string;        // e.g. "clip/alex/abcdef.mp4"
  posterKey: string;  // e.g. "clip/alex/abcdef.webp"
  sizeBytes: number;
}

export async function saveClipBuffer(
  characterId: string,
  buf: Buffer,
  posterBuf?: Buffer
): Promise<SaveClipResult> {
  assertSafeId(characterId);
  const dir = path.join(CLIP_DIR, characterId);
  await ensureDir(dir);
  const id = cuid();
  const key = `clip/${characterId}/${id}.mp4`;
  const posterKey = `clip/${characterId}/${id}.webp`;
  await fsp.writeFile(resolvePortraitPath(key), buf);

  // Static gradient poster fallback (we don't bundle ffmpeg).
  const poster = posterBuf ?? (await buildFallbackPoster());
  await fsp.writeFile(resolvePortraitPath(posterKey), poster);

  return { key, posterKey, sizeBytes: buf.length };
}

async function buildFallbackPoster(): Promise<Buffer> {
  // 512×512 blue→purple gradient rendered via sharp raw pixels.
  const w = 512;
  const h = 512;
  const buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = y / h;
      const r = Math.round(0x3b + (0x8b - 0x3b) * t);
      const g = Math.round(0xa7 + (0x5c - 0xa7) * t);
      const b = Math.round(0xe0 + (0xf6 - 0xe0) * t);
      const i = (y * w + x) * 3;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
    }
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } })
    .webp({ quality: 70 })
    .toBuffer();
}

export interface SaveRefResult {
  key: string;        // "portrait/refs/abcdef.png"
  absoluteUrl: string;
  sizeBytes: number;
}

export async function saveRefBuffer(
  buf: Buffer,
  ext = 'png'
): Promise<SaveRefResult> {
  await ensureDir(REF_DIR);
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 4) || 'bin';
  const id = cuid();
  const key = `portrait/refs/${id}.${safeExt}`;
  await fsp.writeFile(resolvePortraitPath(key), buf);
  const base = process.env.PUBLIC_BASE_URL ?? 'http://localhost:3000';
  const absoluteUrl = `${base}/api/portrait-studio/ref-image/${encodeURIComponent(key)}`;
  return { key, absoluteUrl, sizeBytes: buf.length };
}

export function openPortraitStream(key: string): NodeJS.ReadableStream {
  return createReadStream(resolvePortraitPath(key));
}

export function openClipStream(
  key: string,
  range?: { start: number; end: number }
): NodeJS.ReadableStream {
  if (range) {
    return createReadStream(resolvePortraitPath(key), {
      start: range.start,
      end: range.end,
    });
  }
  return createReadStream(resolvePortraitPath(key));
}

export function openRefStream(key: string): NodeJS.ReadableStream {
  return createReadStream(resolvePortraitPath(key));
}

export async function statPortrait(
  key: string
): Promise<{ sizeBytes: number } | null> {
  try {
    const s = await fsp.stat(resolvePortraitPath(key));
    return { sizeBytes: s.size };
  } catch {
    return null;
  }
}

export async function readPortraitBuffer(key: string): Promise<Buffer> {
  return fsp.readFile(resolvePortraitPath(key));
}

export async function removePortrait(key: string): Promise<void> {
  await fsp.unlink(resolvePortraitPath(key)).catch(() => {});
}

/** Use base64 data URIs when PUBLIC_BASE_URL is localhost (fal's servers can't reach us). */
export function shouldUseDataUris(): boolean {
  if (process.env.FAL_USE_DATA_URIS === 'false') return false;
  if (process.env.FAL_USE_DATA_URIS === 'true') return true;
  const base = process.env.PUBLIC_BASE_URL ?? '';
  return (
    base.startsWith('http://localhost') ||
    base.startsWith('http://127.') ||
    base === ''
  );
}

export function bufferToDataUri(buf: Buffer, mime = 'image/png'): string {
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/** Sign a short-lived signed query for ref-image URLs used by fal. */
export function signRefUrl(
  key: string,
  secret: string,
  expSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + expSeconds;
  const payload = `${key}:${exp}`;
  const sig = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')
    .slice(0, 32);
  return `sig=${sig}&exp=${exp}`;
}

export function verifyRefSig(
  key: string,
  secret: string,
  sig: string,
  exp: number
): boolean {
  if (exp < Math.floor(Date.now() / 1000)) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${key}:${exp}`)
    .digest('hex')
    .slice(0, 32);
  return expected === sig;
}
