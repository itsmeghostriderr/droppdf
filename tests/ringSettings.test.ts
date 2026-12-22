import assert from 'node:assert/strict';
import test from 'node:test';
import {
  desktopRingReducer,
  INITIAL_DESKTOP_RING_MACHINE_STATE,
} from '../src/config/desktopRingMachine.js';
import {
  applyRingPreset,
  DEFAULT_RING_SETTINGS,
  DEFAULT_RING_TOOLS_BY_GROUP,
  normalizeRingSettings,
  readBrowserRingSettings,
  reorderRingTools,
  resolveRingToolsForFiles,
  RING_MAX_SEGMENTS,
  RING_MIN_SEGMENTS,
  toggleRingToolInGroup,
  writeBrowserRingSettings,
} from '../src/config/ringSettings.js';

test('desktopRingReducer handles drag -> ring-visible -> drop / cancel transitions', () => {
  let state = INITIAL_DESKTOP_RING_MACHINE_STATE;
  assert.equal(state.phase, 'idle');

  state = desktopRingReducer(state, { type: 'POINTER_DOWN_IN_EXPLORER', x: 100, y: 120 });
  assert.equal(state.phase, 'dragging');

  // Unsupported/empty selection stays hidden
  const emptyDrag = desktopRingReducer(state, {
    type: 'DRAG_START',
    x: 112,
    y: 126,
    paths: [],
    fileGroup: null,
  });
  assert.equal(emptyDrag.phase, 'hidden');
  assert.equal(emptyDrag.lastOutcome, 'cancelled');

  // Valid PDF drag opens ring anchored at cursor
  state = desktopRingReducer(state, {
    type: 'DRAG_START',
    x: 240,
    y: 320,
    paths: ['C:\\Docs\\invoice.pdf'],
    fileGroup: 'pdf',
  });
  assert.equal(state.phase, 'ring-visible');
  assert.deepEqual(state.ringCenter, { x: 240, y: 320 });
  assert.equal(state.fileGroup, 'pdf');

  // Hovering updates hoveredToolId while ringCenter stays fixed
  state = desktopRingReducer(state, {
    type: 'POINTER_OVER',
    x: 240,
    y: 180,
    hoveredToolId: 'compress',
  });
  assert.equal(state.hoveredToolId, 'compress');
  assert.deepEqual(state.ringCenter, { x: 240, y: 320 });

  // Dropping on a segment marks dropped and hides
  const dropped = desktopRingReducer(state, { type: 'DROP_ON_SEGMENT', toolId: 'compress' });
  assert.equal(dropped.phase, 'hidden');
  assert.equal(dropped.lastOutcome, 'dropped');
  assert.equal(dropped.hoveredToolId, 'compress');

  // Cancelling clears paths and records cancelled
  const cancelled = desktopRingReducer(state, { type: 'DROP_OUTSIDE_OR_CANCEL' });
  assert.equal(cancelled.phase, 'hidden');
  assert.equal(cancelled.lastOutcome, 'cancelled');
  assert.equal(cancelled.paths.length, 0);
});

test('per-type defaults match desktop specification', () => {
  assert.deepEqual(DEFAULT_RING_TOOLS_BY_GROUP.pdf, [
    'merge',
    'split',
    'compress',
    'pdfToWord',
    'ocr',
    'protect',
    'rotate',
  ]);
  assert.deepEqual(DEFAULT_RING_TOOLS_BY_GROUP.image, [
    'imagesToPdf',
    'imageCompress',
    'imageResize',
    'imageConvert',
    'removeBackground',
  ]);
  assert.deepEqual(DEFAULT_RING_TOOLS_BY_GROUP.office, ['officeToPdf']);
});

