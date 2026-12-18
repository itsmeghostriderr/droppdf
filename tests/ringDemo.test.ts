import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_RING_DEMO_STATE,
  ringDemoReducer,
} from '../src/components/ringDemoMachine.js';
import {
  DEMO_RING_TOOL_IDS,
  getCanonicalRingTools,
} from '../src/config/ringTools.js';

test('ringDemo state machine completes full drag -> hover -> drop -> reset cycle', () => {
  let state = INITIAL_RING_DEMO_STATE;
  assert.equal(state.phase, 'idle');
  assert.equal(state.hasInteracted, false);

  state = ringDemoReducer(state, { type: 'PICK_UP', x: 180, y: 160 });
  assert.equal(state.phase, 'picked-up');
  assert.equal(state.hasInteracted, true);
  assert.deepEqual(state.ringCenter, { x: 180, y: 160 });

  state = ringDemoReducer(state, {
    type: 'MOVE_POINTER',
    x: 205,
    y: 155,
    hoveredToolId: null,
  });
  assert.equal(state.phase, 'ring-open');
  assert.equal(state.hoveredToolId, null);

  state = ringDemoReducer(state, {
    type: 'MOVE_POINTER',
    x: 280,
    y: 160,
    hoveredToolId: 'compress',
  });
  assert.equal(state.phase, 'hover-segment');
  assert.equal(state.hoveredToolId, 'compress');

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN' });
  assert.equal(state.phase, 'result-animating');
  assert.equal(state.activeResultToolId, 'compress');
  assert.equal(state.hoveredToolId, null);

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
    type: 'MOVE_POINTER',
    x: 220,
    y: 220,
    hoveredToolId: null,
  });
  assert.equal(state.phase, 'ring-open');

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN' });
  assert.equal(state.phase, 'idle');
  assert.equal(state.activeResultToolId, null);
});

test('touch tap fallback opens ring and selects tapped tool', () => {
  let state = ringDemoReducer(INITIAL_RING_DEMO_STATE, {
    type: 'TAP_OPEN_RING',
    x: 240,
    y: 180,
  });
  assert.equal(state.phase, 'ring-open');

  state = ringDemoReducer(state, { type: 'HOVER_SEGMENT', toolId: 'ocr' });
  assert.equal(state.phase, 'hover-segment');
  assert.equal(state.hoveredToolId, 'ocr');

  state = ringDemoReducer(state, { type: 'DROP_OR_RUN', toolId: 'ocr' });
  assert.equal(state.phase, 'result-animating');
  assert.equal(state.activeResultToolId, 'ocr');
});

test('keyboard Enter + Arrow navigation wraps cleanly across all 8 segments', () => {
  let state = ringDemoReducer(INITIAL_RING_DEMO_STATE, {
    type: 'KEY_OPEN_RING',
    x: 240,
    y: 180,
  });
  assert.equal(state.phase, 'hover-segment');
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
});

test('canonical ring config contains the 8 expected demo tools', () => {
  const tools = getCanonicalRingTools();
  assert.equal(tools.length, 8);
  assert.deepEqual(
    tools.map((t) => t.id),
    [...DEMO_RING_TOOL_IDS],
  );
});
