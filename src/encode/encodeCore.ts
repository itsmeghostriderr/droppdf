import {
  decodeBase64ToBytes,
  detectFileTypeFromMagicBytes,
  encodeBytesToBase64,
  parseDataUri,
  type DetectedFileType,
} from '../utils/base64Ops';

export {
  decodeBase64ToBytes,
  detectFileTypeFromMagicBytes,
  encodeBytesToBase64,
  parseDataUri,
  type DetectedFileType,
};

export type TextCharEncoding =
  | 'utf-8'
  | 'utf-16le'
  | 'utf-16be'
  | 'iso-8859-1'
  | 'windows-1252'
  | 'ascii';

export type WrapWidth = 'none' | 64 | 76;
export type NewlineMode = 'preserve' | 'lf' | 'crlf' | 'strip';

export interface TextToBase64Options {
  encoding?: TextCharEncoding;
  wrap?: WrapWidth;
  urlSafe?: boolean;
  padding?: boolean;
  newlineMode?: NewlineMode;
  dataUriMime?: string;
  onProgress?: (percent: number, message?: string) => void;
  signal?: AbortSignal;
}

const B64_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

// Windows-1252 mapping for 0x80..0x9F (standard CP1252 code points)
const WIN1252_EXTRA: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026,
  0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160,
  0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019,
  0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014,
  0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153,
  0x9e: 0x017e, 0x9f: 0x0178,
};

const WIN1252_REVERSE = new Map<number, number>();
for (const [byte, cp] of Object.entries(WIN1252_EXTRA)) {
  WIN1252_REVERSE.set(cp, Number(byte));
}

export function applyNewlineMode(text: string, mode: NewlineMode = 'preserve'): string {
  switch (mode) {
    case 'lf':
      return text.replace(/\r\n|\r/g, '\n');
    case 'crlf':
      return text.replace(/\r\n|\r|\n/g, '\r\n');
    case 'strip':
      return text.replace(/\r\n|\r|\n/g, '');
    case 'preserve':
    default:
      return text;
  }
}

export function encodeTextToBytes(text: string, encoding: TextCharEncoding = 'utf-8'): Uint8Array {
  if (encoding === 'utf-8') {
    return new TextEncoder().encode(text);
  }
  if (encoding === 'utf-16le' || encoding === 'utf-16be') {
    const out = new Uint8Array(text.length * 2);
    for (let i = 0; i < text.length; i++) {
      const unit = text.charCodeAt(i);
      if (encoding === 'utf-16le') {
        out[i * 2] = unit & 0xff;
        out[i * 2 + 1] = (unit >>> 8) & 0xff;
      } else {
        out[i * 2] = (unit >>> 8) & 0xff;
        out[i * 2 + 1] = unit & 0xff;
      }
    }
    return out;
  }
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (encoding === 'ascii') {
      out[i] = cp <= 0x7f ? cp : 0x3f;
    } else if (encoding === 'iso-8859-1') {
      out[i] = cp <= 0xff ? cp : 0x3f;
    } else {
      // windows-1252
      if (cp <= 0x7f || (cp >= 0xa0 && cp <= 0xff)) {
        out[i] = cp;
      } else if (WIN1252_REVERSE.has(cp)) {
        out[i] = WIN1252_REVERSE.get(cp)!;
      } else {
        out[i] = 0x3f;
      }
    }
  }
  return out;
}

export function decodeBytesToText(bytes: Uint8Array, encoding: TextCharEncoding = 'utf-8'): string {
  if (encoding === 'utf-8') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  if (encoding === 'utf-16le') {
    return new TextDecoder('utf-16le', { fatal: false }).decode(bytes);
  }
  if (encoding === 'utf-16be') {
    return new TextDecoder('utf-16be', { fatal: false }).decode(bytes);
  }
  if (encoding === 'ascii') {
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += bytes[i] <= 0x7f ? String.fromCharCode(bytes[i]) : '\uFFFD';
    }
    return out;
  }
  if (encoding === 'iso-8859-1') {
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    return out;
  }
  // windows-1252
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 0x80 && b <= 0x9f && WIN1252_EXTRA[b] !== undefined) {
      out += String.fromCharCode(WIN1252_EXTRA[b]);
    } else {
      out += String.fromCharCode(b);
    }
  }
  return out;
}

export function wrapBase64(b64: string, width: WrapWidth): string {
  const clean = b64.replace(/\s+/g, '');
  if (width === 'none' || clean.length <= width) return clean;
  const lines: string[] = [];
  for (let i = 0; i < clean.length; i += width) {
    lines.push(clean.slice(i, i + width));
  }
  return lines.join('\n');
}

export function applyBase64Padding(b64: string, keepPadding: boolean): string {
  const stripped = b64.replace(/=+$/, '');
  if (!keepPadding) return stripped;
  const rem = stripped.length % 4;
  if (rem === 2) return `${stripped}==`;
  if (rem === 3) return `${stripped}=`;
  return stripped;
}

export function encodeBytesWithOptions(
  bytes: Uint8Array,
  options: {
    urlSafe?: boolean;
    wrap?: WrapWidth;
    padding?: boolean;
    dataUriMime?: string;
    onProgress?: (percent: number, message?: string) => void;
    signal?: AbortSignal;
  } = {},
): string {
  const {
    urlSafe = false,
    wrap = 'none',
    padding = true,
    dataUriMime,
    onProgress,
    signal,
  } = options;

  let encoded = encodeBytesToBase64(bytes, {
    urlSafe,
    wrap76: false,
    dataUriMime: undefined,
    onProgress,
    signal,
  });

  encoded = applyBase64Padding(encoded, padding);

  if (dataUriMime) {
    return `data:${dataUriMime};base64,${encoded}`;
  }
  return wrapBase64(encoded, wrap);
}

export function encodeTextToBase64(text: string, options: TextToBase64Options = {}): string {
  const normalizedText = applyNewlineMode(text, options.newlineMode ?? 'preserve');
  const bytes = encodeTextToBytes(normalizedText, options.encoding ?? 'utf-8');
  return encodeBytesWithOptions(bytes, {
    urlSafe: options.urlSafe,
    wrap: options.wrap,
    padding: options.padding,
    dataUriMime: options.dataUriMime,
    onProgress: options.onProgress,
    signal: options.signal,
  });
}

