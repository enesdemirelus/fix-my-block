import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const UPLOADS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
mkdirSync(UPLOADS_DIR, { recursive: true });

export type ImageMediaType = 'image/jpeg' | 'image/png';

const TOKEN_RE = /^[a-f0-9]{32}$/;
const EXT: Record<ImageMediaType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png' };

export class PhotoError extends Error {}

/** Detects JPEG / PNG from magic bytes. */
export function detectMediaType(buf: Buffer): ImageMediaType | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return 'image/png';
  return null;
}

/** Decodes base64 (with or without a data: prefix) and checks it is a JPEG or PNG. */
export function decodePhoto(base64: string): Buffer {
  const clean = base64.replace(/^data:[^,]*,/, '');
  const buf = Buffer.from(clean, 'base64');
  if (buf.length === 0 || !detectMediaType(buf)) {
    throw new PhotoError("That photo didn't come through. Please try taking it again.");
  }
  return buf;
}

/**
 * Removes EXIF/XMP/comment segments (APP1-APP15, COM) from a JPEG so uploads carry no GPS,
 * device make/model, or timestamps. Returns the input unchanged if the structure looks odd.
 */
export function stripJpegMetadata(buf: Buffer): Buffer {
  if (detectMediaType(buf) !== 'image/jpeg') return buf;
  const parts: Buffer[] = [buf.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xff) return buf;
    const marker = buf[i + 1]!;
    if (marker === 0xda) {
      parts.push(buf.subarray(i)); // start of scan: copy the rest verbatim
      return Buffer.concat(parts);
    }
    const len = buf.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > buf.length) return buf;
    const drop = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!drop) parts.push(buf.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  return buf;
}

/** Saves a photo under a random token (metadata stripped). Returns the token and the public URL. */
export async function savePhoto(buf: Buffer): Promise<{ token: string; photoUrl: string }> {
  const mediaType = detectMediaType(buf);
  if (!mediaType) throw new PhotoError("That photo didn't come through. Please try taking it again.");
  const token = randomBytes(16).toString('hex');
  const file = `${token}.${EXT[mediaType]}`;
  await writeFile(path.join(UPLOADS_DIR, file), mediaType === 'image/jpeg' ? stripJpegMetadata(buf) : buf);
  return { token, photoUrl: `/uploads/${file}` };
}

/** Resolves a token we issued to its public URL, or null if invalid/unknown. Safe against path traversal. */
export function photoUrlForToken(token: string): string | null {
  if (!TOKEN_RE.test(token)) return null;
  for (const ext of Object.values(EXT)) {
    if (existsSync(path.join(UPLOADS_DIR, `${token}.${ext}`))) return `/uploads/${token}.${ext}`;
  }
  return null;
}

/** Reads the bytes behind a "/uploads/..." URL. Returns null if missing or outside the uploads dir. */
export async function readPhotoByUrl(photoUrl: string | null): Promise<Buffer | null> {
  if (!photoUrl || !photoUrl.startsWith("/uploads/")) return null;
  const full = path.resolve(UPLOADS_DIR, '.' + photoUrl.slice('/uploads'.length));
  if (!full.startsWith(UPLOADS_DIR + path.sep)) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}
