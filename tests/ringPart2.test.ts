import assert from 'node:assert/strict';
import test from 'node:test';
import {
  desktopRingReducer,
  INITIAL_DESKTOP_RING_MACHINE_STATE,
  POPOVER_INACTIVITY_TIMEOUT_MS,
  RESULT_AUTO_HIDE_MS,
} from '../src/config/desktopRingMachine.js';
import {
  DEFAULT_RING_SETTINGS,
  getEffectiveToolInputMode,
  getImageConvertTargetLabel,
  normalizeRingSettings,
  resolveRingToolsForFiles,
  RING_ELIGIBLE_TOOLS,
} from '../src/config/ringSettings.js';
import {
  canRunToolWithDefaults,
  detectMultiFileRuleKey,
  getRingPopoverSchema,
} from '../src/config/ringTools.js';
import {
  computeBatchResizeResults,
  computeResizeDimensions,
  parsePageRangeSpec,
  partitionMergePaths,
  resolveRingPopupLayoutMetrics,
  resolveUniqueFileName,
  sanitizeOptionNamesForDiagnostics,
  stripPasswordsFromObject,
  validateProtectPasswords,
  validateUnlockPassword,
} from '../src/utils/ringHelpers.js';
import { UI_TEXT_EXTRAS } from '../src/i18n/uiTextExtras.js';

test('desktopRingReducer handles popover-open -> running -> result -> auto-hide and suppresses drag hides', () => {
  let state = desktopRingReducer(INITIAL_DESKTOP_RING_MACHINE_STATE, {
    type: 'DRAG_START',
    x: 200,
    y: 200,
    paths: ['C:\\Docs\\report.pdf'],
    fileGroup: 'pdf',
  });
  assert.equal(state.phase, 'ring-visible');

  // Drop starts & opens popover
  state = desktopRingReducer(state, { type: 'DROP_START', paths: ['C:\\Docs\\report.pdf'] });
  assert.equal(state.phase, 'dropping');

  state = desktopRingReducer(state, {
    type: 'OPEN_POPOVER',
    toolId: 'split',
    nowMs: 1_000,
  });
  assert.equal(state.phase, 'popover-open');
  assert.equal(state.activeToolId, 'split');
  assert.equal(state.lastPopoverActivityMs, 1_000);

  // BUTTON_UP, NO_ACTIVITY_HIDE, POINTER_LEAVE are all suppressed while popover is open
  state = desktopRingReducer(state, { type: 'BUTTON_UP' });
  state = desktopRingReducer(state, { type: 'NO_ACTIVITY_HIDE' });
  state = desktopRingReducer(state, { type: 'POINTER_LEAVE' });
  assert.equal(state.phase, 'popover-open');

  // Activity resets the 60s inactivity timer
  state = desktopRingReducer(state, { type: 'POPOVER_ACTIVITY', nowMs: 40_000 });
  state = desktopRingReducer(state, { type: 'TICK', nowMs: 90_000 });
  assert.equal(state.phase, 'popover-open');

  // After 60s of inactivity, popover closes cleanly
  const timedOut = desktopRingReducer(state, {
    type: 'TICK',
    nowMs: 40_000 + POPOVER_INACTIVITY_TIMEOUT_MS,
  });
  assert.equal(timedOut.phase, 'hidden');
  assert.equal(timedOut.lastHideReason, 'popover-inactivity-timeout');

  // ESCAPE and OUTSIDE_CLICK close popover-open
  const escaped = desktopRingReducer(state, { type: 'ESCAPE' });
  assert.equal(escaped.phase, 'hidden');
  assert.equal(escaped.lastHideReason, 'escape');

  const outsidePopover = desktopRingReducer(state, { type: 'OUTSIDE_CLICK' });
  assert.equal(outsidePopover.phase, 'hidden');
  assert.equal(outsidePopover.lastHideReason, 'outside-click');

  // Running ignores BUTTON_UP, NO_ACTIVITY_HIDE, POINTER_LEAVE, and OUTSIDE_CLICK
  state = desktopRingReducer(state, { type: 'RUN_START', toolId: 'split' });
  assert.equal(state.phase, 'running');
  state = desktopRingReducer(state, { type: 'BUTTON_UP' });
  state = desktopRingReducer(state, { type: 'NO_ACTIVITY_HIDE' });
  state = desktopRingReducer(state, { type: 'POINTER_LEAVE' });
  state = desktopRingReducer(state, { type: 'OUTSIDE_CLICK' });
  assert.equal(state.phase, 'running');

  // Run failure returns to popover-open so user can fix input
  const failedBack = desktopRingReducer(state, { type: 'RUN_FAILED' });
  assert.equal(failedBack.phase, 'popover-open');

  // Run success enters result and auto-hides after 4s unless hovered
  state = desktopRingReducer(state, { type: 'RUN_SUCCEEDED', nowMs: 100_000 });
  assert.equal(state.phase, 'result');
  state = desktopRingReducer(state, { type: 'RESULT_HOVER', hovered: true });
  state = desktopRingReducer(state, {
    type: 'TICK',
    nowMs: 100_000 + RESULT_AUTO_HIDE_MS + 5_000,
  });
  assert.equal(state.phase, 'result');

  // Leaving hover resumes auto-hide
  state = desktopRingReducer(state, { type: 'RESULT_HOVER', hovered: false });
  state = desktopRingReducer(state, {
    type: 'TICK',
    nowMs: 100_000 + RESULT_AUTO_HIDE_MS,
  });
  assert.equal(state.phase, 'hidden');
  assert.equal(state.lastHideReason, 'result-timeout');
  assert.equal(state.lastOutcome, 'completed');
});