const ASCII_CONTROL_NAMES: Record<number, string> = {
  0: 'NUL', 1: 'SOH', 2: 'STX', 3: 'ETX', 4: 'EOT', 5: 'ENQ', 6: 'ACK', 7: 'BEL',
  8: 'BS', 9: 'TAB', 10: 'LF', 11: 'VT', 12: 'FF', 13: 'CR', 14: 'SO', 15: 'SI',
  16: 'DLE', 17: 'DC1', 18: 'DC2', 19: 'DC3', 20: 'DC4', 21: 'NAK', 22: 'SYN', 23: 'ETB',
  24: 'CAN', 25: 'EM', 26: 'SUB', 27: 'ESC', 28: 'FS', 29: 'GS', 30: 'RS', 31: 'US',
  127: 'DEL',
};

export function formatBytesAsAnnotatedAscii(bytes: Uint8Array): {
  text: string;
  nonPrintableCount: number;
  highByteCount: number;
} {
  let text = '';
  let nonPrintableCount = 0;
  let highByteCount = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      text += String.fromCharCode(b);
    } else if (b < 32 || b === 127) {
      nonPrintableCount += 1;
      text += `[${ASCII_CONTROL_NAMES[b] ?? `0x${b.toString(16).toUpperCase().padStart(2, '0')}`}]`;
    } else {
      highByteCount += 1;
      text += `[\\x${b.toString(16).toUpperCase().padStart(2, '0')}]`;
    }
  }
  return { text, nonPrintableCount, highByteCount };
}

export interface HexDumpOptions {
  bytesPerRow?: number;
  uppercase?: boolean;
  separator?: 'space' | 'colon' | 'none';
  showOffset?: boolean;
  showAscii?: boolean;
}

export function formatBytesAsHexDump(bytes: Uint8Array, options: HexDumpOptions = {}): string {
  const {
    bytesPerRow = 16,
    uppercase = false,
    separator = 'space',
    showOffset = true,
    showAscii = true,
  } = options;
  if (bytes.length === 0) return '';
  const sep = separator === 'colon' ? ':' : separator === 'none' ? '' : ' ';
  const lines: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += bytesPerRow) {
    const slice = bytes.subarray(offset, Math.min(bytes.length, offset + bytesPerRow));
    const hexParts: string[] = [];
    let ascii = '';
    for (let i = 0; i < slice.length; i++) {
      const rawHex = slice[i].toString(16).padStart(2, '0');
      hexParts.push(uppercase ? rawHex.toUpperCase() : rawHex);
      ascii += slice[i] >= 32 && slice[i] <= 126 ? String.fromCharCode(slice[i]) : '.';
    }
    const hexStr = hexParts.join(sep);
    const padTarget = bytesPerRow * 2 + Math.max(0, bytesPerRow - 1) * sep.length;
    const paddedHex = showAscii ? hexStr.padEnd(padTarget, ' ') : hexStr;
    const offStr = offset.toString(16).padStart(8, '0');
    const finalOff = uppercase ? offStr.toUpperCase() : offStr;
    const parts: string[] = [];
    if (showOffset) parts.push(`${finalOff}:`);
    parts.push(paddedHex);
    if (showAscii) parts.push(`|${ascii}|`);
    lines.push(parts.join('  '));
  }
  return lines.join('\n');
}

