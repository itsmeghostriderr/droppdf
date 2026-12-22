import { TOOLS_CATALOG, detectFileKind, type ToolDefinition } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';

export type RingFileGroup = 'pdf' | 'image' | 'office';
export type RingTriggerMode = 'automatic' | 'alt' | 'ctrl' | 'shift';
export type RingSizePreset = 'small' | 'medium' | 'large';
export type RingPresetId = 'simple' | 'standard' | 'all' | 'default';

/**
 * Tool identifiers usable inside the radial ring.
 * Matches all 22 catalog ToolIds plus direct single-action image ops
 * supported by PdfEngine (imageCompress, imageResize, imageConvert).
 */
export type RingToolKey = ToolId | 'imageCompress' | 'imageResize' | 'imageConvert';

export interface RingToolMeta {
  id: RingToolKey;
  engineToolId: ToolId;
  name: string;
  shortName: string;
  description: string;
  acceptKinds: RingFileGroup[];
  needsOptionsInOverlay?: boolean;
}

export interface RingSettings {
  enabled: boolean;
  triggerMode: RingTriggerMode;
  ringSize: RingSizePreset;
  animationsEnabled: boolean;
  hotkey: string;
  startWithWindows: boolean;
  runInBackground: boolean;
  openFolderAfterDone: boolean;
  outputFolderMode: 'next-to-original' | 'custom';
  customOutputFolder: string;
  pausedUntil: number | null;
  firstRunAutostartPrompted: boolean;
  toolsByGroup: Record<RingFileGroup, RingToolKey[]>;
}

export interface RingDiagnostics {
  watcherRunning: boolean;
  mouseHookInstalled: boolean;
  trayIconCreated: boolean;
  autostartEnabled: boolean;
  platform: string;
  platformNote: string | null;
  lastDrag: {
    timestampMs: number;
    windowClass: string;
    fileCount: number;
    detectedType: string;
  } | null;
  lastHideReason: string | null;
  inputDeviceNote: string;
  lastError: string | null;
  appVersion: string;
  logFilePath: string | null;
}

export const RING_MAX_SEGMENTS = 8;
export const RING_MIN_SEGMENTS = 3;

export const RING_SIZE_RADII: Record<RingSizePreset, number> = {
  small: 122,
  medium: 142,
  large: 164,
};

const DIRECT_IMAGE_RING_TOOLS: RingToolMeta[] = [
  {
    id: 'imageCompress',
    engineToolId: 'imageUtilities',
    name: 'Compress Image',
    shortName: 'Compress',
    description: 'Shrink JPG, PNG, or WebP file size locally and strip EXIF.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: true,
  },
  {
    id: 'imageResize',
    engineToolId: 'imageUtilities',
    name: 'Resize Image',
    shortName: 'Resize',
    description: 'Scale width and height cleanly while preserving aspect ratio.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: true,
  },
  {
    id: 'imageConvert',
    engineToolId: 'imageUtilities',
    name: 'Convert Image',
    shortName: 'Convert',
    description: 'Convert between PNG, JPG, and WebP formats offline.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: true,
  },
];

const OPTION_POPOVER_TOOLS = new Set<RingToolKey>([
  'split',
  'rotate',
  'compress',
  'protect',
  'unlock',
  'watermark',
  'ocr',
  'pdfToImages',
  'imageCompress',
  'imageResize',
  'imageConvert',
  'reorder',
  'deletePages',
  'annotate',
  'editMetadata',
]);

export const RING_ELIGIBLE_TOOLS: RingToolMeta[] = [
  ...TOOLS_CATALOG.filter((t) => t.id !== 'imageUtilities').map((t) => ({
    id: t.id as RingToolKey,
    engineToolId: t.id,
    name: t.name,
    shortName: t.shortName,
    description: t.description,
    acceptKinds: t.acceptKinds as RingFileGroup[],
    needsOptionsInOverlay: OPTION_POPOVER_TOOLS.has(t.id),
  })),
  ...DIRECT_IMAGE_RING_TOOLS,
  {
    id: 'imageUtilities',
    engineToolId: 'imageUtilities',
    name: 'Image Utilities',
    shortName: 'Image Tools',
    description: 'Full resize, compress, format conversion, and EXIF stripper.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: true,
  },
];