test('desktopRingReducer FOCUS_FAILED sets pendingOpenInApp fallback payload', () => {
  const started = desktopRingReducer(INITIAL_DESKTOP_RING_MACHINE_STATE, {
    type: 'DRAG_START',
    x: 100,
    y: 100,
    paths: ['C:\\Docs\\secret.pdf'],
    fileGroup: 'pdf',
  });
  const fallback = desktopRingReducer(started, {
    type: 'FOCUS_FAILED',
    reason: 'SetForegroundWindow returned false',
    toolId: 'protect',
    options: { pageCount: 3 },
  });
  assert.equal(fallback.phase, 'hidden');
  assert.equal(fallback.lastOutcome, 'open-in-app');
  assert.equal(fallback.lastHideReason, 'focus-failed-fallback');
  assert.deepEqual(fallback.pendingOpenInApp, {
    toolId: 'protect',
    paths: ['C:\\Docs\\secret.pdf'],
    options: { pageCount: 3 },
  });
});

test('parsePageRangeSpec parses valid ranges, deduplicates, and rejects bad inputs', () => {
  const simple = parsePageRangeSpec('1-2', 10);
  assert.equal(simple.valid, true);
  assert.deepEqual(simple.pages, [1, 2]);
  assert.equal(simple.duplicateCount, 0);
  assert.equal(simple.normalized, '1-2');

  const complex = parsePageRangeSpec(' 1, 3 , 5-7 ', 10);
  assert.equal(complex.valid, true);
  assert.deepEqual(complex.pages, [1, 3, 5, 6, 7]);
  assert.deepEqual(complex.ranges, [
    [1, 1],
    [3, 3],
    [5, 7],
  ]);

  const dedup = parsePageRangeSpec('1-3, 2, 3-4', 10);
  assert.equal(dedup.valid, true);
  assert.deepEqual(dedup.pages, [1, 2, 3, 4]);
  assert.equal(dedup.duplicateCount, 2);
  assert.equal(dedup.normalized, '1-4');

  assert.equal(parsePageRangeSpec('', 10).valid, false);
  assert.equal(parsePageRangeSpec('   ', 10).valid, false);
  assert.equal(parsePageRangeSpec('abc', 10).valid, false);
  assert.equal(parsePageRangeSpec('1, , 3', 10).valid, false);
  assert.equal(parsePageRangeSpec('5-2', 10).valid, false);
  assert.match(parsePageRangeSpec('5-2', 10).error || '', /reversed/i);
  assert.equal(parsePageRangeSpec('0-2', 10).valid, false);
  assert.equal(parsePageRangeSpec('1-12', 10).valid, false);
  assert.match(parsePageRangeSpec('1-12', 10).error || '', /out of range/i);
  assert.equal(parsePageRangeSpec('11', 10).valid, false);
});

