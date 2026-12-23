export interface Base64EncodeOptions {
  urlSafe?: boolean;
  wrap76?: boolean;
  /** If provided, prepends `data:<mime>;base64,` (automatically disables line wrapping). */
  dataUriMime?: string;
  onProgress?: (percent: number, message?: string) => void;
  signal?: AbortSignal;
}

export interface Base64DecodeOptions {
  onProgress?: (percent: number, message?: string) => void;
  signal?: AbortSignal;
}

export interface ParsedDataUri {
  isDataUri: boolean;
  mimeType: string | null;
  payload: string;
}

export interface DetectedFileType {
  mimeType: string;
  extension: string;
  label: string;
}

const B64_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Fast lookup table for standard + URL-safe Base64 characters
const DECODE_TABLE = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) {
  DECODE_TABLE[B64_STD.charCodeAt(i)] = i;
  DECODE_TABLE[B64_URL.charCodeAt(i)] = i;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Operation cancelled.', 'AbortError');
  }
}

/**
 * Chunked binary -> Base64 encoder that avoids `btoa` stack/memory spikes and huge spreads.
 * Processes input in multiples of 3 bytes so chunks concatenate cleanly.
 */
export function encodeBytesToBase64(
  bytes: Uint8Array,
  options: Base64EncodeOptions = {},
): string {
  const { urlSafe = false, wrap76 = false, dataUriMime, onProgress, signal } = options;
  const alphabet = urlSafe ? B64_URL : B64_STD;
  const useWrap = wrap76 && !dataUriMime;

  const len = bytes.length;
  if (len === 0) {
    onProgress?.(100, 'Done');
    return dataUriMime ? `data:${dataUriMime};base64,` : '';
  }

  // Process ~768 KB per chunk (divisible by 3) for responsive progress & low peak memory
  const chunkBytes = 3 * 256 * 1024;
  const outChunks: string[] = [];

  if (dataUriMime) {
    outChunks.push(`data:${dataUriMime};base64,`);
  }

  let linePos = 0;
  for (let offset = 0; offset < len; offset += chunkBytes) {
    throwIfAborted(signal);
    const end = Math.min(len, offset + chunkBytes);
    const chunkLen = end - offset;
    const triCount = Math.floor(chunkLen / 3);
    const rem = chunkLen - triCount * 3;
    const chars: string[] = [];

    for (let i = 0; i < triCount; i++) {
      const p = offset + i * 3;
      const n = (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2];
      const c0 = alphabet[(n >>> 18) & 63];
      const c1 = alphabet[(n >>> 12) & 63];
      const c2 = alphabet[(n >>> 6) & 63];
      const c3 = alphabet[n & 63];
      if (!useWrap) {
        chars.push(c0 + c1 + c2 + c3);
      } else {
        const quad = c0 + c1 + c2 + c3;
        for (let k = 0; k < 4; k++) {
          chars.push(quad[k]);
          linePos++;
          if (linePos === 76 && !(end === len && rem === 0 && i === triCount - 1 && k === 3)) {
            chars.push('\n');
            linePos = 0;
          }
        }
      }
    }

    if (rem === 1) {
      const p = offset + triCount * 3;
      const n = bytes[p] << 16;
      const tail = urlSafe
        ? alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63]
        : alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63] + '==';
      if (!useWrap) {
        chars.push(tail);
      } else {
        for (let k = 0; k < tail.length; k++) {
          chars.push(tail[k]);
          linePos++;
          if (linePos === 76 && k < tail.length - 1) {
            chars.push('\n');
            linePos = 0;
          }
        }
      }
    } else if (rem === 2) {
      const p = offset + triCount * 3;
      const n = (bytes[p] << 16) | (bytes[p + 1] << 8);
      const tail = urlSafe
        ? alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63] + alphabet[(n >>> 6) & 63]
        : alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63] + alphabet[(n >>> 6) & 63] + '=';
      if (!useWrap) {
        chars.push(tail);
      } else {
        for (let k = 0; k < tail.length; k++) {
          chars.push(tail[k]);
          linePos++;
          if (linePos === 76 && k < tail.length - 1) {
            chars.push('\n');
            linePos = 0;
          }
        }
      }
    }

    outChunks.push(chars.join(''));
    onProgress?.(Math.min(99, Math.round((end / len) * 100)), `Encoding... ${Math.round((end / len) * 100)}%`);
  }

  onProgress?.(100, 'Done');
  return outChunks.join('');
}

/**
 * Splits a `data:<mime>;base64,<payload>` URI if present.
 */
