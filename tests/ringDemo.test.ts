import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_RING_DEMO_STATE,
  ringDemoReducer,
} from '../src/components/ringDemoMachine.js';
import {
  clampRingToViewport,
  hitTestRingSegment,
} from '../src/components/ringGeometry.js';
import {
  DEMO_RING_TOOL_IDS,
  getCanonicalRingTools,
  getRingToolsForDroppedFiles,
} from '../src/config/ringTools.js';

test('ringDemo state machine anchors ringCenter on START_DRAG and preserves it until RESET', () => {
  let state = INITIAL_RING_DEMO_STATE;
  assert.equal(state.phase, 'idle');
  assert.equal(state.hasInteracted, false);
  assert.deepEqual(state.ringCenter, { x: 0, y: 0 });

  state = ringDemoReducer(state, { type: 'PICK_UP', x: 180, y: 160 });
  assert.equal(state.phase, 'picked-up');
  assert.equal(state.isDragging, false);
  assert.deepEqual(state.ringCenter, { x: 180, y: 160 });

  // Movement > 6px locks ringCenter at drag-start pointer point
  state = ringDemoReducer(state, {
    type: 'START_DRAG',
    x: 192,
    y: 164,
    ringCenter: { x: 192, y: 164 },
    hoveredToolId: null,
  });
  assert.equal(state.phase, 'ring-open');
  assert.equal(state.isDragging, true);
  assert.equal(state.hasInteracted, true);
  assert.deepEqual(state.ringCenter, { x: 192, y: 164 });

  // Dragging onto a segment updates pointer & hoveredToolId while ringCenter stays anchored
  state = ringDemoReducer(state, {
    type: 'MOVE_POINTER',
    x: 320,
    y: 164,
    hoveredToolId: 'compress',
  });
  assert.equal(state.phase, 'hover-segment');
  assert.equal(state.hoveredToolId, 'compress');
  assert.deepEqual(state.pointer, { x: 320, y: 164 });
  assert.deepEqual(state.ringCenter, { x: 192, y: 164 });

  // Drop keeps ringCenter anchored for the result animation
  state = ringDemoReducer(state, { type: 'DROP_OR_RUN' });
  assert.equal(state.phase, 'result-animating');
  assert.equal(state.isDragging, false);
  assert.equal(state.activeResultToolId, 'compress');
  assert.equal(state.hoveredToolId, null);
  assert.deepEqual(state.ringCenter, { x: 192, y: 164 });

  state = ringDemoReducer(state, { type: 'RESET' });
  assert.equal(state.phase, 'idle');
  assert.equal(state.activeResultToolId, null);
  assert.equal(state.hasInteracted, true);
});

test('dropping outside any tool segment safely returns to idle', () => {
  let state = ringDemoReducer(INITIAL_RING_DEMO_STATE, {
    type: 'PICK_UP',
    x: 200,
    y: 200,
  });
  state = ringDemoReducer(state, {
    type: 'START_DRAG',
    x: 215,
    y: 205,
    ringCenter: { x: 215, y: 205 },
  });
  assert.equal(state.phase, 'ring-open');

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN' });
  assert.equal(state.phase, 'idle');
  assert.equal(state.activeResultToolId, null);
});

test('touch tap fallback opens ring at card ringCenter and selects tapped tool', () => {
  let state = ringDemoReducer(INITIAL_RING_DEMO_STATE, {
    type: 'TAP_OPEN_RING',
    x: 240,
    y: 180,
  });
  assert.equal(state.phase, 'ring-open');
  assert.equal(state.isDragging, false);
  assert.deepEqual(state.ringCenter, { x: 240, y: 180 });

  state = ringDemoReducer(state, { type: 'HOVER_SEGMENT', toolId: 'ocr' });
  assert.equal(state.phase, 'hover-segment');
  assert.equal(state.hoveredToolId, 'ocr');

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN', toolId: 'ocr' });
  assert.equal(state.phase, 'result-animating');
  assert.equal(state.activeResultToolId, 'ocr');
  assert.deepEqual(state.ringCenter, { x: 240, y: 180 });
});