test('toggleRingToolInGroup enforces max 8 segments and min 3 segments (min 1 for Office)', () => {
  // Start with 7 PDF tools, add an 8th -> succeeds
  const addEighth = toggleRingToolInGroup(
    'pdf',
    DEFAULT_RING_TOOLS_BY_GROUP.pdf,
    'pdfToImages',
    true,
  );
  assert.equal(addEighth.warning, null);
  assert.equal(addEighth.tools.length, RING_MAX_SEGMENTS);

  // Try adding a 9th -> blocked with warning
  const addNinth = toggleRingToolInGroup('pdf', addEighth.tools, 'watermark', true);
  assert.ok(addNinth.warning && addNinth.warning.includes('Maximum 8'));
  assert.equal(addNinth.tools.length, RING_MAX_SEGMENTS);

  // Removing down to min 3 succeeds, trying to remove below 3 blocks with warning
  const threeTools = DEFAULT_RING_TOOLS_BY_GROUP.pdf.slice(0, RING_MIN_SEGMENTS);
  const removeBelowMin = toggleRingToolInGroup('pdf', threeTools, threeTools[0], false);
  assert.ok(removeBelowMin.warning && removeBelowMin.warning.includes('At least 3'));
  assert.equal(removeBelowMin.tools.length, RING_MIN_SEGMENTS);

  // Office has only 1 eligible tool -> min 1 enforced cleanly
  const removeOffice = toggleRingToolInGroup('office', ['officeToPdf'], 'officeToPdf', false);
  assert.ok(removeOffice.warning && removeOffice.warning.includes('At least 1'));
  assert.deepEqual(removeOffice.tools, ['officeToPdf']);
});

test('reorderRingTools and applyRingPreset update segment order cleanly', () => {
  const start = ['merge', 'split', 'compress', 'ocr'] as const;
  const moved = reorderRingTools(start, 0, 2);
  assert.deepEqual(moved, ['split', 'compress', 'merge', 'ocr']);

  const simplePdf = applyRingPreset('pdf', 'simple');
  assert.equal(simplePdf.length, 5);
  const stdPdf = applyRingPreset('pdf', 'standard');
  assert.equal(stdPdf.length, 7);
  const allPdf = applyRingPreset('pdf', 'all');
  assert.equal(allPdf.length, 8);
});

test('resolveRingToolsForFiles ensures Merge for 2+ PDFs and Images to PDF for 2+ images', () => {
  const customNoMerge = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    toolsByGroup: {
      ...DEFAULT_RING_SETTINGS.toolsByGroup,
      pdf: ['split', 'compress', 'pdfToWord', 'ocr', 'protect', 'rotate', 'watermark', 'flatten'],
      image: ['imageCompress', 'imageResize', 'imageConvert', 'removeBackground'],
    },
  });

  const multiPdf = resolveRingToolsForFiles(
    [
      { name: 'a.pdf', mimeType: 'application/pdf' },
      { name: 'b.pdf', mimeType: 'application/pdf' },
    ],
    customNoMerge,
  );
  assert.equal(multiPdf.group, 'pdf');
  assert.equal(multiPdf.tools[0].id, 'merge');
  assert.equal(multiPdf.tools.length, RING_MAX_SEGMENTS);

  const singlePdf = resolveRingToolsForFiles(
    [{ name: 'one.pdf', mimeType: 'application/pdf' }],
    customNoMerge,
  );
  assert.equal(singlePdf.tools.some((tool) => tool.id === 'merge'), false);

  const mixedSinglePdf = resolveRingToolsForFiles(
    [
      { name: 'one.pdf', mimeType: 'application/pdf' },
      { name: 'photo.png', mimeType: 'image/png' },
    ],
    customNoMerge,
  );
  assert.equal(mixedSinglePdf.tools.some((tool) => tool.id === 'merge'), false);

  const multiImg = resolveRingToolsForFiles(
    [
      { name: 'one.png', mimeType: 'image/png' },
      { name: 'two.jpg', mimeType: 'image/jpeg' },
    ],
    customNoMerge,
  );
  assert.equal(multiImg.group, 'image');
  assert.equal(multiImg.tools[0].id, 'imagesToPdf');
});

test('ring settings persist cleanly to storage and survive reload', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };

  try {
    const custom = {
      ...DEFAULT_RING_SETTINGS,
      triggerMode: 'alt' as const,
      ringSize: 'large' as const,
      animationsEnabled: false,
      openFolderAfterDone: true,
    };
    writeBrowserRingSettings(custom);
    const reloaded = readBrowserRingSettings();
    assert.equal(reloaded.triggerMode, 'alt');
    assert.equal(reloaded.ringSize, 'large');
    assert.equal(reloaded.animationsEnabled, false);
    assert.equal(reloaded.openFolderAfterDone, true);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