export function parseHexToBytes(input: string): Uint8Array {
  const cleaned = input
    .replace(/0x/gi, '')
    .replace(/[\s:,\-_]/g, '');
  if (!cleaned) return new Uint8Array(0);
  if (!/^[0-9a-fA-F]+$/.test(cleaned)) {
    const bad = cleaned.match(/[^0-9a-fA-F]/);
    throw new Error(`Invalid hex character "${bad?.[0] ?? '?'}" in input.`);
  }
  if (cleaned.length % 2 !== 0) {
    throw new Error('Hex input must have an even number of digits (2 hex digits per byte).');
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export interface BasicAuthDecoded {
  rawHeader: string;
  username: string;
  password: string;
  hasColon: boolean;
}

export function decodeBasicAuth(input: string): BasicAuthDecoded {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Enter a Basic Auth header (e.g. "Basic dXNlcjpwYXNz") or Base64 token.');
  }
  const token = trimmed.replace(/^Authorization:\s*/i, '').replace(/^Basic\s+/i, '').trim();
  const { bytes } = decodeBase64ToBytes(token);
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const colonIdx = decoded.indexOf(':');
  if (colonIdx === -1) {
    return {
      rawHeader: `Basic ${token}`,
      username: decoded,
      password: '',
      hasColon: false,
    };
  }
  return {
    rawHeader: `Basic ${token}`,
    username: decoded.slice(0, colonIdx),
    password: decoded.slice(colonIdx + 1),
    hasColon: true,
  };
}

export function encodeBasicAuth(username: string, password: string): string {
  const token = encodeTextToBase64(`${username}:${password}`, { encoding: 'utf-8' });
  return `Authorization: Basic ${token}`;
}

export function encodeUrlTextToBase64(urlText: string, urlSafe = false): string {
  return encodeTextToBase64(urlText, { encoding: 'utf-8', urlSafe, padding: !urlSafe });
}

export function decodeBase64ToUrlText(b64: string): string {
  const { bytes } = decodeBase64ToBytes(b64);
  return decodeBytesToText(bytes, 'utf-8');
}

export function buildImageSnippets(
  base64Payload: string,
  mimeType: string,
  altText = 'Embedded image',
): {
  plain: string;
  dataUri: string;
  cssBackground: string;
  htmlImg: string;
  markdown: string;
} {
  const clean = base64Payload.replace(/\s+/g, '');
  const dataUri = clean.startsWith('data:') ? clean : `data:${mimeType};base64,${clean}`;
  const plain = parseDataUri(dataUri).payload;
  const safeAlt = altText.replace(/"/g, '&quot;');
  return {
    plain,
    dataUri,
    cssBackground: `background-image: url("${dataUri}");`,
    htmlImg: `<img src="${dataUri}" alt="${safeAlt}" />`,
    markdown: `![${altText}](${dataUri})`,
  };
}

export function buildMediaSnippets(
  base64Payload: string,
  mimeType: string,
  kind: 'audio' | 'video',
): {
  plain: string;
  dataUri: string;
  htmlTag: string;
} {
  const clean = base64Payload.replace(/\s+/g, '');
  const dataUri = clean.startsWith('data:') ? clean : `data:${mimeType};base64,${clean}`;
  const plain = parseDataUri(dataUri).payload;
  const htmlTag =
    kind === 'audio'
      ? `<audio controls>\n  <source src="${dataUri}" type="${mimeType}" />\n  Your browser does not support embedded audio.\n</audio>`
      : `<video controls width="480">\n  <source src="${dataUri}" type="${mimeType}" />\n  Your browser does not support embedded video.\n</video>`;
  return { plain, dataUri, htmlTag };
}

export function buildCssUsageSnippets(cssText: string, options: { urlSafe?: boolean } = {}): {
  plain: string;
  dataUri: string;
  importRule: string;
  linkTag: string;
} {
  const plain = encodeTextToBase64(cssText, { encoding: 'utf-8', urlSafe: options.urlSafe, padding: true });
  const dataUri = `data:text/css;base64,${plain}`;
  return {
    plain,
    dataUri,
    importRule: `@import url("${dataUri}");`,
    linkTag: `<link rel="stylesheet" href="${dataUri}" />`,
  };
}

export function buildHtmlDataUri(htmlText: string, options: { urlSafe?: boolean } = {}): {
  plain: string;
  dataUri: string;
  iframeTag: string;
} {
  const plain = encodeTextToBase64(htmlText, { encoding: 'utf-8', urlSafe: options.urlSafe, padding: true });
  const dataUri = `data:text/html;charset=utf-8;base64,${plain}`;
  return {
    plain,
    dataUri,
    iframeTag: `<iframe sandbox="" src="${dataUri}" title="Embedded HTML preview"></iframe>`,
  };
}

export function cssRuleToImageDataUri(cssRule: string): string {
  const m = cssRule.match(/url\(\s*['"]?(data:[^'")]+)['"]?\s*\)/i);
  if (m) return m[1].trim();
  const trimmed = cssRule.trim();
  if (trimmed.toLowerCase().startsWith('data:')) return trimmed;
  throw new Error('Could not find a data URI inside url("data:...;base64,...") in that CSS snippet.');
}

export function isValidPdfBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export interface ValidationIssue {
  code:
    | 'empty'
    | 'data-uri-invalid'
    | 'illegal-char'
    | 'url-safe-mix'
    | 'padding-position'
    | 'padding-count'
    | 'padding-length'
    | 'length-mod-4'
    | 'whitespace';
  severity: 'error' | 'warning';
  message: string;
  position?: number;
  line?: number;
  column?: number;
  char?: string;
}

export interface Base64ValidationResult {
  valid: boolean;
  isDataUri: boolean;
  declaredMime: string | null;
  hasWhitespace: boolean;
  usesStandardChars: boolean;
  usesUrlSafeChars: boolean;
  payloadLength: number;
  cleanLength: number;
  paddingCount: number;
  decodedByteLength: number | null;
  issues: ValidationIssue[];
}

function posToLineCol(str: string, index: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  for (let i = 0; i < index && i < str.length; i++) {
    if (str[i] === '\n') {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

export function validateBase64(input: string): Base64ValidationResult {
  const issues: ValidationIssue[] = [];
  const trimmed = input.trim();

  if (!trimmed) {
    return {
      valid: false,
      isDataUri: false,
      declaredMime: null,
      hasWhitespace: false,
      usesStandardChars: false,
      usesUrlSafeChars: false,
      payloadLength: 0,
      cleanLength: 0,
      paddingCount: 0,
      decodedByteLength: 0,
      issues: [{ code: 'empty', severity: 'error', message: 'Input is empty.' }],
    };
  }

  let isDataUri = false;
  let declaredMime: string | null = null;
  let payload = input;

  if (trimmed.toLowerCase().startsWith('data:')) {
    try {
      const parsed = parseDataUri(trimmed);
      isDataUri = parsed.isDataUri;
      declaredMime = parsed.mimeType;
      payload = parsed.payload;
    } catch (err) {
      issues.push({
        code: 'data-uri-invalid',
        severity: 'error',
        message: err instanceof Error ? err.message : 'Invalid data URI header.',
      });
      return {
        valid: false,
        isDataUri: true,
        declaredMime: null,
        hasWhitespace: /\s/.test(input),
        usesStandardChars: false,
        usesUrlSafeChars: false,
        payloadLength: input.length,
        cleanLength: 0,
        paddingCount: 0,
        decodedByteLength: null,
        issues,
      };
    }
  }

  let hasWhitespace = false;
  let usesStandardChars = false;
  let usesUrlSafeChars = false;
  let validDataChars = 0;
  let paddingCount = 0;
  let seenPad = false;
  let illegalCount = 0;

  for (let i = 0; i < payload.length; i++) {
    const ch = payload[i];
    const code = payload.charCodeAt(i);
    if (code === 32 || code === 10 || code === 13 || code === 9 || code === 12 || code === 11) {
      hasWhitespace = true;
      continue;
    }
    if (ch === '=') {
      seenPad = true;
      paddingCount += 1;
      if (paddingCount > 2) {
        const lc = posToLineCol(payload, i);
        issues.push({
          code: 'padding-count',
          severity: 'error',
          message: `Too many "=" padding characters (found ${paddingCount}, maximum is 2).`,
          position: i,
          line: lc.line,
          column: lc.column,
          char: '=',
        });
      }
      continue;
    }
    if (ch === '+' || ch === '/') {
      usesStandardChars = true;
    } else if (ch === '-' || ch === '_') {
      usesUrlSafeChars = true;
    }
    const isValidChar =
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      ch === '+' ||
      ch === '/' ||
      ch === '-' ||
      ch === '_';
    if (!isValidChar) {
      illegalCount += 1;
      if (illegalCount <= 5) {
        const lc = posToLineCol(payload, i);
        issues.push({
          code: 'illegal-char',
          severity: 'error',
          message: `Illegal character "${ch}" (U+${code.toString(16).toUpperCase().padStart(4, '0')}) at position ${i} (line ${lc.line}, col ${lc.column}).`,
          position: i,
          line: lc.line,
          column: lc.column,
          char: ch,
        });
      }
      continue;
    }
    if (seenPad) {
      const lc = posToLineCol(payload, i);
      issues.push({
        code: 'padding-position',
        severity: 'error',
        message: `Unexpected character "${ch}" after "=" padding at position ${i} (line ${lc.line}, col ${lc.column}).`,
        position: i,
        line: lc.line,
        column: lc.column,
        char: ch,
      });
    }
    validDataChars += 1;
  }

  if (illegalCount > 5) {
    issues.push({
      code: 'illegal-char',
      severity: 'error',
      message: `Found ${illegalCount} total illegal characters (showing first 5).`,
    });
  }

  if (usesStandardChars && usesUrlSafeChars) {
    issues.push({
      code: 'url-safe-mix',
      severity: 'error',
      message: 'Mixes standard Base64 (+ / /) and URL-safe Base64 (- / _) characters.',
    });
  }

  const totalNonWs = validDataChars + paddingCount;
  if (validDataChars % 4 === 1) {
    issues.push({
      code: 'length-mod-4',
      severity: 'error',
      message: `Invalid length: ${validDataChars} data characters leaves a lone trailing character (length mod 4 = 1).`,
    });
  }
  if (paddingCount > 0 && totalNonWs % 4 !== 0) {
    issues.push({
      code: 'padding-length',
      severity: 'error',
      message: `Padding mismatch: total length with "=" is ${totalNonWs}, which is not a multiple of 4.`,
    });
  }

  if (hasWhitespace) {
    issues.push({
      code: 'whitespace',
      severity: 'warning',
      message: 'Contains whitespace or line breaks (accepted by MIME decoders, stripped when normalizing).',
    });
  }

  const hasErrors = issues.some((it) => it.severity === 'error');
  let decodedByteLength: number | null = null;
  if (!hasErrors) {
    const rem = validDataChars % 4;
    decodedByteLength =
      Math.floor(validDataChars / 4) * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  }

  return {
    valid: !hasErrors,
    isDataUri,
    declaredMime,
    hasWhitespace,
    usesStandardChars,
    usesUrlSafeChars,
    payloadLength: payload.length,
    cleanLength: totalNonWs,
    paddingCount,
    decodedByteLength,
    issues,
  };
}

export interface RepairBase64Result {
  repaired: string;
  changes: string[];
  removedWhitespace: number;
  removedIllegal: number;
  convertedUrlSafe: number;
  paddingAdjusted: number;
  preservedDataUriMime: string | null;
}

export function repairBase64(input: string, preserveDataUri = true): RepairBase64Result {
  const trimmed = input.trim();
  let mime: string | null = null;
  let body = trimmed;

  if (trimmed.toLowerCase().startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      const header = trimmed.slice(5, commaIdx);
      const semiIdx = header.indexOf(';');
      mime = (semiIdx === -1 ? header : header.slice(0, semiIdx)).trim().toLowerCase() || 'application/octet-stream';
      body = trimmed.slice(commaIdx + 1);
    }
  }

  let removedWhitespace = 0;
  let removedIllegal = 0;
  let convertedUrlSafe = 0;
  let out = '';

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const code = body.charCodeAt(i);
    if (/\s/.test(ch)) {
      removedWhitespace += 1;
      continue;
    }
    if (ch === '-') {
      convertedUrlSafe += 1;
      out += '+';
      continue;
    }
    if (ch === '_') {
      convertedUrlSafe += 1;
      out += '/';
      continue;
    }
    if (ch === '=') {
      // strip all padding first, then re-add the exact valid padding
      continue;
    }
    if (
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      (code >= 48 && code <= 57) ||
      ch === '+' ||
      ch === '/'
    ) {
      out += ch;
    } else {
      removedIllegal += 1;
    }
  }

  const origPadCount = (body.match(/=/g) || []).length;
  // Drop lone trailing char if length mod 4 === 1 (cannot represent a byte)
  const changes: string[] = [];
  if (removedWhitespace > 0) changes.push(`Stripped ${removedWhitespace} whitespace/newline char${removedWhitespace === 1 ? '' : 's'}.`);
  if (removedIllegal > 0) changes.push(`Removed ${removedIllegal} illegal character${removedIllegal === 1 ? '' : 's'}.`);
  if (convertedUrlSafe > 0) changes.push(`Converted ${convertedUrlSafe} URL-safe char${convertedUrlSafe === 1 ? '' : 's'} (-/_ -> +//).`);

  if (out.length % 4 === 1) {
    out = out.slice(0, -1);
    changes.push('Dropped 1 orphaned trailing character (length mod 4 = 1).');
  }

  const padded = applyBase64Padding(out, true);
  const newPadCount = padded.length - out.length;
  const paddingAdjusted = Math.abs(newPadCount - origPadCount);
  if (newPadCount !== origPadCount) {
    changes.push(`Adjusted "=" padding from ${origPadCount} to ${newPadCount}.`);
  }

  const finalStr = preserveDataUri && mime ? `data:${mime};base64,${padded}` : padded;
  if (changes.length === 0) {
    changes.push('No repairs needed; input is already normalized Base64.');
  }

  return {
    repaired: finalStr,
    changes,
    removedWhitespace,
    removedIllegal,
    convertedUrlSafe,
    paddingAdjusted,
    preservedDataUriMime: mime,
  };
}

export interface NormalizeBase64Options {
  urlSafe: boolean;
  padding: boolean;
  wrap: WrapWidth;
  dataUriHeader: 'keep' | 'strip' | 'add';
  mimeType?: string;
}

export function normalizeBase64(input: string, options: NormalizeBase64Options): string {
  const repaired = repairBase64(input, true);
  const parsed = parseDataUri(repaired.repaired);
  let payload = parsed.payload;

  if (options.urlSafe) {
    payload = payload.replace(/\+/g, '-').replace(/\//g, '_');
  } else {
    payload = payload.replace(/-/g, '+').replace(/_/g, '/');
  }
  payload = applyBase64Padding(payload, options.padding);

  const effectiveMime = options.mimeType?.trim() || parsed.mimeType || 'application/octet-stream';
  if (options.dataUriHeader === 'add' || (options.dataUriHeader === 'keep' && parsed.isDataUri)) {
    return `data:${effectiveMime};base64,${payload}`;
  }
  return wrapBase64(payload, options.wrap);
}

export interface Base64StandardDetection {
  standard: 'rfc4648-standard' | 'rfc4648-url-safe' | 'mime' | 'mixed-invalid' | 'empty';
  label: string;
  isDataUri: boolean;
  declaredMime: string | null;
  hasPadding: boolean;
  hasLineBreaks: boolean;
  lineLength: number | null;
  evidence: string[];
}

export function detectBase64Standard(input: string): Base64StandardDetection {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      standard: 'empty',
      label: 'Empty input',
      isDataUri: false,
      declaredMime: null,
      hasPadding: false,
      hasLineBreaks: false,
      lineLength: null,
      evidence: ['No input characters provided.'],
    };
  }

  let isDataUri = false;
  let declaredMime: string | null = null;
  let payload = trimmed;
  const evidence: string[] = [];

  if (trimmed.toLowerCase().startsWith('data:')) {
    try {
      const parsed = parseDataUri(trimmed);
      isDataUri = true;
      declaredMime = parsed.mimeType;
      payload = parsed.payload;
      evidence.push(`Starts with data URI prefix (MIME: ${parsed.mimeType}).`);
    } catch {
      evidence.push('Starts with "data:" but header is malformed.');
    }
  }

  const hasStd = /[+/]/.test(payload);
  const hasUrl = /[-_]/.test(payload);
  const hasPadding = payload.trimEnd().endsWith('=');
  const hasLineBreaks = /\r?\n/.test(payload);
  const lines = payload.split(/\r?\n/).filter((l) => l.length > 0);
  const lineLength = lines.length > 1 ? lines[0].length : null;

  if (hasStd) evidence.push('Contains standard alphabet characters (+ or /).');
  if (hasUrl) evidence.push('Contains URL-safe alphabet characters (- or _).');
  evidence.push(hasPadding ? 'Uses "=" trailing padding.' : 'Omits "=" trailing padding.');
  if (hasLineBreaks) {
    evidence.push(`Contains ${lines.length} lines (first line length: ${lineLength ?? 0}).`);
  }

  if (hasStd && hasUrl) {
    return {
      standard: 'mixed-invalid',
      label: 'Mixed / Non-standard',
      isDataUri,
      declaredMime,
      hasPadding,
      hasLineBreaks,
      lineLength,
      evidence: [...evidence, 'Standard and URL-safe symbols appear together, which breaks strict RFC 4648 decoders.'],
    };
  }
  if (hasUrl) {
    return {
      standard: 'rfc4648-url-safe',
      label: 'RFC 4648 Base64url (URL-safe)',
      isDataUri,
      declaredMime,
      hasPadding,
      hasLineBreaks,
      lineLength,
      evidence,
    };
  }
  if (hasLineBreaks) {
    return {
      standard: 'mime',
      label: 'MIME Base64 (RFC 2045 wrapped)',
      isDataUri,
      declaredMime,
      hasPadding,
      hasLineBreaks,
      lineLength,
      evidence,
    };
  }
  return {
    standard: 'rfc4648-standard',
    label: 'RFC 4648 Standard Base64',
    isDataUri,
    declaredMime,
    hasPadding,
    hasLineBreaks,
    lineLength,
    evidence,
  };
}

export interface EncodingDetectionCandidate {
  encoding: TextCharEncoding;
  confidence: number; // 0..0.95 (never claims 100% certainty)
  reason: string;
}

export interface CharacterEncodingDetectionResult {
  bestGuess: TextCharEncoding;
  confidence: number;
  bom: string | null;
  candidates: EncodingDetectionCandidate[];
  note: string;
}

function isValidUtf8(bytes: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export function detectCharacterEncoding(bytes: Uint8Array): CharacterEncodingDetectionResult {
  if (bytes.length === 0) {
    return {
      bestGuess: 'utf-8',
      confidence: 0.5,
      bom: null,
      candidates: [{ encoding: 'utf-8', confidence: 0.5, reason: 'Empty byte sequence.' }],
      note: 'Character encoding detection is probabilistic and cannot be guaranteed on empty or short samples.',
    };
  }

  // 1) BOM checks
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return {
      bestGuess: 'utf-8',
      confidence: 0.95,
      bom: 'UTF-8 BOM (EF BB BF)',
      candidates: [{ encoding: 'utf-8', confidence: 0.95, reason: 'Starts with UTF-8 Byte Order Mark (EF BB BF).' }],
      note: 'Even with a BOM, downstream validation is recommended.',
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return {
      bestGuess: 'utf-16le',
      confidence: 0.95,
      bom: 'UTF-16 LE BOM (FF FE)',
      candidates: [{ encoding: 'utf-16le', confidence: 0.95, reason: 'Starts with UTF-16 LE Byte Order Mark (FF FE).' }],
      note: 'Matches UTF-16 LE BOM heuristic (not a formal guarantee for arbitrary binary data).',
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return {
      bestGuess: 'utf-16be',
      confidence: 0.95,
      bom: 'UTF-16 BE BOM (FE FF)',
      candidates: [{ encoding: 'utf-16be', confidence: 0.95, reason: 'Starts with UTF-16 BE Byte Order Mark (FE FF).' }],
      note: 'Matches UTF-16 BE BOM heuristic (not a formal guarantee for arbitrary binary data).',
    };
  }

  // 2) UTF-16 null-byte pattern heuristic
  let evenNulls = 0;
  let oddNulls = 0;
  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      if (i % 2 === 0) evenNulls += 1;
      else oddNulls += 1;
    }
  }
  if (sampleLen >= 4 && sampleLen % 2 === 0) {
    const half = sampleLen / 2;
    if (oddNulls / half > 0.3 && evenNulls / half < 0.05) {
      return {
        bestGuess: 'utf-16le',
        confidence: 0.85,
        bom: null,
        candidates: [
          { encoding: 'utf-16le', confidence: 0.85, reason: 'High frequency of zero bytes at odd offsets suggests UTF-16 LE.' },
        ],
        note: 'Detection is heuristic and never 100% certain without metadata.',
      };
    }
    if (evenNulls / half > 0.3 && oddNulls / half < 0.05) {
      return {
        bestGuess: 'utf-16be',
        confidence: 0.85,
        bom: null,
        candidates: [
          { encoding: 'utf-16be', confidence: 0.85, reason: 'High frequency of zero bytes at even offsets suggests UTF-16 BE.' },
        ],
        note: 'Detection is heuristic and never 100% certain without metadata.',
      };
    }
  }

  // 3) Pure ASCII vs UTF-8 vs Windows-1252 / ISO-8859-1
  let highBytes = 0;
  let win1252Specific = 0;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b >= 0x80) highBytes += 1;
    if (b >= 0x80 && b <= 0x9f && WIN1252_EXTRA[b] !== undefined) win1252Specific += 1;
  }

  if (highBytes === 0) {
    return {
      bestGuess: 'ascii',
      confidence: 0.9,
      bom: null,
      candidates: [
        { encoding: 'ascii', confidence: 0.9, reason: 'All bytes are in 0x00–0x7F range (ASCII subset of UTF-8).' },
        { encoding: 'utf-8', confidence: 0.88, reason: 'Valid 7-bit ASCII is also valid UTF-8.' },
      ],
      note: 'Because ASCII overlaps UTF-8 and ISO-8859-1 identically, detection cannot distinguish them.',
    };
  }

  if (isValidUtf8(bytes)) {
    return {
      bestGuess: 'utf-8',
      confidence: 0.9,
      bom: null,
      candidates: [
        { encoding: 'utf-8', confidence: 0.9, reason: `Valid multi-byte UTF-8 sequences (${highBytes} high bytes).` },
        { encoding: 'iso-8859-1', confidence: 0.25, reason: 'Single-byte fallback (unlikely given valid UTF-8 byte patterns).' },
      ],
      note: 'Multi-byte UTF-8 sequences strongly match UTF-8, though rare byte coincidences are possible.',
    };
  }

  if (win1252Specific > 0) {
    return {
      bestGuess: 'windows-1252',
      confidence: 0.78,
      bom: null,
      candidates: [
        {
          encoding: 'windows-1252',
          confidence: 0.78,
          reason: `Contains ${win1252Specific} printable Windows-1252 code points in 0x80–0x9F (not valid UTF-8).`,
        },
        { encoding: 'iso-8859-1', confidence: 0.45, reason: 'Same byte range outside 0x80–0x9F.' },
      ],
      note: 'Windows-1252 and ISO-8859-1 share most bytes; detection is probabilistic.',
    };
  }

  return {
    bestGuess: 'iso-8859-1',
    confidence: 0.65,
    bom: null,
    candidates: [
      { encoding: 'iso-8859-1', confidence: 0.65, reason: 'Not valid UTF-8; contains high bytes typical of ISO-8859-1.' },
      { encoding: 'windows-1252', confidence: 0.6, reason: 'Also compatible with Windows-1252.' },
    ],
    note: 'ISO-8859-1 and Windows-1252 are indistinguishable without bytes in 0x80–0x9F.',
  };
}

