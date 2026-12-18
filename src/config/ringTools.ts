import { TOOLS_CATALOG, detectFileKind, type ToolDefinition } from '../engine/toolsCatalog';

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
  const matches = TOOLS_CATALOG.filter((tool) => {
    if (kinds.has('pdf') && tool.acceptKinds.includes('pdf')) return true;
    if (kinds.has('image') && tool.acceptKinds.includes('image')) return true;
    if (kinds.has('office') && tool.acceptKinds.includes('office')) return true;
    return false;
  });

  const sorted = (matches.length > 0 ? matches : TOOLS_CATALOG)
    .slice()
    .sort((a, b) => a.ringOrder - b.ringOrder);

  if (files.length > 1 && kinds.has('pdf')) {
    return sorted
      .sort((a, b) =>
        a.id === 'merge' ? -1 : b.id === 'merge' ? 1 : a.ringOrder - b.ringOrder,
      )
      .slice(0, 8);
  }
  return sorted.slice(0, 8);
}
