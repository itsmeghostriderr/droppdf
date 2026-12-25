/**
 * Safe SVG sanitizer for local client-side image processing and previews.
 * Strips executable elements, event handlers, external resource URLs,
 * DTD/entity declarations, and unsafe CSS constructs so untrusted SVGs
 * cannot run scripts or fetch external resources.
 *
 * Works identically in browser WebViews and Node.js tests without extra dependencies.
 */

export interface SanitizedSvgResult {
  safeSvg: string;
  width: number;
  height: number;
  removedCount: number;
}

const MAX_SVG_BYTES = 16 * 1024 * 1024; // 16 MiB safety cap
const MIN_DIMENSION = 1;
const MAX_DIMENSION = 8192;
const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 600;

const BLOCKED_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'applet',
  'audio',
  'video',
  'source',
  'track',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'animate',
  'set',
  'animatemotion',
  'animatetransform',
  'animatecolor',
  'discard',
  'handler',
  'listener',
]);

const URL_ATTRS = new Set([
  'href',
  'xlink:href',
  'src',
  'action',
  'formaction',
  'poster',
  'data',
  'background',
]);

const REFERENCE_ATTRS = new Set([
  'fill',
  'stroke',
  'filter',
  'mask',
  'clip-path',
  'marker',
  'marker-start',
  'marker-mid',
  'marker-end',
  'style',
]);

const SAFE_RASTER_DATA_URI = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;

export function isSvgInput(bytes: Uint8Array, mimeType?: string, fileName?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  const name = (fileName || '').toLowerCase();
  if (mime.includes('svg') || name.endsWith('.svg') || name.endsWith('.svgz')) {
    return true;
  }
  const headLen = Math.min(bytes.byteLength, 512);
  if (headLen === 0) return false;
  let head = '';
  for (let i = 0; i < headLen; i++) {
    head += String.fromCharCode(bytes[i]);
  }
  const trimmed = head.replace(/^\uFEFF/, '').trimStart().toLowerCase();
  if (trimmed.startsWith('<svg')) return true;
  if ((trimmed.startsWith('<?xml') || trimmed.startsWith('<!--') || trimmed.startsWith('<!doctype')) && /<svg[\s>]/i.test(trimmed)) {
    return true;
  }
  return false;
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function isSafeUrlValue(rawValue: string): boolean {
  const decoded = decodeBasicEntities(rawValue).replace(/[\u0000-\u0020\u007f]+/g, '').trim();
  if (!decoded) return false;
  if (decoded.startsWith('#')) {
    return /^#[A-Za-z0-9_.:-]+$/.test(decoded);
  }
  if (SAFE_RASTER_DATA_URI.test(decoded)) {
    return true;
  }
  // Reject all schemes (http, https, javascript, vbscript, file, ftp, data:image/svg+xml, etc.) and protocol-relative URLs.
  return false;
}

function sanitizeCssUrlReferences(css: string): { value: string; removed: number } {
  let removed = 0;
  let out = css;

  // Remove @import rules and legacy IE expression()/behavior/moz-binding
  out = out.replace(/@import\b[^;]*;?/gi, () => {
    removed += 1;
    return '';
  });
  out = out.replace(/@font-face\s*\{[^}]*\}/gi, () => {
    removed += 1;
    return '';
  });
  out = out.replace(/expression\s*\([^)]*\)/gi, () => {
    removed += 1;
    return 'none';
  });
  out = out.replace(/(?:behavior|-moz-binding)\s*:[^;"]*;?/gi, () => {
    removed += 1;
    return '';
  });
  // Block javascript:/vbscript:/data: outside safe raster url()
  out = out.replace(/url\s*\(\s*(['"]?)([^)'"]*)\1\s*\)/gi, (match, _quote: string, inner: string) => {
    const trimmed = inner.trim();
    if (isSafeUrlValue(trimmed)) {
      return match;
    }
    removed += 1;
    return 'none';
  });

  return { value: out, removed };
}

function sanitizeStyleText(cssText: string): { value: string; removed: number } {
  const decoded = decodeBasicEntities(cssText);
  return sanitizeCssUrlReferences(decoded);
}

function parseLength(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const match = raw.trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(px|pt|pc|cm|mm|in)?$/i);
  if (!match) return null;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  const scale =
    unit === 'pt'
      ? 96 / 72
      : unit === 'pc'
        ? 16
        : unit === 'in'
          ? 96
          : unit === 'cm'
            ? 96 / 2.54
            : unit === 'mm'
              ? 96 / 25.4
              : 1;
  return num * scale;
}

