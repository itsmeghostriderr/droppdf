import { TOOLS_CATALOG, detectFileKind, type ToolDefinition } from '../engine/toolsCatalog';
import type { ToolId } from '../engine/types';
import {
  canRunToolWithDefaults,
  DEFAULT_MULTI_FILE_RULES,
  detectMultiFileRuleKey,
  type MultiFileRuleKey,
  type MultiFileRulesConfig,
  type RingToolInputMode,
} from './ringTools';
import { stripPasswordsFromObject } from '../utils/ringHelpers';

export type RingFileGroup = 'pdf' | 'image' | 'office';
export type RingTriggerMode = 'automatic' | 'alt' | 'ctrl' | 'shift';
export type RingSizePreset = 'small' | 'medium' | 'large';
export type RingPresetId = 'simple' | 'standard' | 'all' | 'default';
export type ImageConvertTargetSetting = 'png' | 'jpg' | 'webp' | 'ask';

/**
 * Tool identifiers usable inside the radial ring.
 * Matches all catalog ToolIds plus direct single-action image ops
 * supported by PdfEngine (imageCompress, imageResize, imageConvert, imageToPng/Jpg/Webp).
 */
export type RingToolKey =
  | ToolId
  | 'imageCompress'
  | 'imageResize'
  | 'imageConvert'
  | 'imageToPng'
  | 'imageToJpg'
  | 'imageToWebp';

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
  // Part 2 settings (stored alongside desktop settings / shared localStorage so settings_store.rs stays untouched)
  imageConvertTarget: ImageConvertTargetSetting;
  imageConvertQuality: number; // 10–100 (default 90)
  imageConvertJpgBg: string; // hex color, default '#FFFFFF'
  rememberLastOptions: boolean; // never saves passwords
  toolInputModes: Partial<Record<RingToolKey, RingToolInputMode>>;
  multiFileRules: MultiFileRulesConfig;
  lastUsedToolOptions: Record<string, Record<string, unknown>>;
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
  dragEnterCount: number;
  dragOverCount: number;
  dragLeaveCount: number;
  dragDropCount: number;
  lastRawPos: [number, number] | null;
  lastConvertedPos: [number, number] | null;
  lastScaleFactor: number | null;
  lastHighlightedSegment: string | null;
  lastDroppedTool: string | null;
  lastDropResult: string | null;
  // Part 2 diagnostics additions (never contain passwords)
  popoverState?: string | null;
  focusResult?: string | null;
  lastToolOptionNames?: string[] | null;
  lastOpenInApp?: string | null;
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
  {
    id: 'imageToPng',
    engineToolId: 'imageUtilities',
    name: 'To PNG',
    shortName: 'To PNG',
    description: 'Convert image directly to lossless PNG format offline.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: false,
  },
  {
    id: 'imageToJpg',
    engineToolId: 'imageUtilities',
    name: 'To JPG',
    shortName: 'To JPG',
    description: 'Convert image directly to JPG using configured quality and background.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: false,
  },
  {
    id: 'imageToWebp',
    engineToolId: 'imageUtilities',
    name: 'To WebP',
    shortName: 'To WebP',
    description: 'Convert image directly to compact WebP format offline.',
    acceptKinds: ['image'],
    needsOptionsInOverlay: false,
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
  'merge',
  'deletePages',
  'reorder',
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
  office: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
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
    all: ['imagesToPdf', 'imageCompress', 'imageResize', 'imageConvert', 'removeBackground', 'imageToJpg', 'imageToWebp', 'ocr'],
    default: [...DEFAULT_RING_TOOLS_BY_GROUP.image],
  },
  office: {
    simple: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
    standard: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
    all: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
    default: [...DEFAULT_RING_TOOLS_BY_GROUP.office],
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
  imageConvertTarget: 'png',
  imageConvertQuality: 90,
  imageConvertJpgBg: '#FFFFFF',
  rememberLastOptions: true,
  toolInputModes: {},
  multiFileRules: {
    pdfs: [...DEFAULT_MULTI_FILE_RULES.pdfs],
    images: [...DEFAULT_MULTI_FILE_RULES.images],
    mixed: [...DEFAULT_MULTI_FILE_RULES.mixed],
    office: [...DEFAULT_MULTI_FILE_RULES.office],
  },
  lastUsedToolOptions: {},
};

export function getEligibleToolsForGroup(group: RingFileGroup): RingToolMeta[] {
  return RING_ELIGIBLE_TOOLS.filter((tool) => tool.acceptKinds.includes(group));
}

export function getMinSegmentsForGroup(group: RingFileGroup): number {
  if (group === 'office') return 1;
  const eligibleCount = getEligibleToolsForGroup(group).length;
  return Math.min(RING_MIN_SEGMENTS, Math.max(1, eligibleCount));
}

