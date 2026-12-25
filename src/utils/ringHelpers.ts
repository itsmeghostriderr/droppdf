import { checkFileLimits, type FileLimitResult } from '../config/fileLimits';

export interface ParsedPageRangeResult {
  valid: boolean;
  pages: number[];
  ranges: Array<[number, number]>;
  duplicateCount: number;
  normalized: string;
  error: string | null;
}

/**
 * Shared page-range parser used by Split, Delete Pages, Rotate, and ring popovers.
 * Validates empty strings, non-numbers, reversed ranges ("5-2"), out-of-range pages,
 * and deduplicates repeated entries while keeping clear user-facing error messages.
 */
export function parsePageRangeSpec(rawInput: string, totalPages?: number): ParsedPageRangeResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      pages: [],
      ranges: [],
      duplicateCount: 0,
      normalized: '',
      error: 'Enter at least one page or range (for example: 1-2 or 1, 3, 5-7).',
    };
  }

  const maxPage =
    typeof totalPages === 'number' && Number.isFinite(totalPages) && totalPages > 0
      ? Math.floor(totalPages)
      : null;

  const rawParts = trimmed.split(',');
  const seen = new Set<number>();
  const pages: number[] = [];
  const ranges: Array<[number, number]> = [];
  let duplicateCount = 0;

  for (const rawPart of rawParts) {
    const part = rawPart.trim();
    if (!part) {
      return {
        valid: false,
        pages: [],
        ranges: [],
        duplicateCount: 0,
        normalized: '',
        error: 'Remove empty commas from the page range.',
      };
    }

    if (part.includes('-')) {
      const bounds = part.split('-').map((s) => s.trim());
      if (bounds.length !== 2 || !/^\d+$/.test(bounds[0]) || !/^\d+$/.test(bounds[1])) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Invalid range "${part}". Use whole numbers like "1-3, 5".`,
        };
      }
      const start = Number.parseInt(bounds[0], 10);
      const end = Number.parseInt(bounds[1], 10);
      if (start < 1 || end < 1) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Page numbers start at 1 (invalid range "${part}").`,
        };
      }
      if (end < start) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Range "${part}" is reversed. Did you mean "${end}-${start}"?`,
        };
      }
      if (maxPage !== null && (start > maxPage || end > maxPage)) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Range "${part}" is out of range. This PDF has ${maxPage} page${maxPage === 1 ? '' : 's'}.`,
        };
      }
      ranges.push([start, end]);
      for (let p = start; p <= end; p++) {
        if (seen.has(p)) {
          duplicateCount += 1;
        } else {
          seen.add(p);
          pages.push(p);
        }
      }
    } else {
      if (!/^\d+$/.test(part)) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Invalid page "${part}". Use numbers like "1-3, 5".`,
        };
      }
      const num = Number.parseInt(part, 10);
      if (num < 1) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Page numbers start at 1 (found "${part}").`,
        };
      }
      if (maxPage !== null && num > maxPage) {
        return {
          valid: false,
          pages: [],
          ranges: [],
          duplicateCount: 0,
          normalized: '',
          error: `Page ${num} is out of range. This PDF has ${maxPage} page${maxPage === 1 ? '' : 's'}.`,
        };
      }
      ranges.push([num, num]);
      if (seen.has(num)) {
        duplicateCount += 1;
      } else {
        seen.add(num);
        pages.push(num);
      }
    }
  }

  pages.sort((a, b) => a - b);
  return {
    valid: true,
    pages,
    ranges,
    duplicateCount,
    normalized: compressPagesToRangeString(pages),
    error: null,
  };
}

export function compressPagesToRangeString(pages: readonly number[]): string {
  if (pages.length === 0) return '';
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const segments: string[] = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      segments.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  segments.push(start === end ? `${start}` : `${start}-${end}`);
  return segments.join(', ');
}

export interface PasswordValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateProtectPasswords(
  password: string,
  confirmPassword: string,
): PasswordValidationResult {
  if (!password || !password.trim()) {
    return { valid: false, error: 'Enter a password to protect this PDF.' };
  }
  if (!confirmPassword) {
    return { valid: false, error: 'Confirm the password to continue.' };
  }
  if (password !== confirmPassword) {
    return { valid: false, error: 'Passwords do not match.' };
  }
  return { valid: true, error: null };
}

export function validateUnlockPassword(password: string): PasswordValidationResult {
  if (!password) {
    return { valid: false, error: 'Enter the PDF password.' };
  }
  return { valid: true, error: null };
}

export type ResizeMode = 'percent' | 'width' | 'height' | 'longest';

export interface ResizeCalcInput {
  origWidth: number;
  origHeight: number;
  mode: ResizeMode;
  valueRaw: string;
  secondaryValueRaw?: string;
  keepAspectRatio: boolean;
  allowEnlarge: boolean;
  origBytes?: number;
  fileName?: string;
}

export interface ResizeCalcResult {
  valid: boolean;
  width: number;
  height: number;
  isSameSize: boolean;
  upscaleBlocked: boolean;
  error: string | null;
  estimatedBytes: number | null;
  memoryWarning: FileLimitResult | null;
}