export interface GzipAnalysisResult {
  format: 'gzip' | 'zlib' | 'unknown';
  magicHex: string;
  compressedBytes: number;
  decompressedBytes: number | null;
  ratioPercent: number | null;
  decompressedData: Uint8Array | null;
  message: string;
}

export async function analyzeCompressedBytes(bytes: Uint8Array): Promise<GzipAnalysisResult> {
  const magicHex = Array.from(bytes.subarray(0, 4))
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');

  let format: 'gzip' | 'zlib' | 'unknown' = 'unknown';
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    format = 'gzip';
  } else if (
    bytes.length >= 2 &&
    bytes[0] === 0x78 &&
    (bytes[1] === 0x01 || bytes[1] === 0x9c || bytes[1] === 0xda)
  ) {
    format = 'zlib';
  }

  if (format === 'unknown') {
    return {
      format,
      magicHex,
      compressedBytes: bytes.length,
      decompressedBytes: null,
      ratioPercent: null,
      decompressedData: null,
      message: 'No gzip (1F 8B) or zlib/deflate (78 01 / 78 9C / 78 DA) header detected.',
    };
  }

  if (typeof DecompressionStream === 'undefined') {
    return {
      format,
      magicHex,
      compressedBytes: bytes.length,
      decompressedBytes: null,
      ratioPercent: null,
      decompressedData: null,
      message: `Detected ${format.toUpperCase()} header (${magicHex}), but DecompressionStream is unavailable in this runtime.`,
    };
  }

  try {
    const stream = new Blob([new Uint8Array(bytes)])
      .stream()
      .pipeThrough(new DecompressionStream(format === 'gzip' ? 'gzip' : 'deflate'));
    const outBuf = await new Response(stream).arrayBuffer();
    const out = new Uint8Array(outBuf);
    const ratioPercent =
      out.length > 0 ? Math.round(((out.length - bytes.length) / out.length) * 1000) / 10 : 0;
    return {
      format,
      magicHex,
      compressedBytes: bytes.length,
      decompressedBytes: out.length,
      ratioPercent,
      decompressedData: out,
      message: `Detected ${format.toUpperCase()} (${magicHex}). Decompressed ${bytes.length} B → ${out.length} B (${ratioPercent}% savings).`,
    };
  } catch (err) {
    return {
      format,
      magicHex,
      compressedBytes: bytes.length,
      decompressedBytes: null,
      ratioPercent: null,
      decompressedData: null,
      message: `Header looks like ${format.toUpperCase()}, but decompression failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function estimateGzipSavings(bytes: Uint8Array): Promise<{
  originalBytes: number;
  gzippedBytes: number;
  savingsPercent: number;
  gzipped: Uint8Array;
}> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error('CompressionStream is not available in this runtime.');
  }
  const stream = new Blob([new Uint8Array(bytes)])
    .stream()
    .pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  const gzipped = new Uint8Array(buf);
  const savingsPercent =
    bytes.length > 0 ? Math.round(((bytes.length - gzipped.length) / bytes.length) * 1000) / 10 : 0;
  return {
    originalBytes: bytes.length,
    gzippedBytes: gzipped.length,
    savingsPercent,
    gzipped,
  };
}

export function uuencodeBytes(bytes: Uint8Array, filename = 'output.bin', mode = '644'): string {
  const lines: string[] = [`begin ${mode} ${filename}`];
  const encChar = (val: number): string => {
    const v = val & 0x3f;
    return v === 0 ? '`' : String.fromCharCode(v + 32);
  };

  for (let offset = 0; offset < bytes.length; offset += 45) {
    const chunkLen = Math.min(45, bytes.length - offset);
    let line = encChar(chunkLen);
    for (let i = 0; i < chunkLen; i += 3) {
      const b0 = bytes[offset + i];
      const b1 = offset + i + 1 < bytes.length && i + 1 < chunkLen ? bytes[offset + i + 1] : 0;
      const b2 = offset + i + 2 < bytes.length && i + 2 < chunkLen ? bytes[offset + i + 2] : 0;
      line += encChar(b0 >>> 2);
      line += encChar(((b0 << 4) | (b1 >>> 4)) & 0x3f);
      line += encChar(((b1 << 2) | (b2 >>> 6)) & 0x3f);
      line += encChar(b2 & 0x3f);
    }
    lines.push(line);
  }
  lines.push('`');
  lines.push('end');
  return lines.join('\n');
}