test('validateProtectPasswords and validateUnlockPassword enforce required confirmation and match', () => {
  assert.equal(validateProtectPasswords('', '').valid, false);
  assert.equal(validateProtectPasswords('   ', '   ').valid, false);
  assert.equal(validateProtectPasswords('abc123', '').valid, false);
  assert.equal(validateProtectPasswords('abc123', 'abc124').valid, false);
  assert.match(validateProtectPasswords('abc123', 'abc124').error || '', /match/i);
  assert.equal(validateProtectPasswords('abc123', 'abc123').valid, true);

  assert.equal(validateUnlockPassword('').valid, false);
  assert.equal(validateUnlockPassword('secret').valid, true);
});

test('computeResizeDimensions and computeBatchResizeResults handle modes, aspect lock, no-upscale, and limits', () => {
  // Percent 50%
  const half = computeResizeDimensions({
    origWidth: 2001,
    origHeight: 1001,
    mode: 'percent',
    valueRaw: '50',
    keepAspectRatio: true,
    allowEnlarge: false,
    origBytes: 1_000_000,
    fileName: 'photo.jpg',
  });
  assert.equal(half.valid, true);
  assert.equal(half.width, 1001);
  assert.equal(half.height, 501);
  assert.equal(half.isSameSize, false);
  assert.equal(half.upscaleBlocked, false);
  assert.ok(half.estimatedBytes && half.estimatedBytes < 1_000_000);

  // Width with aspect lock ON
  const byWidth = computeResizeDimensions({
    origWidth: 4000,
    origHeight: 2000,
    mode: 'width',
    valueRaw: '1920',
    keepAspectRatio: true,
    allowEnlarge: false,
  });
  assert.equal(byWidth.valid, true);
  assert.equal(byWidth.width, 1920);
  assert.equal(byWidth.height, 960);

  // Width with aspect lock OFF and explicit secondary height
  const stretched = computeResizeDimensions({
    origWidth: 4000,
    origHeight: 2000,
    mode: 'width',
    valueRaw: '1000',
    secondaryValueRaw: '800',
    keepAspectRatio: false,
    allowEnlarge: false,
  });
  assert.equal(stretched.valid, true);
  assert.equal(stretched.width, 1000);
  assert.equal(stretched.height, 800);

  // Height with aspect lock ON
  const byHeight = computeResizeDimensions({
    origWidth: 1600,
    origHeight: 1200,
    mode: 'height',
    valueRaw: '600',
    keepAspectRatio: true,
    allowEnlarge: false,
  });
  assert.equal(byHeight.width, 800);
  assert.equal(byHeight.height, 600);

  // Longest side (portrait image)
  const longest = computeResizeDimensions({
    origWidth: 1500,
    origHeight: 3000,
    mode: 'longest',
    valueRaw: '1000',
    keepAspectRatio: true,
    allowEnlarge: false,
  });
  assert.equal(longest.width, 500);
  assert.equal(longest.height, 1000);

  // No-upscale default blocks enlargement and reports same size
  const noUpscale = computeResizeDimensions({
    origWidth: 800,
    origHeight: 600,
    mode: 'width',
    valueRaw: '2000',
    keepAspectRatio: true,
    allowEnlarge: false,
  });
  assert.equal(noUpscale.valid, true);
  assert.equal(noUpscale.width, 800);
  assert.equal(noUpscale.height, 600);
  assert.equal(noUpscale.upscaleBlocked, true);
  assert.equal(noUpscale.isSameSize, true);

  // allowEnlarge lets it grow and triggers fileLimits warning for huge dimensions
  const enlarged = computeResizeDimensions({
    origWidth: 800,
    origHeight: 600,
    mode: 'width',
    valueRaw: '12000',
    keepAspectRatio: true,
    allowEnlarge: true,
  });
  assert.equal(enlarged.valid, true);
  assert.equal(enlarged.width, 12000);
  assert.equal(enlarged.height, 9000);
  assert.equal(enlarged.upscaleBlocked, false);
  assert.ok(enlarged.memoryWarning !== null);

  // Invalid inputs
  assert.equal(
    computeResizeDimensions({
      origWidth: 800,
      origHeight: 600,
      mode: 'width',
      valueRaw: '',
      keepAspectRatio: true,
      allowEnlarge: false,
    }).valid,
    false,
  );
  assert.equal(
    computeResizeDimensions({
      origWidth: 800,
      origHeight: 600,
      mode: 'width',
      valueRaw: '0',
      keepAspectRatio: true,
      allowEnlarge: false,
    }).valid,
    false,
  );
  assert.equal(
    computeResizeDimensions({
      origWidth: 800,
      origHeight: 600,
      mode: 'width',
      valueRaw: '-200',
      keepAspectRatio: true,
      allowEnlarge: false,
    }).valid,
    false,
  );
  assert.equal(
    computeResizeDimensions({
      origWidth: 800,
      origHeight: 600,
      mode: 'width',
      valueRaw: 'wide',
      keepAspectRatio: true,
      allowEnlarge: false,
    }).valid,
    false,
  );

  // Batch resize
  const batch = computeBatchResizeResults(
    [
      { origWidth: 2000, origHeight: 1000, fileName: 'a.jpg' },
      { origWidth: 600, origHeight: 400, fileName: 'b.jpg' },
    ],
    {
      mode: 'width',
      valueRaw: '1000',
      keepAspectRatio: true,
      allowEnlarge: false,
    },
  );
  assert.equal(batch[0].width, 1000);
  assert.equal(batch[0].height, 500);
  assert.equal(batch[0].isSameSize, false);
  assert.equal(batch[1].width, 600);
  assert.equal(batch[1].upscaleBlocked, true);
  assert.equal(batch[1].isSameSize, true);
});