export function computeResizeDimensions(input: ResizeCalcInput): ResizeCalcResult {
  const { origWidth, origHeight, mode, valueRaw, keepAspectRatio, allowEnlarge } = input;
  const safeOrigW = Math.max(1, Math.round(origWidth));
  const safeOrigH = Math.max(1, Math.round(origHeight));

  const trimmed = valueRaw.trim();
  if (!trimmed) {
    return {
      valid: false,
      width: safeOrigW,
      height: safeOrigH,
      isSameSize: false,
      upscaleBlocked: false,
      error: mode === 'percent' ? 'Enter a percentage (e.g. 50).' : 'Enter a pixel size (e.g. 1920).',
      estimatedBytes: null,
      memoryWarning: null,
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      valid: false,
      width: safeOrigW,
      height: safeOrigH,
      isSameSize: false,
      upscaleBlocked: false,
      error: 'Enter a number greater than 0.',
      estimatedBytes: null,
      memoryWarning: null,
    };
  }

  let targetW = safeOrigW;
  let targetH = safeOrigH;
  let upscaleBlocked = false;

  if (mode === 'percent') {
    let pct = parsed;
    if (!allowEnlarge && pct > 100) {
      pct = 100;
      upscaleBlocked = true;
    }
    const factor = pct / 100;
    targetW = Math.max(1, Math.round(safeOrigW * factor));
    targetH = Math.max(1, Math.round(safeOrigH * factor));
  } else if (mode === 'width') {
    let w = Math.round(parsed);
    if (!allowEnlarge && w > safeOrigW) {
      w = safeOrigW;
      upscaleBlocked = true;
    }
    targetW = Math.max(1, w);
    if (keepAspectRatio) {
      targetH = Math.max(1, Math.round((safeOrigH / safeOrigW) * targetW));
    } else if (input.secondaryValueRaw && input.secondaryValueRaw.trim()) {
      const hRaw = Number(input.secondaryValueRaw.trim());
      if (!Number.isFinite(hRaw) || hRaw <= 0) {
        return {
          valid: false,
          width: safeOrigW,
          height: safeOrigH,
          isSameSize: false,
          upscaleBlocked: false,
          error: 'Height must be a number greater than 0.',
          estimatedBytes: null,
          memoryWarning: null,
        };
      }
      targetH = Math.max(1, !allowEnlarge && hRaw > safeOrigH ? safeOrigH : Math.round(hRaw));
    } else {
      targetH = safeOrigH;
    }
  } else if (mode === 'height') {
    let h = Math.round(parsed);
    if (!allowEnlarge && h > safeOrigH) {
      h = safeOrigH;
      upscaleBlocked = true;
    }
    targetH = Math.max(1, h);
    if (keepAspectRatio) {
      targetW = Math.max(1, Math.round((safeOrigW / safeOrigH) * targetH));
    } else if (input.secondaryValueRaw && input.secondaryValueRaw.trim()) {
      const wRaw = Number(input.secondaryValueRaw.trim());
      if (!Number.isFinite(wRaw) || wRaw <= 0) {
        return {
          valid: false,
          width: safeOrigW,
          height: safeOrigH,
          isSameSize: false,
          upscaleBlocked: false,
          error: 'Width must be a number greater than 0.',
          estimatedBytes: null,
          memoryWarning: null,
        };
      }
      targetW = Math.max(1, !allowEnlarge && wRaw > safeOrigW ? safeOrigW : Math.round(wRaw));
    } else {
      targetW = safeOrigW;
    }
  } else if (mode === 'longest') {
    const longestOrig = Math.max(safeOrigW, safeOrigH);
    let targetLongest = Math.round(parsed);
    if (!allowEnlarge && targetLongest > longestOrig) {
      targetLongest = longestOrig;
      upscaleBlocked = true;
    }
    const ratio = targetLongest / longestOrig;
    targetW = Math.max(1, Math.round(safeOrigW * ratio));
    targetH = Math.max(1, Math.round(safeOrigH * ratio));
  }

  const isSameSize = targetW === safeOrigW && targetH === safeOrigH;

  let estimatedBytes: number | null = null;
  if (typeof input.origBytes === 'number' && input.origBytes > 0) {
    const areaRatio = (targetW * targetH) / (safeOrigW * safeOrigH);
    estimatedBytes = Math.max(1024, Math.round(input.origBytes * Math.pow(areaRatio, 0.85)));
  }

  const limitRes = checkFileLimits('imageUtilities', [
    {
      name: input.fileName || 'image',
      sizeBytes: estimatedBytes ?? input.origBytes ?? 0,
      width: targetW,
      height: targetH,
    },
  ]);

  const memoryWarning = limitRes.level !== 'ok' ? limitRes : null;

  return {
    valid: true,
    width: targetW,
    height: targetH,
    isSameSize,
    upscaleBlocked,
    error: null,
    estimatedBytes,
    memoryWarning,
  };
}

