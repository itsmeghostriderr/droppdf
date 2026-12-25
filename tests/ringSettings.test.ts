import assert from 'node:assert/strict';
import test from 'node:test';
import {
  convertPhysicalToCssPoint,
  hitTestRingSegment,
  isPointInRingCenterHub,
  RING_BASE_RADIUS,
} from '../src/components/ringGeometry.js';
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
import { captureHotkey, isValidHotkey, matchesHotkey } from '../src/config/hotkeys.js';

test('desktopRingReducer handles drag -> over -> center -> leave -> over -> drop and drop outside', () => {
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

  // Over segment i highlights it while ringCenter stays fixed
  state = desktopRingReducer(state, {
    type: 'POINTER_OVER',
    x: 240,
    y: 180,
    hoveredToolId: 'compress',
  });
  assert.equal(state.hoveredToolId, 'compress');
  assert.equal(state.centerHovered, false);
  assert.deepEqual(state.ringCenter, { x: 240, y: 320 });

  // Over another segment switches highlight
  state = desktopRingReducer(state, {
    type: 'POINTER_OVER',
    x: 340,
    y: 320,
    hoveredToolId: 'merge',
  });
  assert.equal(state.hoveredToolId, 'merge');
  assert.equal(state.centerHovered, false);

  // Over center clears segment highlight and sets centerHovered
  state = desktopRingReducer(state, {
    type: 'POINTER_OVER',
    x: 240,
    y: 320,
    hoveredToolId: null,
    centerHovered: true,
  });
  assert.equal(state.hoveredToolId, null);
  assert.equal(state.centerHovered, true);

  // Leave clears highlights but keeps ring visible
  state = desktopRingReducer(state, { type: 'POINTER_LEAVE' });
  assert.equal(state.phase, 'ring-visible');
  assert.equal(state.hoveredToolId, null);
  assert.equal(state.centerHovered, false);

  // Over again re-highlights segment cleanly
  state = desktopRingReducer(state, {
    type: 'POINTER_OVER',
    x: 240,
    y: 180,
    hoveredToolId: 'compress',
  });
  assert.equal(state.hoveredToolId, 'compress');

  // DROP_START enters dropping; a subsequent POINTER_LEAVE must NOT cancel it
  state = desktopRingReducer(state, {
    type: 'DROP_START',
    paths: ['C:\\Docs\\invoice.pdf'],
  });
  assert.equal(state.phase, 'dropping');
  state = desktopRingReducer(state, { type: 'POINTER_LEAVE' });
  assert.equal(state.phase, 'dropping');
  assert.equal(state.hoveredToolId, 'compress');

  // Dropping on a segment marks dropped and hides
  const dropped = desktopRingReducer(state, { type: 'DROP_ON_SEGMENT', toolId: 'compress' });
  assert.equal(dropped.phase, 'hidden');
  assert.equal(dropped.lastOutcome, 'dropped');
  assert.equal(dropped.hoveredToolId, 'compress');

  // Dropping on center from ring-visible marks dropped and hides
  const centerDropped = desktopRingReducer(
    desktopRingReducer(state, { type: 'RESET' }),
    {
      type: 'DRAG_START',
      x: 230,
      y: 230,
      paths: ['C:\\Docs\\invoice.pdf'],
      fileGroup: 'pdf',
    },
  );
  const afterCenter = desktopRingReducer(centerDropped, { type: 'DROP_ON_CENTER' });
  assert.equal(afterCenter.phase, 'hidden');
  assert.equal(afterCenter.lastOutcome, 'dropped');
  assert.equal(afterCenter.centerHovered, true);

  // While in dropping, DROP_OUTSIDE_OR_CANCEL must NOT cancel the active drop
  const ignoredCancel = desktopRingReducer(state, { type: 'DROP_OUTSIDE_OR_CANCEL' });
  assert.equal(ignoredCancel.phase, 'dropping');

  // Cancelling / dropping outside from ring-visible clears paths and records cancelled
  const cancelled = desktopRingReducer(centerDropped, { type: 'DROP_OUTSIDE_OR_CANCEL' });
  assert.equal(cancelled.phase, 'hidden');
  assert.equal(cancelled.lastOutcome, 'cancelled');
  assert.equal(cancelled.paths.length, 0);
});