export interface UudecodeResult {
  filename: string;
  mode: string;
  bytes: Uint8Array;
}

export function uudecodeText(input: string): UudecodeResult {
  const lines = input.replace(/\r\n/g, '\n').split('\n');
  let startIdx = -1;
  let mode = '644';
  let filename = 'decoded.bin';

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^begin\s+([0-7]{3,4})\s+(.+)$/);
    if (m) {
      startIdx = i + 1;
      mode = m[1];
      filename = m[2].trim();
      break;
    }
  }
  if (startIdx === -1) {
    throw new Error('Missing uuencode header line ("begin 644 filename").');
  }

  const decChar = (ch: string): number => {
    const c = ch.charCodeAt(0);
    if (c === 96 || c === 32) return 0; // '`' or ' ' represents 0
    return (c - 32) & 0x3f;
  };

  const out: number[] = [];
  let foundEnd = false;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === 'end') {
      foundEnd = true;
      break;
    }
    if (!line || line === '`' || line === ' ') continue;
    const count = decChar(line[0]);
    if (count === 0) continue;
    let pos = 1;
    let emitted = 0;
    while (emitted < count && pos < line.length) {
      const c0 = decChar(line[pos++] || ' ');
      const c1 = decChar(line[pos++] || ' ');
      const c2 = decChar(line[pos++] || ' ');
      const c3 = decChar(line[pos++] || ' ');
      if (emitted < count) {
        out.push(((c0 << 2) | (c1 >>> 4)) & 0xff);
        emitted += 1;
      }
      if (emitted < count) {
        out.push(((c1 << 4) | (c2 >>> 2)) & 0xff);
        emitted += 1;
      }
      if (emitted < count) {
        out.push(((c2 << 6) | c3) & 0xff);
        emitted += 1;
      }
    }
  }

  if (!foundEnd) {
    throw new Error('Missing uuencode footer line ("end").');
  }

  return {
    filename,
    mode,
    bytes: new Uint8Array(out),
  };
}