export const DEFAULT_RING_TOOLS_BY_GROUP: Record<RingFileGroup, RingToolKey[]> = {
  pdf: ['merge', 'split', 'compress', 'pdfToWord', 'ocr', 'protect', 'rotate'],
  image: ['imagesToPdf', 'imageCompress', 'imageResize', 'imageConvert', 'removeBackground'],
  office: ['officeToPdf'],
};

export const RING_TOOL_PRESETS: Record<
  RingFileGroup,
  Record<RingPresetId, RingToolKey[]>
> = {
  pdf: {
    simple: ['merge', 'split', 'compress', 'pdfToWord', 'ocr'],
    standard: ['merge', 'split', 'compress', 'pdfToWord', 'ocr', 'protect', 'rotate'],
    all: ['merge', 'split', 'compress', 'pdfToWord', 'ocr', 'protect', 'rotate', 'pdfToImages'],
    default: [...DEFAULT_RING_TOOLS_BY_GROUP.pdf],
  },
  image: {
    simple: ['imagesToPdf', 'imageCompress', 'imageResize', 'imageConvert', 'removeBackground'],
    standard: ['imagesToPdf', 'imageCompress', 'imageResize', 'imageConvert', 'removeBackground', 'ocr', 'imageUtilities'],
    all: ['imagesToPdf', 'imageCompress', 'imageResize', 'imageConvert', 'removeBackground', 'ocr', 'imageUtilities'],
    default: [...DEFAULT_RING_TOOLS_BY_GROUP.image],
  },
  office: {
    simple: ['officeToPdf'],
    standard: ['officeToPdf'],
    all: ['officeToPdf'],
    default: ['officeToPdf'],
  },
};

export const DEFAULT_RING_SETTINGS: RingSettings = {
  enabled: true,
  triggerMode: 'automatic',
  ringSize: 'medium',
  animationsEnabled: true,
  hotkey: 'Ctrl+Shift+D',
  startWithWindows: true,
  runInBackground: true,
  openFolderAfterDone: false,
  outputFolderMode: 'next-to-original',
  customOutputFolder: '',
  pausedUntil: null,
  firstRunAutostartPrompted: false,
  toolsByGroup: {
    pdf: [...DEFAULT_RING_TOOLS_BY_GROUP.pdf],
    image: [...DEFAULT_RING_TOOLS_BY_GROUP.image],
    office: [...DEFAULT_RING_TOOLS_BY_GROUP.office],
  },
};

export function getEligibleToolsForGroup(group: RingFileGroup): RingToolMeta[] {
  return RING_ELIGIBLE_TOOLS.filter((tool) => tool.acceptKinds.includes(group));
}

export function getMinSegmentsForGroup(group: RingFileGroup): number {
  const eligibleCount = getEligibleToolsForGroup(group).length;
  return Math.min(RING_MIN_SEGMENTS, Math.max(1, eligibleCount));
}

export function getRingToolMeta(id: RingToolKey): RingToolMeta | undefined {
  return RING_ELIGIBLE_TOOLS.find((t) => t.id === id);
}

export function toRingToolDefinition(id: RingToolKey): ToolDefinition {
  const meta = getRingToolMeta(id);
  const catalogMatch = TOOLS_CATALOG.find((t) => t.id === (meta?.engineToolId ?? id));
  if (meta && catalogMatch) {
    return {
      ...catalogMatch,
      id: meta.engineToolId,
      name: meta.name,
      shortName: meta.shortName,
      description: meta.description,
    };
  }
  return TOOLS_CATALOG[0];
}