export function parseDataUri(input: string): ParsedDataUri {
  const trimmed = input.trim();
  if (!trimmed.toLowerCase().startsWith('data:')) {
    return { isDataUri: false, mimeType: null, payload: trimmed };
  }
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid data URI: missing comma separator before Base64 data.');
  }
  const header = trimmed.slice(5, commaIdx);
  if (!/;\s*base64/i.test(header)) {
    throw new Error('Unsupported data URI: expected ";base64," header.');
  }
  const semiIdx = header.indexOf(';');
  const mimeRaw = (semiIdx === -1 ? header : header.slice(0, semiIdx)).trim().toLowerCase();
  return {
    isDataUri: true,
    mimeType: mimeRaw || 'application/octet-stream',
    payload: trimmed.slice(commaIdx + 1),
  };
}

/**
 * Chunked Base64 -> binary decoder supporting plain Base64, data URIs, URL-safe `-`/`_`,
 * omitted padding, and arbitrary whitespace/line breaks.
 */
export function decodeBase64ToBytes(
  input: string,
  options: Base64DecodeOptions = {},
): { bytes: Uint8Array; declaredMime: string | null } {
  const { onProgress, signal } = options;
  const parsed = parseDataUri(input);
  const raw = parsed.payload;

  // First pass: validate characters & count non-whitespace symbols and padding
  let validLen = 0;
  let padCount = 0;
  let seenPad = false;
  const len = raw.length;
  const scanStep = 1024 * 1024;

  for (let i = 0; i < len; i++) {
    if (i % scanStep === 0) throwIfAborted(signal);
    const code = raw.charCodeAt(i);
    // Skip ASCII whitespace (space, tab, LF, CR, FF, VT)
    if (code === 32 || code === 10 || code === 13 || code === 9 || code === 12 || code === 11) {
      continue;
    }
    if (code === 61 /* '=' */) {
      seenPad = true;
      padCount++;
      if (padCount > 2) {
        throw new Error('Invalid Base64: too many "=" padding characters.');
      }
      continue;
    }
    if (seenPad) {
      throw new Error('Invalid Base64: unexpected characters after "=" padding.');
    }
    if (code >= 128 || DECODE_TABLE[code] === -1) {
      throw new Error(`Invalid Base64 character "${raw[i]}" near position ${i}.`);
    }
    validLen++;
  }

  const totalWithPad = validLen + padCount;
  if (validLen === 0 && padCount === 0) {
    onProgress?.(100, 'Done');
    return { bytes: new Uint8Array(0), declaredMime: parsed.mimeType };
  }
  if (validLen % 4 === 1) {
    throw new Error('Invalid Base64 length: cannot decode a lone trailing character.');
  }
  if (padCount > 0 && totalWithPad % 4 !== 0) {
    throw new Error('Invalid Base64 padding: padded length must be a multiple of 4.');
  }

  // Compute exact output length
  const rem = validLen % 4;
  const fullGroups = Math.floor(validLen / 4);
  const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const out = new Uint8Array(outLen);

  let outPos = 0;
  let acc = 0;
  let accCount = 0;
  const progressInterval = Math.max(scanStep, Math.floor(len / 20));

  for (let i = 0; i < len; i++) {
    if (i > 0 && i % progressInterval === 0) {
      throwIfAborted(signal);
      onProgress?.(Math.min(98, Math.round((i / len) * 100)), 'Decoding Base64...');
    }
    const code = raw.charCodeAt(i);
    if (code === 32 || code === 10 || code === 13 || code === 9 || code === 12 || code === 11 || code === 61) {
      continue;
    }
    acc = (acc << 6) | DECODE_TABLE[code];
    accCount++;
    if (accCount === 4) {
      out[outPos++] = (acc >>> 16) & 255;
      out[outPos++] = (acc >>> 8) & 255;
      out[outPos++] = acc & 255;
      acc = 0;
      accCount = 0;
    }
  }

  if (accCount === 2) {
    out[outPos++] = (acc >>> 4) & 255;
  } else if (accCount === 3) {
    out[outPos++] = (acc >>> 10) & 255;
    out[outPos++] = (acc >>> 2) & 255;
  }

  onProgress?.(100, 'Done');
  return { bytes: out, declaredMime: parsed.mimeType };
}