test('convertPhysicalToCssPoint and hitTestRingSegment stay exact at scale factors 1.0, 1.25, 1.5, 2.0', () => {
  const center = { x: 230, y: 230 };
  const tools = applyRingPreset('pdf', 'all'); // 8 segments
  const scales = [1.0, 1.25, 1.5, 2.0];

  for (const scaleFactor of scales) {
    // Center hub hit-test
    const rawCenter = { x: center.x * scaleFactor, y: center.y * scaleFactor };
    const cssCenter = convertPhysicalToCssPoint(rawCenter, scaleFactor);
    assert.ok(Math.abs(cssCenter.x - center.x) < 1e-6);
    assert.ok(Math.abs(cssCenter.y - center.y) < 1e-6);
    assert.equal(isPointInRingCenterHub(cssCenter, center), true);
    assert.equal(hitTestRingSegment(cssCenter, center, tools, { baseRadius: RING_BASE_RADIUS }), null);

    // Every single segment hits accurately after physical -> CSS conversion
    for (let i = 0; i < tools.length; i += 1) {
      const angle = (i / tools.length) * Math.PI * 2 - Math.PI / 2;
      const cssPt = {
        x: center.x + Math.cos(angle) * RING_BASE_RADIUS,
        y: center.y + Math.sin(angle) * RING_BASE_RADIUS,
      };
      const rawPt = { x: cssPt.x * scaleFactor, y: cssPt.y * scaleFactor };
      const converted = convertPhysicalToCssPoint(rawPt, scaleFactor);
      const hit = hitTestRingSegment(converted, center, tools, { baseRadius: RING_BASE_RADIUS });
      assert.equal(hit, tools[i], `scale ${scaleFactor} segment ${i} (${tools[i]})`);
    }

    // Dead zone outside outer radius returns null
    const rawOutside = {
      x: (center.x + RING_BASE_RADIUS + 120) * scaleFactor,
      y: center.y * scaleFactor,
    };
    const cssOutside = convertPhysicalToCssPoint(rawOutside, scaleFactor);
    assert.equal(
      hitTestRingSegment(cssOutside, center, tools, { baseRadius: RING_BASE_RADIUS }),
      null,
    );
    assert.equal(isPointInRingCenterHub(cssOutside, center), false);
  }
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
  assert.deepEqual(DEFAULT_RING_TOOLS_BY_GROUP.office, [
    'powerpointToPdf',
    'excelToPdf',
    'officeToPdf',
  ]);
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
  assert.equal(multiPdf.multiFileRule, 'pdfs');
  assert.equal(multiPdf.tools[0].id, 'merge');
  assert.equal(multiPdf.tools.length, 1);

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
  assert.equal(mixedSinglePdf.tools.some((tool) => tool.id === 'merge'), true);

  const multiImg = resolveRingToolsForFiles(
    [
      { name: 'one.png', mimeType: 'image/png' },
      { name: 'two.jpg', mimeType: 'image/jpeg' },
    ],
    customNoMerge,
  );
  assert.equal(multiImg.group, 'image');
  assert.equal(multiImg.multiFileRule, 'images');
  assert.equal(multiImg.tools[0].id, 'imagesToPdf');
  assert.equal(multiImg.tools.length, 1);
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

test('global hotkey can be disabled and custom shortcuts are captured and matched', () => {
  const disabled = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    hotkey: '',
  });
  assert.equal(disabled.hotkey, '');

  const captured = captureHotkey({
    code: 'KeyQ',
    ctrlKey: true,
    altKey: false,
    shiftKey: true,
    metaKey: false,
  } as KeyboardEvent);
  assert.equal(captured, 'Ctrl+Shift+Q');
  assert.equal(isValidHotkey(captured || ''), true);

  const matching = {
    code: 'KeyQ',
    ctrlKey: true,
    altKey: false,
    shiftKey: true,
    metaKey: false,
    repeat: false,
  } as KeyboardEvent;
  assert.equal(matchesHotkey(matching, 'Ctrl+Shift+Q'), true);
  assert.equal(matchesHotkey(matching, ''), false);
  assert.equal(matchesHotkey({ ...matching, altKey: true }, 'Ctrl+Shift+Q'), false);
  assert.equal(isValidHotkey('Shift+Q'), true);
  assert.equal(isValidHotkey('Ctrl+Ctrl+Q'), false);
});
