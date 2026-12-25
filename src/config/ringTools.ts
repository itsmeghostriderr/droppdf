import { TOOLS_CATALOG, detectFileKind, type ToolDefinition } from '../engine/toolsCatalog';
import type { RingToolKey } from './ringSettings';

/**
 * Canonical 8-slot Radial Ring routing table shared across:
 * - Interactive product demo (RingDemo)
 * - Browser drop ring (RadialDropRing)
 * - Desktop Tauri ring overlay
 */
export const DEMO_RING_TOOL_IDS = [
  'merge',
  'compress',
  'pdfToWord',
  'ocr',
  'removeBackground',
  'protect',
  'split',
  'imagesToPdf',
] as const;

export type DemoRingToolId = (typeof DEMO_RING_TOOL_IDS)[number];

export type RingToolInputMode = 'quick' | 'open-in-app' | 'defaults';

export interface RingPopoverSchema {
  toolId: RingToolKey;
  title: string;
  needsPopover: boolean;
  /** True only for tools where "Run with defaults" makes sense (never Resize, Split, Delete, Protect, Unlock). */
  allowRunWithDefaults: boolean;
  defaultInputMode: RingToolInputMode;
  fields: Array<
    | 'password-protect'
    | 'password-unlock'
    | 'page-ranges'
    | 'split-mode'
    | 'rotate-angle'
    | 'compress-level'
    | 'watermark'
    | 'image-convert-format'
    | 'image-resize'
    | 'image-compress-quality'
    | 'ocr-lang'
    | 'merge-list'
  >;
}

export const RING_POPOVER_SCHEMAS: Partial<Record<RingToolKey, RingPopoverSchema>> = {
  protect: {
    toolId: 'protect',
    title: 'Protect PDF',
    needsPopover: true,
    allowRunWithDefaults: false,
    defaultInputMode: 'quick',
    fields: ['password-protect'],
  },
  unlock: {
    toolId: 'unlock',
    title: 'Remove Password',
    needsPopover: true,
    allowRunWithDefaults: false,
    defaultInputMode: 'quick',
    fields: ['password-unlock'],
  },
  split: {
    toolId: 'split',
    title: 'Split PDF',
    needsPopover: true,
    allowRunWithDefaults: false,
    defaultInputMode: 'quick',
    fields: ['page-ranges', 'split-mode'],
  },
  deletePages: {
    toolId: 'deletePages',
    title: 'Delete Pages',
    needsPopover: true,
    allowRunWithDefaults: false,
    defaultInputMode: 'quick',
    fields: ['page-ranges'],
  },
  rotate: {
    toolId: 'rotate',
    title: 'Rotate PDF',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['rotate-angle', 'page-ranges'],
  },
  compress: {
    toolId: 'compress',
    title: 'Compress PDF',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['compress-level'],
  },
  watermark: {
    toolId: 'watermark',
    title: 'Watermark PDF',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['watermark'],
  },
  ocr: {
    toolId: 'ocr',
    title: 'OCR Searchable PDF',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['ocr-lang'],
  },
  merge: {
    toolId: 'merge',
    title: 'Merge PDFs',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['merge-list'],
  },
  imageConvert: {
    toolId: 'imageConvert',
    title: 'Convert Image',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['image-convert-format'],
  },
  imageResize: {
    toolId: 'imageResize',
    title: 'Resize Image',
    needsPopover: true,
    allowRunWithDefaults: false,
    defaultInputMode: 'quick',
    fields: ['image-resize'],
  },
  imageCompress: {
    toolId: 'imageCompress',
    title: 'Compress Image',
    needsPopover: true,
    allowRunWithDefaults: true,
    defaultInputMode: 'quick',
    fields: ['image-compress-quality'],
  },
};

export const DISALLOW_RUN_WITH_DEFAULTS = new Set<RingToolKey>([
  'imageResize',
  'split',
  'deletePages',
  'protect',
  'unlock',
]);