test('multi-file rules engine classifies pdfs, images, mixed, office, and preserves single-file ring', () => {
  assert.equal(detectMultiFileRuleKey([{ name: 'a.pdf' }]), null);
  assert.equal(detectMultiFileRuleKey([{ name: 'a.pdf' }, { name: 'b.pdf' }]), 'pdfs');
  assert.equal(detectMultiFileRuleKey([{ name: 'a.png' }, { name: 'b.jpg' }]), 'images');
  assert.equal(detectMultiFileRuleKey([{ name: 'a.pdf' }, { name: 'b.png' }]), 'mixed');
  assert.equal(detectMultiFileRuleKey([{ name: 'a.docx' }, { name: 'b.xlsx' }]), 'office');

  const pdfsRes = resolveRingToolsForFiles(
    [{ name: 'a.pdf' }, { name: 'b.pdf' }],
    DEFAULT_RING_SETTINGS,
  );
  assert.equal(pdfsRes.multiFileRule, 'pdfs');
  assert.deepEqual(
    pdfsRes.tools.map((t) => t.id),
    ['merge'],
  );

  const imgsRes = resolveRingToolsForFiles(
    [{ name: 'a.png' }, { name: 'b.webp' }],
    DEFAULT_RING_SETTINGS,
  );
  assert.equal(imgsRes.multiFileRule, 'images');
  assert.deepEqual(
    imgsRes.tools.map((t) => t.id),
    ['imagesToPdf'],
  );

  const mixedRes = resolveRingToolsForFiles(
    [{ name: 'doc.pdf' }, { name: 'scan.png' }],
    DEFAULT_RING_SETTINGS,
  );
  assert.equal(mixedRes.multiFileRule, 'mixed');
  assert.equal(mixedRes.tools[0].id, 'merge');
  assert.equal(mixedRes.tools[0].name, 'Merge into one PDF');

  const officeRes = resolveRingToolsForFiles(
    [{ name: 'one.docx' }, { name: 'two.xlsx' }],
    DEFAULT_RING_SETTINGS,
  );
  assert.equal(officeRes.multiFileRule, 'office');
  assert.deepEqual(
    officeRes.tools.map((t) => t.id),
    ['powerpointToPdf', 'excelToPdf', 'officeToPdf'],
  );

  // Single PDF hides Merge (needs 2+ PDFs) while keeping all other configured PDF tools
  const singlePdf = resolveRingToolsForFiles([{ name: 'one.pdf' }], DEFAULT_RING_SETTINGS);
  assert.equal(singlePdf.multiFileRule, null);
  assert.equal(singlePdf.tools.some((t) => t.id === 'merge'), false);
  assert.deepEqual(
    singlePdf.tools.map((t) => t.id),
    DEFAULT_RING_SETTINGS.toolsByGroup.pdf.filter((id) => id !== 'merge'),
  );

  // Custom extra tools added to multi-file rule are respected
  const customSettings = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    multiFileRules: {
      ...DEFAULT_RING_SETTINGS.multiFileRules,
      images: ['imagesToPdf', 'imageResize', 'imageToWebp'],
    },
  });
  const customImgs = resolveRingToolsForFiles(
    [{ name: '1.png' }, { name: '2.png' }],
    customSettings,
  );
  assert.deepEqual(
    customImgs.tools.map((t) => t.id),
    ['imagesToPdf', 'imageResize', 'imageToWebp'],
  );
});