export interface ApiSnippetConfig {
  method: string;
  url: string;
  headers: Array<{ key: string; value: string }>;
  body?: string;
}

export function buildApiSnippets(cfg: ApiSnippetConfig): {
  fetchSnippet: string;
  curlSnippet: string;
  axiosSnippet: string;
} {
  const method = (cfg.method || 'POST').toUpperCase();
  const url = cfg.url.trim() || 'https://api.example.com/upload';
  const hdrObj: Record<string, string> = {};
  for (const h of cfg.headers) {
    if (h.key.trim()) hdrObj[h.key.trim()] = h.value;
  }
  const hasBody = method !== 'GET' && method !== 'HEAD' && Boolean(cfg.body);
  const bodyStr = hasBody ? cfg.body || '' : '';

  const fetchLines = [`const response = await fetch(${JSON.stringify(url)}, {`];
  fetchLines.push(`  method: ${JSON.stringify(method)},`);
  if (Object.keys(hdrObj).length > 0) {
    fetchLines.push(`  headers: ${JSON.stringify(hdrObj, null, 2).replace(/\n/g, '\n  ')},`);
  }
  if (hasBody) {
    fetchLines.push(`  body: ${JSON.stringify(bodyStr)},`);
  }
  fetchLines.push('});');
  fetchLines.push('const text = await response.text();');
  fetchLines.push('console.log(response.status, text);');

  const curlParts = [`curl -X ${method} '${url.replace(/'/g, "'\\''")}'`];
  for (const [k, v] of Object.entries(hdrObj)) {
    curlParts.push(`  -H '${`${k}: ${v}`.replace(/'/g, "'\\''")}'`);
  }
  if (hasBody) {
    curlParts.push(`  --data-raw '${bodyStr.replace(/'/g, "'\\''")}'`);
  }

  const axiosLines = [
    "import axios from 'axios';",
    '',
    'const response = await axios({',
    `  method: ${JSON.stringify(method)},`,
    `  url: ${JSON.stringify(url)},`,
  ];
  if (Object.keys(hdrObj).length > 0) {
    axiosLines.push(`  headers: ${JSON.stringify(hdrObj, null, 2).replace(/\n/g, '\n  ')},`);
  }
  if (hasBody) {
    axiosLines.push(`  data: ${JSON.stringify(bodyStr)},`);
  }
  axiosLines.push('});');
  axiosLines.push('console.log(response.status, response.data);');

  return {
    fetchSnippet: fetchLines.join('\n'),
    curlSnippet: curlParts.join(' \\\n'),
    axiosSnippet: axiosLines.join('\n'),
  };
}