function clampDim(val: number): number {
  return Math.max(MIN_DIMENSION, Math.min(MAX_DIMENSION, Math.round(val)));
}

function extractDimensionsFromOpenTag(attrs: string): { width: number; height: number } {
  const attrMap = parseAttributes(attrs);
  const wRaw = attrMap.get('width');
  const hRaw = attrMap.get('height');
  const viewBoxRaw = attrMap.get('viewbox');

  let w = parseLength(wRaw);
  let h = parseLength(hRaw);

  if (viewBoxRaw) {
    const parts = viewBoxRaw
      .trim()
      .split(/[\s,]+/)
      .map((p) => parseFloat(p));
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
      if (!w && !h) {
        w = parts[2];
        h = parts[3];
      } else if (w && !h) {
        h = (w * parts[3]) / parts[2];
      } else if (!w && h) {
        w = (h * parts[2]) / parts[3];
      }
    }
  }

  let finalW = w || DEFAULT_WIDTH;
  let finalH = h || DEFAULT_HEIGHT;
  if (finalW > MAX_DIMENSION || finalH > MAX_DIMENSION) {
    const scale = Math.min(MAX_DIMENSION / finalW, MAX_DIMENSION / finalH);
    finalW *= scale;
    finalH *= scale;
  }
  return { width: clampDim(finalW), height: clampDim(finalH) };
}

function parseAttributes(rawAttrs: string): Map<string, string> {
  const map = new Map<string, string>();
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rawAttrs)) !== null) {
    const name = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    map.set(name, val);
  }
  return map;
}

function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeAttributeList(rawAttrs: string): { attrs: string; removed: number } {
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const kept: string[] = [];
  let removed = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(rawAttrs)) !== null) {
    const origName = m[1];
    const lowerName = origName.toLowerCase();
    const rawVal = m[2] ?? m[3] ?? m[4] ?? '';

    // Strip all inline event handlers (onclick, onload, onerror, etc.)
    if (lowerName.startsWith('on')) {
      removed += 1;
      continue;
    }

    // Strip xml:base which can redirect relative references
    if (lowerName === 'xml:base') {
      removed += 1;
      continue;
    }

    if (URL_ATTRS.has(lowerName)) {
      if (!isSafeUrlValue(rawVal)) {
        removed += 1;
        continue;
      }
      kept.push(`${origName}="${escapeAttrValue(decodeBasicEntities(rawVal).trim())}"`);
      continue;
    }

    if (REFERENCE_ATTRS.has(lowerName)) {
      const cleaned = sanitizeCssUrlReferences(decodeBasicEntities(rawVal));
      removed += cleaned.removed;
      const val = cleaned.value.trim();
      if (val) {
        kept.push(`${origName}="${escapeAttrValue(val)}"`);
      }
      continue;
    }

    // Extra defense: strip any attribute whose value contains javascript:/vbscript:
    const decodedLower = decodeBasicEntities(rawVal).replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (
      decodedLower.includes('javascript:') ||
      decodedLower.includes('vbscript:') ||
      decodedLower.includes('data:text/html') ||
      decodedLower.includes('data:image/svg+xml')
    ) {
      removed += 1;
      continue;
    }

    if (m[2] !== undefined || m[3] !== undefined || m[4] !== undefined) {
      kept.push(`${origName}="${escapeAttrValue(rawVal)}"`);
    } else {
      kept.push(origName);
    }
  }

  return { attrs: kept.length > 0 ? ` ${kept.join(' ')}` : '', removed };
}

/**
 * Strips DTD/entities, comments, processing instructions, dangerous elements/subtrees,
 * inline event handlers, and external/unsafe URLs from an SVG string.
 */