export function sanitizeGroupTools(
  group: RingFileGroup,
  list: unknown,
): RingToolKey[] {
  const eligibleIds = new Set(getEligibleToolsForGroup(group).map((t) => t.id));
  const cleaned: RingToolKey[] = [];
  if (Array.isArray(list)) {
    for (const item of list) {
      if (
        typeof item === 'string' &&
        eligibleIds.has(item as RingToolKey) &&
        !cleaned.includes(item as RingToolKey)
      ) {
        cleaned.push(item as RingToolKey);
      }
      if (cleaned.length >= RING_MAX_SEGMENTS) break;
    }
  }
  const minReq = getMinSegmentsForGroup(group);
  if (cleaned.length < minReq) {
    for (const fallback of DEFAULT_RING_TOOLS_BY_GROUP[group]) {
      if (!cleaned.includes(fallback)) {
        cleaned.push(fallback);
      }
      if (cleaned.length >= minReq) break;
    }
  }
  return cleaned.slice(0, RING_MAX_SEGMENTS);
}

export function normalizeRingSettings(raw: unknown): RingSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const triggerMode: RingTriggerMode =
    obj.triggerMode === 'alt' ||
    obj.triggerMode === 'ctrl' ||
    obj.triggerMode === 'shift' ||
    obj.triggerMode === 'automatic'
      ? obj.triggerMode
      : DEFAULT_RING_SETTINGS.triggerMode;

  const ringSize: RingSizePreset =
    obj.ringSize === 'small' || obj.ringSize === 'medium' || obj.ringSize === 'large'
      ? obj.ringSize
      : DEFAULT_RING_SETTINGS.ringSize;

  const toolsRaw =
    obj.toolsByGroup && typeof obj.toolsByGroup === 'object'
      ? (obj.toolsByGroup as Record<string, unknown>)
      : {};

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_RING_SETTINGS.enabled,
    triggerMode,
    ringSize,
    animationsEnabled:
      typeof obj.animationsEnabled === 'boolean'
        ? obj.animationsEnabled
        : DEFAULT_RING_SETTINGS.animationsEnabled,
    hotkey:
      typeof obj.hotkey === 'string' && obj.hotkey.trim().length > 0
        ? obj.hotkey.trim()
        : DEFAULT_RING_SETTINGS.hotkey,
    startWithWindows:
      typeof obj.startWithWindows === 'boolean'
        ? obj.startWithWindows
        : DEFAULT_RING_SETTINGS.startWithWindows,
    runInBackground:
      typeof obj.runInBackground === 'boolean'
        ? obj.runInBackground
        : DEFAULT_RING_SETTINGS.runInBackground,
    openFolderAfterDone:
      typeof obj.openFolderAfterDone === 'boolean'
        ? obj.openFolderAfterDone
        : DEFAULT_RING_SETTINGS.openFolderAfterDone,
    outputFolderMode:
      obj.outputFolderMode === 'custom' ? 'custom' : 'next-to-original',
    customOutputFolder:
      typeof obj.customOutputFolder === 'string' ? obj.customOutputFolder : '',
    pausedUntil:
      typeof obj.pausedUntil === 'number' && Number.isFinite(obj.pausedUntil)
        ? obj.pausedUntil
        : null,
    firstRunAutostartPrompted:
      typeof obj.firstRunAutostartPrompted === 'boolean'
        ? obj.firstRunAutostartPrompted
        : DEFAULT_RING_SETTINGS.firstRunAutostartPrompted,
    toolsByGroup: {
      pdf: sanitizeGroupTools('pdf', toolsRaw.pdf),
      image: sanitizeGroupTools('image', toolsRaw.image),
      office: sanitizeGroupTools('office', toolsRaw.office),
    },
  };
}

export interface ToggleRingToolResult {
  tools: RingToolKey[];
  warning: string | null;
}