export function getRingToolMeta(id: RingToolKey): RingToolMeta | undefined {
  return RING_ELIGIBLE_TOOLS.find((t) => t.id === id);
}

export function getImageConvertTargetLabel(target: ImageConvertTargetSetting): string {
  switch (target) {
    case 'jpg':
      return 'To JPG';
    case 'webp':
      return 'To WebP';
    case 'ask':
      return 'Convert';
    case 'png':
    default:
      return 'To PNG';
  }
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

function sanitizeRuleList(raw: unknown, fallback: RingToolKey[]): RingToolKey[] {
  if (!Array.isArray(raw)) return [...fallback];
  const validIds = new Set(RING_ELIGIBLE_TOOLS.map((t) => t.id));
  const out: RingToolKey[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && validIds.has(item as RingToolKey) && !out.includes(item as RingToolKey)) {
      out.push(item as RingToolKey);
    }
    if (out.length >= RING_MAX_SEGMENTS) break;
  }
  return out.length > 0 ? out : [...fallback];
}

function sanitizeToolInputModes(
  raw: unknown,
): Partial<Record<RingToolKey, RingToolInputMode>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<RingToolKey, RingToolInputMode>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k as RingToolKey;
    if (v === 'quick' || v === 'open-in-app') {
      out[key] = v;
    } else if (v === 'defaults' && canRunToolWithDefaults(key)) {
      out[key] = 'defaults';
    }
  }
  return out;
}

function sanitizeLastUsedOptions(
  raw: unknown,
): Record<string, Record<string, unknown>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [toolId, val] of Object.entries(raw as Record<string, unknown>)) {
    // Passwords are NEVER persisted for protect or unlock (or any key matching /pass|pwd|secret|token/i).
    if (toolId === 'protect' || toolId === 'unlock') continue;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const cleaned = stripPasswordsFromObject(val as Record<string, unknown>);
      if (Object.keys(cleaned).length > 0) {
        out[toolId] = cleaned;
      }
    }
  }
  return out;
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

  const imageConvertTarget: ImageConvertTargetSetting =
    obj.imageConvertTarget === 'png' ||
    obj.imageConvertTarget === 'jpg' ||
    obj.imageConvertTarget === 'webp' ||
    obj.imageConvertTarget === 'ask'
      ? obj.imageConvertTarget
      : DEFAULT_RING_SETTINGS.imageConvertTarget;

  const rawQuality = typeof obj.imageConvertQuality === 'number' ? obj.imageConvertQuality : 90;
  const imageConvertQuality = Math.max(10, Math.min(100, Math.round(rawQuality || 90)));

  const imageConvertJpgBg =
    typeof obj.imageConvertJpgBg === 'string' && /^#[0-9a-fA-F]{3,6}$/.test(obj.imageConvertJpgBg.trim())
      ? obj.imageConvertJpgBg.trim()
      : DEFAULT_RING_SETTINGS.imageConvertJpgBg;

  const rulesRaw =
    obj.multiFileRules && typeof obj.multiFileRules === 'object'
      ? (obj.multiFileRules as Partial<Record<MultiFileRuleKey, unknown>>)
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
      typeof obj.hotkey === 'string' ? obj.hotkey.trim() : DEFAULT_RING_SETTINGS.hotkey,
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
      office: (() => {
        const sanitized = sanitizeGroupTools('office', toolsRaw.office);
        if (sanitized.length === 1 && sanitized[0] === 'officeToPdf') {
          return [...DEFAULT_RING_TOOLS_BY_GROUP.office];
        }
        return sanitized;
      })(),
    },
    imageConvertTarget,
    imageConvertQuality,
    imageConvertJpgBg,
    rememberLastOptions:
      typeof obj.rememberLastOptions === 'boolean'
        ? obj.rememberLastOptions
        : DEFAULT_RING_SETTINGS.rememberLastOptions,
    toolInputModes: sanitizeToolInputModes(obj.toolInputModes),
    multiFileRules: {
      pdfs: sanitizeRuleList(rulesRaw.pdfs, DEFAULT_MULTI_FILE_RULES.pdfs),
      images: sanitizeRuleList(rulesRaw.images, DEFAULT_MULTI_FILE_RULES.images),
      mixed: sanitizeRuleList(rulesRaw.mixed, DEFAULT_MULTI_FILE_RULES.mixed),
      office: (() => {
        const sanitized = sanitizeRuleList(rulesRaw.office, DEFAULT_MULTI_FILE_RULES.office);
        if (sanitized.length === 1 && sanitized[0] === 'officeToPdf') {
          return [...DEFAULT_MULTI_FILE_RULES.office];
        }
        return sanitized;
      })(),
    },
    lastUsedToolOptions: sanitizeLastUsedOptions(obj.lastUsedToolOptions),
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