test('image convert target settings, direct To PNG/JPG/WebP tools, and unique output naming', () => {
  assert.equal(getImageConvertTargetLabel('png'), 'To PNG');
  assert.equal(getImageConvertTargetLabel('jpg'), 'To JPG');
  assert.equal(getImageConvertTargetLabel('webp'), 'To WebP');
  assert.equal(getImageConvertTargetLabel('ask'), 'Convert');

  const eligibleIds = new Set(RING_ELIGIBLE_TOOLS.map((t) => t.id));
  assert.ok(eligibleIds.has('imageToPng'));
  assert.ok(eligibleIds.has('imageToJpg'));
  assert.ok(eligibleIds.has('imageToWebp'));

  const askSettings = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    imageConvertTarget: 'ask',
  });
  const resolvedAsk = resolveRingToolsForFiles([{ name: 'pic.png' }], askSettings);
  const convertMeta = resolvedAsk.tools.find((t) => t.id === 'imageConvert');
  assert.equal(convertMeta?.shortName, 'Convert');

  const jpgSettings = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    imageConvertTarget: 'jpg',
  });
  const resolvedJpg = resolveRingToolsForFiles([{ name: 'pic.png' }], jpgSettings);
  assert.equal(resolvedJpg.tools.find((t) => t.id === 'imageConvert')?.shortName, 'To JPG');

  assert.equal(resolveUniqueFileName('photo.jpg', []), 'photo.jpg');
  assert.equal(resolveUniqueFileName('photo.jpg', ['photo.jpg']), 'photo (1).jpg');
  assert.equal(
    resolveUniqueFileName('photo.jpg', ['photo.jpg', 'photo (1).jpg', 'PHOTO (2).jpg']),
    'photo (3).jpg',
  );
});