export function toggleRingToolInGroup(
  group: RingFileGroup,
  current: readonly RingToolKey[],
  toolId: RingToolKey,
  checked: boolean,
): ToggleRingToolResult {
  const eligibleIds = new Set(getEligibleToolsForGroup(group).map((t) => t.id));
  if (!eligibleIds.has(toolId)) {
    return { tools: [...current], warning: 'Tool does not apply to this file type.' };
  }

  const exists = current.includes(toolId);
  if (checked) {
    if (exists) return { tools: [...current], warning: null };
    if (current.length >= RING_MAX_SEGMENTS) {
      return {
        tools: [...current],
        warning: `Maximum ${RING_MAX_SEGMENTS} segments per ring. Uncheck one tool before adding another.`,
      };
    }
    return { tools: [...current, toolId], warning: null };
  }

  if (!exists) return { tools: [...current], warning: null };
  const minReq = getMinSegmentsForGroup(group);
  if (current.length <= minReq) {
    return {
      tools: [...current],
      warning: `At least ${minReq} tool${minReq === 1 ? '' : 's'} must stay enabled for this ring.`,
    };
  }
  return { tools: current.filter((id) => id !== toolId), warning: null };
}

export function reorderRingTools(
  current: readonly RingToolKey[],
  fromIndex: number,
  toIndex: number,
): RingToolKey[] {
  if (
    fromIndex < 0 ||
    fromIndex >= current.length ||
    toIndex < 0 ||
    toIndex >= current.length ||
    fromIndex === toIndex
  ) {
    return [...current];
  }
  const copy = [...current];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function applyRingPreset(
  group: RingFileGroup,
  preset: RingPresetId,
): RingToolKey[] {
  return [...RING_TOOL_PRESETS[group][preset]];
}

export function detectRingFileGroup(
  files: readonly { name: string; mimeType?: string }[],
): RingFileGroup | null {
  if (files.length === 0) return null;
  const counts: Record<RingFileGroup, number> = { pdf: 0, image: 0, office: 0 };
  for (const f of files) {
    const kind = detectFileKind(f.name, f.mimeType || '');
    if (kind === 'pdf') counts.pdf += 1;
    else if (kind === 'image') counts.image += 1;
    else if (kind === 'office') counts.office += 1;
  }
  if (counts.pdf > 0) return 'pdf';
  if (counts.image > 0) return 'image';
  if (counts.office > 0) return 'office';
  return null;
}

export function resolveRingToolsForFiles(
  files: readonly { name: string; mimeType?: string }[],
  settings: RingSettings,
): { group: RingFileGroup; tools: RingToolMeta[] } {
  const group = detectRingFileGroup(files) ?? 'pdf';
  let ids = [...sanitizeGroupTools(group, settings.toolsByGroup[group])];
  const pdfCount = files.filter((file) => detectFileKind(file.name, file.mimeType || '') === 'pdf').length;
  const imageCount = files.filter((file) => detectFileKind(file.name, file.mimeType || '') === 'image').length;

  // Requirement 3: Merge appears for 2+ PDFs, Images to PDF for 2+ images.
  if (group === 'pdf' && pdfCount < 2) {
    ids = ids.filter((id) => id !== 'merge');
  } else if (group === 'pdf' && !ids.includes('merge')) {
    ids = (['merge', ...ids] as RingToolKey[]).slice(0, RING_MAX_SEGMENTS);
  }
  if (group === 'image' && imageCount < 2) {
    ids = ids.filter((id) => id !== 'imagesToPdf');
  } else if (group === 'image' && !ids.includes('imagesToPdf')) {
    ids = (['imagesToPdf', ...ids] as RingToolKey[]).slice(0, RING_MAX_SEGMENTS);
  }

  const tools = ids
    .map((id) => getRingToolMeta(id))
    .filter((m): m is RingToolMeta => Boolean(m));

  return { group, tools };
}

export function isRingCurrentlyActive(settings: RingSettings, nowMs = Date.now()): boolean {
  if (!settings.enabled) return false;
  if (settings.pausedUntil && settings.pausedUntil > nowMs) return false;
  return true;
}

export const RING_SETTINGS_STORAGE_KEY = 'droppdf.ringSettings.v1';

export function readBrowserRingSettings(): RingSettings {
  if (typeof window === 'undefined') return DEFAULT_RING_SETTINGS;
  try {
    const raw = window.localStorage.getItem(RING_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_RING_SETTINGS;
    return normalizeRingSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_RING_SETTINGS;
  }
}

export function writeBrowserRingSettings(settings: RingSettings): RingSettings {
  const normalized = normalizeRingSettings(settings);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RING_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}