export function getEffectiveToolInputMode(
  settings: RingSettings,
  toolId: RingToolKey,
): RingToolInputMode {
  const saved = settings.toolInputModes[toolId];
  if (saved === 'open-in-app') return 'open-in-app';
  if (saved === 'defaults' && canRunToolWithDefaults(toolId)) return 'defaults';
  return 'quick';
}

export function resolveRingToolsForFiles(
  files: readonly { name: string; mimeType?: string }[],
  settings: RingSettings,
): { group: RingFileGroup; tools: RingToolMeta[]; multiFileRule: MultiFileRuleKey | null } {
  const group = detectRingFileGroup(files) ?? 'pdf';
  const multiRule = detectMultiFileRuleKey(files);

  const pdfCount = files.reduce(
    (count, f) => count + (detectFileKind(f.name, f.mimeType || '') === 'pdf' ? 1 : 0),
    0,
  );

  let ids: RingToolKey[];
  if (multiRule) {
    const configured = settings.multiFileRules?.[multiRule] ?? DEFAULT_MULTI_FILE_RULES[multiRule];
    ids = [...sanitizeRuleList(configured, DEFAULT_MULTI_FILE_RULES[multiRule])];
  } else {
    ids = sanitizeGroupTools(group, settings.toolsByGroup[group]).filter(
      (id) => !(id === 'merge' && pdfCount < 2),
    );
  }

  const tools = ids
    .map((id) => getRingToolMeta(id))
    .filter((m): m is RingToolMeta => Boolean(m))
    .map((meta) => {
      if (meta.id === 'imageConvert') {
        const label = getImageConvertTargetLabel(settings.imageConvertTarget);
        return {
          ...meta,
          shortName: label,
          name: settings.imageConvertTarget === 'ask' ? 'Convert Image' : `Convert Image (${label})`,
        };
      }
      if (multiRule === 'mixed' && meta.id === 'merge') {
        return {
          ...meta,
          name: 'Merge into one PDF',
          shortName: 'Merge PDF',
        };
      }
      return meta;
    });

  return { group, tools, multiFileRule: multiRule };
}

export function isRingCurrentlyActive(settings: RingSettings, nowMs = Date.now()): boolean {
  if (!settings.enabled) return false;
  if (settings.pausedUntil && settings.pausedUntil > nowMs) return false;
  return true;
}

export const RING_SETTINGS_STORAGE_KEY = 'droppdf.ringSettings.v1';
export const RING_EXTRA_SETTINGS_STORAGE_KEY = 'droppdf.ringSettings.v2.extra';

export interface RingExtraSettings {
  imageConvertTarget: ImageConvertTargetSetting;
  imageConvertQuality: number;
  imageConvertJpgBg: string;
  rememberLastOptions: boolean;
  toolInputModes: Partial<Record<RingToolKey, RingToolInputMode>>;
  multiFileRules: MultiFileRulesConfig;
  lastUsedToolOptions: Record<string, Record<string, unknown>>;
}

export function extractExtraRingSettings(settings: RingSettings): RingExtraSettings {
  return {
    imageConvertTarget: settings.imageConvertTarget,
    imageConvertQuality: settings.imageConvertQuality,
    imageConvertJpgBg: settings.imageConvertJpgBg,
    rememberLastOptions: settings.rememberLastOptions,
    toolInputModes: sanitizeToolInputModes(settings.toolInputModes),
    multiFileRules: settings.multiFileRules,
    lastUsedToolOptions: sanitizeLastUsedOptions(settings.lastUsedToolOptions),
  };
}

export function readExtraRingSettings(): Partial<RingExtraSettings> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(RING_EXTRA_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<RingExtraSettings>) : {};
  } catch {
    return {};
  }
}

export function writeExtraRingSettings(settings: RingSettings): void {
  if (typeof window === 'undefined') return;
  try {
    const payload = extractExtraRingSettings(normalizeRingSettings(settings));
    window.localStorage.setItem(RING_EXTRA_SETTINGS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function readBrowserRingSettings(): RingSettings {
  if (typeof window === 'undefined') return DEFAULT_RING_SETTINGS;
  try {
    const raw = window.localStorage.getItem(RING_SETTINGS_STORAGE_KEY);
    const extra = readExtraRingSettings();
    const base = raw ? JSON.parse(raw) : {};
    return normalizeRingSettings({ ...base, ...extra });
  } catch {
    return DEFAULT_RING_SETTINGS;
  }
}

export function writeBrowserRingSettings(settings: RingSettings): RingSettings {
  const normalized = normalizeRingSettings(settings);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RING_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
      writeExtraRingSettings(normalized);
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}