test('canRunToolWithDefaults and password stripping protect security invariants', () => {
  // Disallowed defaults
  for (const id of ['imageResize', 'split', 'deletePages', 'protect', 'unlock'] as const) {
    assert.equal(canRunToolWithDefaults(id), false, `${id} must not allow run with defaults`);
    const coerced = normalizeRingSettings({
      ...DEFAULT_RING_SETTINGS,
      toolInputModes: { [id]: 'defaults' },
    });
    assert.equal(getEffectiveToolInputMode(coerced, id), 'quick');
  }

  // Allowed defaults
  assert.equal(canRunToolWithDefaults('compress'), true);
  assert.equal(canRunToolWithDefaults('rotate'), true);
  assert.ok(getRingPopoverSchema('protect')?.needsPopover);

  // Strip passwords from objects & diagnostics names
  const stripped = stripPasswordsFromObject({
    quality: 85,
    password: 'super-secret-value',
    confirmPwd: 'super-secret-value',
    nested: { apiToken: 'xyz', mode: 'width', userPassword: 'abc' },
  });
  assert.deepEqual(stripped, { quality: 85, nested: { mode: 'width' } });

  const diagNames = sanitizeOptionNamesForDiagnostics({
    angle: 90,
    password: 'nope',
    ownerPassword: 'nope',
    secretKey: 'nope',
    pages: '1-3',
  });
  assert.deepEqual(diagNames, ['angle', 'pages']);

  // normalizeRingSettings drops protect/unlock entries and any sensitive keys in lastUsedToolOptions
  const normalized = normalizeRingSettings({
    ...DEFAULT_RING_SETTINGS,
    lastUsedToolOptions: {
      protect: { password: 'leaked', allowPrint: true },
      unlock: { password: 'leaked' },
      watermark: { text: 'DRAFT', secretToken: 'drop-me', opacity: 0.3 },
    },
  });
  assert.equal(normalized.lastUsedToolOptions.protect, undefined);
  assert.equal(normalized.lastUsedToolOptions.unlock, undefined);
  assert.deepEqual(normalized.lastUsedToolOptions.watermark, { text: 'DRAFT', opacity: 0.3 });
});

test('ring popup layout metrics adapt across 100%, 125%, 150% DPI and 1366x768, and merge shortens long lists with +N more', () => {
  // 1920x1080 @ 100%
  const desktop = resolveRingPopupLayoutMetrics('protect', 1920, 1032);
  assert.equal(desktop.compact, false);
  assert.equal(desktop.ultraCompact, false);
  assert.equal(desktop.width, 420);
  assert.equal(desktop.maxMergeRows, 5);

  const desktopNarrowTool = resolveRingPopupLayoutMetrics('unlock', 1920, 1032);
  assert.equal(desktopNarrowTool.width, 380);

  // 1366x768 @ 100% (taskbar leaves ~728px) -> compact activates cleanly
  const laptop100 = resolveRingPopupLayoutMetrics('protect', 1366, 728);
  assert.equal(laptop100.compact, true);
  assert.equal(laptop100.ultraCompact, false);
  assert.equal(laptop100.width, 440);
  assert.equal(laptop100.maxMergeRows, 4);

  // 1366x768 @ 125% (~1092x576 logical) -> compact mode
  const laptop125 = resolveRingPopupLayoutMetrics('imageResize', 1092, 576);
  assert.equal(laptop125.compact, true);
  assert.equal(laptop125.ultraCompact, false);
  assert.equal(laptop125.width, 440);
  assert.equal(laptop125.maxMergeRows, 4);

  // 1366x768 @ 150% (~910x480 logical) -> ultraCompact mode
  const laptop150 = resolveRingPopupLayoutMetrics('merge', 910, 480);
  assert.equal(laptop150.compact, true);
  assert.equal(laptop150.ultraCompact, true);
  assert.equal(laptop150.width, 440);
  assert.equal(laptop150.maxMergeRows, 3);

  // 1920x1080 @ 150% (~1280x688 logical) -> compact mode
  const fhd150 = resolveRingPopupLayoutMetrics('split', 1280, 688);
  assert.equal(fhd150.compact, true);
  assert.equal(fhd150.width, 440);

  // Merge long file list partitioning
  const nineFiles = Array.from({ length: 9 }, (_, i) => `C:\\Docs\\part-${i + 1}.pdf`);
  const partitioned = partitionMergePaths(nineFiles, laptop150.maxMergeRows);
  assert.equal(partitioned.visible.length, 3);
  assert.equal(partitioned.hiddenCount, 6);

  const twoFiles = partitionMergePaths(['a.pdf', 'b.pdf'], desktop.maxMergeRows);
  assert.equal(twoFiles.visible.length, 2);
  assert.equal(twoFiles.hiddenCount, 0);

  // '+{count} more' is translated in all 5 non-English languages
  const moreEntry = UI_TEXT_EXTRAS['+{count} more'];
  assert.ok(moreEntry);
  for (const lang of ['hi', 'zh', 'es', 'fr', 'ar'] as const) {
    assert.ok(moreEntry[lang]?.includes('{count}'), `missing {count} in ${lang}`);
  }
});