function startsWithBytes(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  if (bytes.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[offset + i] !== sig[i]) return false;
  }
  return true;
}

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  const s = Math.max(0, start);
  const e = Math.min(bytes.length, end);
  let out = '';
  for (let i = s; i < e; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Auto-detects common file formats from raw magic bytes (with text/JSON/SVG/XML heuristics).
 */
export function detectFileTypeFromMagicBytes(
  bytes: Uint8Array,
  declaredMime?: string | null,
): DetectedFileType {
  if (startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { mimeType: 'application/pdf', extension: 'pdf', label: 'PDF Document' };
  }
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mimeType: 'image/png', extension: 'png', label: 'PNG Image' };
  }
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) {
    return { mimeType: 'image/jpeg', extension: 'jpg', label: 'JPEG Image' };
  }
  if (startsWithBytes(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return { mimeType: 'image/gif', extension: 'gif', label: 'GIF Image' };
  }
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    asciiSlice(bytes, 8, 12) === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp', label: 'WebP Image' };
  }
  if (
    startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    asciiSlice(bytes, 8, 12) === 'WAVE'
  ) {
    return { mimeType: 'audio/wav', extension: 'wav', label: 'WAV Audio' };
  }
  if (startsWithBytes(bytes, [0x42, 0x4d])) {
    return { mimeType: 'image/bmp', extension: 'bmp', label: 'BMP Image' };
  }
  if (startsWithBytes(bytes, [0x00, 0x00, 0x01, 0x00])) {
    return { mimeType: 'image/x-icon', extension: 'ico', label: 'ICO Icon' };
  }
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    // Check declared MIME for Office Open XML
    if (declaredMime?.includes('wordprocessingml')) {
      return { mimeType: declaredMime, extension: 'docx', label: 'Word Document (.docx)' };
    }
    if (declaredMime?.includes('spreadsheetml')) {
      return { mimeType: declaredMime, extension: 'xlsx', label: 'Excel Workbook (.xlsx)' };
    }
    if (declaredMime?.includes('presentationml')) {
      return { mimeType: declaredMime, extension: 'pptx', label: 'PowerPoint (.pptx)' };
    }
    // Peek ZIP central/local entries for Office markers
    const head = asciiSlice(bytes, 0, Math.min(bytes.length, 2048));
    if (head.includes('word/')) {
      return {
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        extension: 'docx',
        label: 'Word Document (.docx)',
      };
    }
    if (head.includes('xl/')) {
      return {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        extension: 'xlsx',
        label: 'Excel Workbook (.xlsx)',
      };
    }
    if (head.includes('ppt/')) {
      return {
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        extension: 'pptx',
        label: 'PowerPoint (.pptx)',
      };
    }
    return { mimeType: 'application/zip', extension: 'zip', label: 'ZIP Archive' };
  }
  if (startsWithBytes(bytes, [0x1f, 0x8b])) {
    return { mimeType: 'application/gzip', extension: 'gz', label: 'GZIP Archive' };
  }
  if (startsWithBytes(bytes, [0x49, 0x44, 0x33]) || startsWithBytes(bytes, [0xff, 0xfb])) {
    return { mimeType: 'audio/mpeg', extension: 'mp3', label: 'MP3 Audio' };
  }
  if (bytes.length >= 12 && asciiSlice(bytes, 4, 8) === 'ftyp') {
    const brand = asciiSlice(bytes, 8, 12);
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1') {
      return { mimeType: 'image/heic', extension: 'heic', label: 'HEIC Image' };
    }
    return { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4 Video' };
  }
  if (startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) {
    return { mimeType: 'video/webm', extension: 'webm', label: 'WebM Video' };
  }

  // Fallback to declared data URI mime if recognizable
  const mimeMap: Record<string, { ext: string; label: string }> = {
    'image/svg+xml': { ext: 'svg', label: 'SVG Image' },
    'application/json': { ext: 'json', label: 'JSON File' },
    'text/html': { ext: 'html', label: 'HTML Document' },
    'text/csv': { ext: 'csv', label: 'CSV Spreadsheet' },
    'text/plain': { ext: 'txt', label: 'Plain Text' },
    'application/xml': { ext: 'xml', label: 'XML File' },
    'text/xml': { ext: 'xml', label: 'XML File' },
  };
  if (declaredMime && mimeMap[declaredMime]) {
    return {
      mimeType: declaredMime,
      extension: mimeMap[declaredMime].ext,
      label: mimeMap[declaredMime].label,
    };
  }

  // Inspect leading bytes for UTF-8 text / SVG / XML / JSON
  if (bytes.length > 0) {
    const sample = asciiSlice(bytes, 0, Math.min(bytes.length, 512)).trimStart();
    if (sample.startsWith('<svg') || (sample.startsWith('<?xml') && sample.includes('<svg'))) {
      return { mimeType: 'image/svg+xml', extension: 'svg', label: 'SVG Image' };
    }
    if (sample.startsWith('<?xml')) {
      return { mimeType: 'application/xml', extension: 'xml', label: 'XML File' };
    }
    if (sample.startsWith('{') || sample.startsWith('[')) {
      return { mimeType: 'application/json', extension: 'json', label: 'JSON File' };
    }
    let printable = 0;
    const checkLen = Math.min(bytes.length, 256);
    for (let i = 0; i < checkLen; i++) {
      const b = bytes[i];
      if ((b >= 32 && b <= 126) || b === 9 || b === 10 || b === 13) printable++;
    }
    if (checkLen > 0 && printable / checkLen > 0.92) {
      return { mimeType: 'text/plain', extension: 'txt', label: 'Plain Text' };
    }
  }

  return {
    mimeType: declaredMime || 'application/octet-stream',
    extension: 'bin',
    label: 'Binary File',
  };
}