export function explainHttpRequestError(err: unknown, online = true): string {
  if (!online) {
    return 'You appear to be offline. Reconnect to the internet to send HTTP requests.';
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Request blocked or unreachable. Either the server does not permit browser cross-origin requests (CORS), or there is no connection to that host.';
  }
  if (lower.includes('invalid url') || lower.includes('failed to parse url')) {
    return 'Invalid URL. Include the protocol, such as https://api.example.com/path.';
  }
  if (lower.includes('abort')) {
    return 'Request was cancelled.';
  }
  return msg || 'The request failed unexpectedly.';
}

export function isEncodeOffline(isOnline?: boolean, chunkFailed = false): boolean {
  if (chunkFailed) return true;
  if (typeof isOnline === 'boolean') return !isOnline;
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return !navigator.onLine;
  }
  return false;
}

export interface EncodeStepRow {
  chunkIndex: number;
  chars: string[];
  bytes: number[];
  binary8: string[];
  groups6: Array<{ bits: string; value: number; char: string; isPad: boolean }>;
}

export function explainBase64EncodeSteps(text: string): EncodeStepRow[] {
  const bytes = encodeTextToBytes(text, 'utf-8');
  const rows: EncodeStepRow[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const slice = Array.from(bytes.slice(i, i + 3));
    const binary8 = slice.map((b) => b.toString(2).padStart(8, '0'));
    const bitStream = binary8.join('');
    const groups6: EncodeStepRow['groups6'] = [];
    for (let g = 0; g < 24; g += 6) {
      if (g >= bitStream.length) {
        groups6.push({ bits: '------', value: -1, char: '=', isPad: true });
      } else {
        const raw = bitStream.slice(g, g + 6).padEnd(6, '0');
        const value = Number.parseInt(raw, 2);
        groups6.push({ bits: raw, value, char: B64_STD[value], isPad: false });
      }
    }
    rows.push({
      chunkIndex: i / 3,
      chars: slice.map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : `0x${b.toString(16)}`)),
      bytes: slice,
      binary8,
      groups6,
    });
  }
  return rows;
}