export function sanitizeSvg(input: string | Uint8Array): SanitizedSvgResult {
  let raw: string;
  if (typeof input === 'string') {
    if (new TextEncoder().encode(input).byteLength > MAX_SVG_BYTES) {
      throw new Error('SVG file is too large to process safely (max 16 MB).');
    }
    raw = input;
  } else {
    if (input.byteLength === 0) {
      throw new Error('SVG file is empty.');
    }
    if (input.byteLength > MAX_SVG_BYTES) {
      throw new Error('SVG file is too large to process safely (max 16 MB).');
    }
    raw = new TextDecoder('utf-8', { fatal: false }).decode(input);
  }

  raw = raw.replace(/^\uFEFF/, '').trim();
  if (!raw || !/<svg[\s>/]/i.test(raw)) {
    throw new Error('File is not a valid SVG image.');
  }

  let removedCount = 0;

  // Strip DOCTYPE (including nested internal subsets like <!ENTITY ...>)
  let work = raw;
  const doctypeRe = /<!DOCTYPE\b[^[>]*(\[[\s\S]*?\])?[^>]*>/gi;
  work = work.replace(doctypeRe, () => {
    removedCount += 1;
    return '';
  });

  // Strip stray ENTITY / ATTLIST / ELEMENT declarations
  work = work.replace(/<!(?:ENTITY|ATTLIST|ELEMENT|NOTATION)\b[^>]*>/gi, () => {
    removedCount += 1;
    return '';
  });

  // Strip XML processing instructions (e.g. <?xml-stylesheet ...?>)
  work = work.replace(/<\?[\s\S]*?\?>/g, () => {
    removedCount += 1;
    return '';
  });

  // Strip HTML/XML comments
  work = work.replace(/<!--[\s\S]*?-->/g, () => {
    removedCount += 1;
    return '';
  });

  // Tokenize tags cleanly (quote-aware) to drop blocked element subtrees and sanitize remaining tags.
  const tokenRe = /<\/?([A-Za-z_][A-Za-z0-9_.:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let result = '';
  let lastIndex = 0;
  let blockedStack: string[] = [];
  let inStyle = false;
  let rootSeen = false;
  let dims = { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT };
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(work)) !== null) {
    const textBetween = work.slice(lastIndex, match.index);
    if (blockedStack.length === 0 && rootSeen) {
      if (inStyle) {
        const cleanedStyle = sanitizeStyleText(textBetween);
        removedCount += cleanedStyle.removed;
        result += cleanedStyle.value;
      } else {
        result += textBetween;
      }
    }
    lastIndex = tokenRe.lastIndex;

    const fullTag = match[0];
    const isClosing = fullTag.startsWith('</');
    const isSelfClosing = match[3] === '/';
    const rawName = match[1];
    const localName = rawName.toLowerCase().includes(':')
      ? rawName.toLowerCase().split(':').pop()!
      : rawName.toLowerCase();
    const rawAttrs = match[2] || '';

    if (isClosing) {
      if (blockedStack.length > 0) {
        if (blockedStack[blockedStack.length - 1] === localName) {
          blockedStack.pop();
        }
        continue;
      }
      if (!rootSeen) continue;
      if (localName === 'style') {
        inStyle = false;
      }
      result += `</${rawName}>`;
      if (localName === 'svg' && blockedStack.length === 0) {
        // Keep closing svg and continue safely
      }
      continue;
    }

    if (blockedStack.length > 0) {
      if (!isSelfClosing && BLOCKED_TAGS.has(localName)) {
        blockedStack.push(localName);
      }
      continue;
    }

    if (BLOCKED_TAGS.has(localName)) {
      removedCount += 1;
      if (!isSelfClosing) {
        blockedStack.push(localName);
      }
      continue;
    }

    if (!rootSeen) {
      if (localName !== 'svg') {
        continue;
      }
      rootSeen = true;
      dims = extractDimensionsFromOpenTag(rawAttrs);
    }

    const sanitizedAttrs = sanitizeAttributeList(rawAttrs);
    removedCount += sanitizedAttrs.removed;

    // Ensure root <svg> has xmlns so Blob('image/svg+xml') always renders reliably in <img>
    let extraAttrs = '';
    if (localName === 'svg' && !/\bxmlns\s*=/i.test(sanitizedAttrs.attrs)) {
      extraAttrs = ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (localName === 'svg') {
      if (!/\bwidth\s*=/i.test(sanitizedAttrs.attrs)) {
        extraAttrs += ` width="${dims.width}"`;
      }
      if (!/\bheight\s*=/i.test(sanitizedAttrs.attrs)) {
        extraAttrs += ` height="${dims.height}"`;
      }
    }

    if (localName === 'style' && !isSelfClosing) {
      inStyle = true;
    }

    result += `<${rawName}${extraAttrs}${sanitizedAttrs.attrs}${isSelfClosing ? '/>' : '>'}`;
  }

  if (!rootSeen || !/<svg[\s>/]/i.test(result)) {
    throw new Error('File is not a valid SVG image.');
  }

  // Ensure root tag is properly closed if truncated
  if (!/<\/svg\s*>/i.test(result) && !/<svg[^>]*\/>$/i.test(result)) {
    result += '</svg>';
  }

  return {
    safeSvg: result.trim(),
    width: dims.width,
    height: dims.height,
    removedCount,
  };
}