export function getRingPopoverSchema(toolId: RingToolKey): RingPopoverSchema | null {
  return RING_POPOVER_SCHEMAS[toolId] ?? null;
}

export function canRunToolWithDefaults(toolId: RingToolKey): boolean {
  if (DISALLOW_RUN_WITH_DEFAULTS.has(toolId)) return false;
  const schema = RING_POPOVER_SCHEMAS[toolId];
  return schema ? schema.allowRunWithDefaults : true;
}

export type MultiFileRuleKey = 'pdfs' | 'images' | 'mixed' | 'office';

export interface MultiFileRulesConfig {
  pdfs: RingToolKey[];
  images: RingToolKey[];
  mixed: RingToolKey[];
  office: RingToolKey[];
}

export const DEFAULT_MULTI_FILE_RULES: MultiFileRulesConfig = {
  pdfs: ['merge'],
  images: ['imagesToPdf'],
  mixed: ['merge'],
  office: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
};

export const MULTI_FILE_EXTRA_OPTIONS: Record<MultiFileRuleKey, RingToolKey[]> = {
  pdfs: ['merge', 'compress', 'protect', 'pdfToWord', 'ocr', 'rotate'],
  images: ['imagesToPdf', 'imageResize', 'imageConvert', 'imageCompress', 'imageToPng', 'imageToJpg', 'imageToWebp', 'removeBackground'],
  mixed: ['merge', 'imagesToPdf'],
  office: ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
};

/**
 * Classifies a multi-file selection into one of the four rule buckets (or null for 0–1 files).
 */
export function detectMultiFileRuleKey(
  files: readonly { name: string; mimeType?: string }[],
): MultiFileRuleKey | null {
  if (files.length < 2) return null;
  let pdfCount = 0;
  let imgCount = 0;
  let officeCount = 0;
  for (const f of files) {
    const kind = detectFileKind(f.name, f.mimeType || '');
    if (kind === 'pdf') pdfCount += 1;
    else if (kind === 'image') imgCount += 1;
    else if (kind === 'office') officeCount += 1;
  }
  if (pdfCount > 0 && imgCount > 0) return 'mixed';
  if (pdfCount >= 2) return 'pdfs';
  if (imgCount >= 2) return 'images';
  if (officeCount >= 2) return 'office';
  return null;
}

export function getCanonicalRingTools(): ToolDefinition[] {
  return DEMO_RING_TOOL_IDS.map((id) => {
    const found = TOOLS_CATALOG.find((t) => t.id === id);
    if (!found) throw new Error(`Missing canonical ring tool: ${id}`);
    return found;
  });
}

export function getRingToolsForDroppedFiles(
  files: { name: string; mimeType: string }[],
): ToolDefinition[] {
  if (files.length === 0) {
    return getCanonicalRingTools();
  }
  const kinds = new Set(files.map((f) => detectFileKind(f.name, f.mimeType)));
  const pdfCount = files.filter((f) => detectFileKind(f.name, f.mimeType) === 'pdf').length;
  const matches = TOOLS_CATALOG.filter((tool) => {
    if (tool.id === 'merge' && pdfCount < 2) return false;
    if (kinds.has('pdf') && tool.acceptKinds.includes('pdf')) return true;
    if (kinds.has('image') && tool.acceptKinds.includes('image')) return true;
    if (kinds.has('office') && tool.acceptKinds.includes('office')) return true;
    return false;
  });

  const sorted = (matches.length > 0 ? matches : TOOLS_CATALOG)
    .slice()
    .sort((a, b) => a.ringOrder - b.ringOrder);

  if (pdfCount > 1) {
    return sorted
      .sort((a, b) =>
        a.id === 'merge' ? -1 : b.id === 'merge' ? 1 : a.ringOrder - b.ringOrder,
      )
      .slice(0, 8);
  }
  return sorted.slice(0, 8);
}