export interface DecodeStepRow {
  chunkIndex: number;
  chars: string[];
  indices: number[];
  binary6: string[];
  outputBytes: Array<{ bits: string; byte: number; char: string }>;
}

export function explainBase64DecodeSteps(b64: string): DecodeStepRow[] {
  const clean = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const rows: DecodeStepRow[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const quad = clean.slice(i, i + 4).padEnd(4, '=');
    const chars = quad.split('');
    const indices = chars.map((c) => (c === '=' ? -1 : B64_STD.indexOf(c)));
    const binary6 = indices.map((v) => (v < 0 ? '------' : v.toString(2).padStart(6, '0')));
    const realBits = binary6.filter((b) => !b.includes('-')).join('');
    const outputBytes: DecodeStepRow['outputBytes'] = [];
    for (let b = 0; b + 8 <= realBits.length; b += 8) {
      const bits = realBits.slice(b, b + 8);
      const byte = Number.parseInt(bits, 2);
      outputBytes.push({
        bits,
        byte,
        char: byte >= 32 && byte <= 126 ? String.fromCharCode(byte) : `[${ASCII_CONTROL_NAMES[byte] ?? `0x${byte.toString(16)}`}]`,
      });
    }
    rows.push({ chunkIndex: i / 4, chars, indices, binary6, outputBytes });
  }
  return rows;
}

export function getBase64AlphabetTable(): Array<{
  index: number;
  standard: string;
  urlSafe: string;
  binary: string;
}> {
  return Array.from({ length: 64 }, (_, index) => ({
    index,
    standard: B64_STD[index],
    urlSafe: B64_URL[index],
    binary: index.toString(2).padStart(6, '0'),
  }));
}

const ASCII_DESCRIPTIONS: Record<number, string> = {
  0: 'Null character (string terminator in C)',
  7: 'Bell / alert',
  8: 'Backspace',
  9: 'Horizontal tab (\\t)',
  10: 'Line feed / newline (\\n)',
  13: 'Carriage return (\\r)',
  27: 'Escape sequence prefix',
  32: 'Space',
  127: 'Delete',
};

export function getAsciiTable(): Array<{
  dec: number;
  hex: string;
  bin: string;
  display: string;
  isControl: boolean;
  description: string;
}> {
  return Array.from({ length: 128 }, (_, dec) => {
    const isControl = dec < 32 || dec === 127;
    const ctrlName = ASCII_CONTROL_NAMES[dec];
    return {
      dec,
      hex: `0x${dec.toString(16).toUpperCase().padStart(2, '0')}`,
      bin: dec.toString(2).padStart(8, '0'),
      display: isControl ? ctrlName : dec === 32 ? 'SP' : String.fromCharCode(dec),
      isControl,
      description:
        ASCII_DESCRIPTIONS[dec] ||
        (isControl
          ? `Control character (${ctrlName})`
          : dec >= 48 && dec <= 57
            ? `Digit ${String.fromCharCode(dec)}`
            : dec >= 65 && dec <= 90
              ? `Uppercase letter ${String.fromCharCode(dec)}`
              : dec >= 97 && dec <= 122
                ? `Lowercase letter ${String.fromCharCode(dec)}`
                : 'Printable punctuation / symbol'),
    };
  });
}