test('keyboard Enter + Arrow navigation anchors ringCenter and wraps across all 8 segments', () => {
  let state = ringDemoReducer(INITIAL_RING_DEMO_STATE, {
    type: 'KEY_OPEN_RING',
    x: 310,
    y: 260,
  });
  assert.equal(state.phase, 'hover-segment');
  assert.deepEqual(state.ringCenter, { x: 310, y: 260 });
  assert.equal(state.focusedIndex, 0);
  assert.equal(state.hoveredToolId, DEMO_RING_TOOL_IDS[0]);

  // Step backward from index 0 wraps to last segment (index 7)
  state = ringDemoReducer(state, {
    type: 'KEY_NAV',
    delta: -1,
    totalSegments: DEMO_RING_TOOL_IDS.length,
  });
  assert.equal(state.focusedIndex, DEMO_RING_TOOL_IDS.length - 1);
  assert.equal(
    state.hoveredToolId,
    DEMO_RING_TOOL_IDS[DEMO_RING_TOOL_IDS.length - 1],
  );

  // Step forward wraps back to index 0
  state = ringDemoReducer(state, {
    type: 'KEY_NAV',
    delta: 1,
    totalSegments: DEMO_RING_TOOL_IDS.length,
  });
  assert.equal(state.focusedIndex, 0);
  assert.equal(state.hoveredToolId, DEMO_RING_TOOL_IDS[0]);

  // Advance twice -> index 2 ('pdfToWord') -> Enter runs tool
  state = ringDemoReducer(state, { type: 'KEY_NAV', delta: 1 });
  state = ringDemoReducer(state, { type: 'KEY_NAV', delta: 1 });
  assert.equal(state.hoveredToolId, DEMO_RING_TOOL_IDS[2]);

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN' });
  assert.equal(state.phase, 'result-animating');
  assert.equal(state.activeResultToolId, DEMO_RING_TOOL_IDS[2]);
  assert.deepEqual(state.ringCenter, { x: 310, y: 260 });
});

test('clampRingToViewport keeps ring and margin inside small mobile and desktop viewports across all corners', () => {
  // Desktop 1280x800: scale should be 1, corners clamped inward by effectiveExtent
  const desktopTopLeft = clampRingToViewport(10, 10, 1280, 800);
  assert.equal(desktopTopLeft.scale, 1);
  assert.equal(desktopTopLeft.x, desktopTopLeft.effectiveExtent);
  assert.equal(desktopTopLeft.y, desktopTopLeft.effectiveExtent);

  const desktopBottomRight = clampRingToViewport(1275, 795, 1280, 800);
  assert.equal(desktopBottomRight.scale, 1);
  assert.equal(desktopBottomRight.x, 1280 - desktopBottomRight.effectiveExtent);
  assert.equal(desktopBottomRight.y, 800 - desktopBottomRight.effectiveExtent);

  // Mobile 375x667: scales down slightly so full ring fits within 375px width + 12px margins
  const mobileCorners = [
    clampRingToViewport(0, 0, 375, 667),
    clampRingToViewport(375, 0, 375, 667),
    clampRingToViewport(0, 667, 375, 667),
    clampRingToViewport(375, 667, 375, 667),
  ];

  for (const b of mobileCorners) {
    assert.ok(b.scale < 1 && b.scale > 0.85, `Expected mobile scale < 1, got ${b.scale}`);
    assert.ok(b.x - b.effectiveExtent >= -0.01);
    assert.ok(b.x + b.effectiveExtent <= 375.01);
    assert.ok(b.y - b.effectiveExtent >= -0.01);
    assert.ok(b.y + b.effectiveExtent <= 667.01);
  }
});

test('hitTestRingSegment selects exact segments by polar angle & distance relative to ringCenter', () => {
  const center = { x: 400, y: 300 };

  // Inside center hub dead-zone -> null
  assert.equal(hitTestRingSegment({ x: 400, y: 300 }, center, DEMO_RING_TOOL_IDS), null);
  // Outside ring -> null
  assert.equal(hitTestRingSegment({ x: 750, y: 300 }, center, DEMO_RING_TOOL_IDS), null);

  // Cardinal directions: Top (0), Right (2), Bottom (4), Left (6)
  assert.equal(hitTestRingSegment({ x: 400, y: 160 }, center, DEMO_RING_TOOL_IDS), DEMO_RING_TOOL_IDS[0]);
  assert.equal(hitTestRingSegment({ x: 540, y: 300 }, center, DEMO_RING_TOOL_IDS), DEMO_RING_TOOL_IDS[2]);
  assert.equal(hitTestRingSegment({ x: 400, y: 440 }, center, DEMO_RING_TOOL_IDS), DEMO_RING_TOOL_IDS[4]);
  assert.equal(hitTestRingSegment({ x: 260, y: 300 }, center, DEMO_RING_TOOL_IDS), DEMO_RING_TOOL_IDS[6]);
});

test('canonical ring config contains the 8 expected demo tools', () => {
  const tools = getCanonicalRingTools();
  assert.equal(tools.length, 8);
  assert.deepEqual(
    tools.map((t) => t.id),
    [...DEMO_RING_TOOL_IDS],
  );
});

test('Merge is only offered when at least two PDFs are selected', () => {
  const singlePdfTools = getRingToolsForDroppedFiles([
    { name: 'one.pdf', mimeType: 'application/pdf' },
  ]);
  assert.equal(singlePdfTools.some((tool) => tool.id === 'merge'), false);

  const twoPdfTools = getRingToolsForDroppedFiles([
    { name: 'one.pdf', mimeType: 'application/pdf' },
    { name: 'two.pdf', mimeType: 'application/pdf' },
  ]);
  assert.equal(twoPdfTools[0].id, 'merge');

  const mixedTools = getRingToolsForDroppedFiles([
    { name: 'one.pdf', mimeType: 'application/pdf' },
    { name: 'photo.png', mimeType: 'image/png' },
  ]);
  assert.equal(mixedTools.some((tool) => tool.id === 'merge'), false);
});