export function computeBatchResizeResults(
  items: Array<{ origWidth: number; origHeight: number; origBytes?: number; fileName?: string }>,
  shared: Omit<ResizeCalcInput, 'origWidth' | 'origHeight' | 'origBytes' | 'fileName'>,
): ResizeCalcResult[] {
  return items.map((item) =>
    computeResizeDimensions({
      ...shared,
      origWidth: item.origWidth,
      origHeight: item.origHeight,
      origBytes: item.origBytes,
      fileName: item.fileName,
    }),
  );
}

export function stripFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function buildOutputFileName(
  originalName: string,
  suffix: string,
  newExtension?: string,
): string {
  const stem = stripFileExtension(originalName);
  const ext = (newExtension || getFileExtension(originalName) || 'pdf').replace(/^\./, '');
  return `${stem}${suffix}.${ext}`;
}

/**
 * Ensures we never overwrite an existing filename by appending " (1)", " (2)", etc.
 */
export function resolveUniqueFileName(
  desiredName: string,
  existingNames: Iterable<string>,
): string {
  const taken = new Set(Array.from(existingNames, (n) => n.toLowerCase()));
  if (!taken.has(desiredName.toLowerCase())) return desiredName;

  const dotIdx = desiredName.lastIndexOf('.');
  const stem = dotIdx > 0 ? desiredName.slice(0, dotIdx) : desiredName;
  const ext = dotIdx > 0 ? desiredName.slice(dotIdx) : '';

  let counter = 1;
  while (taken.has(`${stem} (${counter})${ext}`.toLowerCase())) {
    counter += 1;
  }
  return `${stem} (${counter})${ext}`;
}

export function formatFriendlyRingError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Operation failed.');
  const lower = raw.toLowerCase();

  if (lower.includes('invalid password') || lower.includes('incorrect password') || lower.includes('wrong password')) {
    return 'Wrong password. Check the password and try again.';
  }
  if (lower.includes('out of range') || lower.includes('outside the document range')) {
    return raw;
  }
  if (
    lower.includes('ebusy') ||
    lower.includes('being used by another process') ||
    lower.includes('access is denied') ||
    lower.includes('permission denied')
  ) {
    return 'The file is currently in use by another program. Close it and try again.';
  }
  if (lower.includes('heic') || lower.includes('heif')) {
    return 'This HEIC/HEIF image could not be decoded on this device. Convert it to JPG or PNG first.';
  }
  if (lower.includes('encrypted') || lower.includes('password-protected')) {
    return 'This PDF is password-protected. Unlock it first before running this tool.';
  }
  return raw;
}

const SENSITIVE_KEY_RE = /pass|pwd|secret|token/i;

/**
 * Strips any password/secret keys before saving last-used options or sending diagnostics.
 */
export function stripPasswordsFromObject(
  input: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!input || typeof input !== 'object') return {};
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEY_RE.test(key)) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = stripPasswordsFromObject(value as Record<string, unknown>);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Returns ONLY non-sensitive option key names (never values, never password keys)
 * for Diagnostics logging.
 */
export function sanitizeOptionNamesForDiagnostics(
  input: Record<string, unknown> | null | undefined,
): string[] {
  if (!input || typeof input !== 'object') return [];
  return Object.keys(input).filter((k) => !SENSITIVE_KEY_RE.test(k));
}

export interface RingPopupLayoutMetrics {
  compact: boolean;
  ultraCompact: boolean;
  width: number;
  maxMergeRows: number;
}

const WIDE_RING_POPUP_TOOLS = new Set([
  'protect',
  'split',
  'ocr',
  'imageResize',
  'merge',
]);

export function resolveRingPopupLayoutMetrics(
  toolId: string,
  availWidth: number,
  availHeight: number,
): RingPopupLayoutMetrics {
  const safeW = Number.isFinite(availWidth) && availWidth > 0 ? availWidth : 1280;
  const safeH = Number.isFinite(availHeight) && availHeight > 0 ? availHeight : 800;
  const compact = safeH <= 740 || safeW <= 1100;
  const ultraCompact = safeH <= 540;
  const isWideTool = WIDE_RING_POPUP_TOOLS.has(toolId);
  const desiredWidth = compact ? (isWideTool ? 440 : 400) : isWideTool ? 420 : 380;
  const maxWidthAllowed = Math.max(340, Math.floor(safeW - 16));
  const supported = [440, 420, 400, 380, 360, 340];
  const width =
    supported.find((candidate) => candidate <= desiredWidth && candidate <= maxWidthAllowed) ?? 340;
  const maxMergeRows = ultraCompact ? 3 : compact ? 4 : 5;
  return { compact, ultraCompact, width, maxMergeRows };
}

export function partitionMergePaths<T>(
  paths: readonly T[],
  maxVisible: number,
): { visible: T[]; hiddenCount: number } {
  const limit = Math.max(1, Math.floor(maxVisible));
  if (paths.length <= limit) {
    return { visible: [...paths], hiddenCount: 0 };
  }
  return {
    visible: paths.slice(0, limit),
    hiddenCount: paths.length - limit,
  };
}
