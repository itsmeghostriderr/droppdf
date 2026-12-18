import { DEMO_RING_TOOL_IDS } from '../config/ringTools';
import type { ToolId } from '../engine/types';

export type RingDemoPhase =
  | 'idle'
  | 'picked-up'
  | 'ring-open'
  | 'hover-segment'
  | 'result-animating';

export interface RingDemoState {
  phase: RingDemoPhase;
  isDragging: boolean;
  hasInteracted: boolean;
  pointer: { x: number; y: number };
  ringCenter: { x: number; y: number };
  hoveredToolId: ToolId | null;
  focusedIndex: number;
  activeResultToolId: ToolId | null;
}

export type RingDemoAction =
  | { type: 'PICK_UP'; x: number; y: number }
  | {
      type: 'START_DRAG';
      x: number;
      y: number;
      ringCenter: { x: number; y: number };
      hoveredToolId?: ToolId | null;
    }
  | { type: 'MOVE_POINTER'; x: number; y: number; hoveredToolId: ToolId | null }
  | { type: 'TAP_OPEN_RING'; x: number; y: number }
  | { type: 'KEY_OPEN_RING'; x: number; y: number }
  | { type: 'KEY_NAV'; delta: 1 | -1; totalSegments?: number }
  | { type: 'HOVER_SEGMENT'; toolId: ToolId | null }
  | { type: 'DROP_OR_RUN'; toolId?: ToolId | null }
  | { type: 'RESET' };

export const INITIAL_RING_DEMO_STATE: RingDemoState = {
  phase: 'idle',
  isDragging: false,
  hasInteracted: false,
  pointer: { x: 0, y: 0 },
  ringCenter: { x: 0, y: 0 },
  hoveredToolId: null,
  focusedIndex: 0,
  activeResultToolId: null,
};

export function ringDemoReducer(
  state: RingDemoState,
  action: RingDemoAction,
): RingDemoState {
  switch (action.type) {
    case 'PICK_UP':
      return {
        ...state,
        phase: 'picked-up',
        isDragging: false,
        pointer: { x: action.x, y: action.y },
        ringCenter: { x: action.x, y: action.y },
        hoveredToolId: null,
        activeResultToolId: null,
      };

    case 'START_DRAG': {
      const hovered = action.hoveredToolId ?? null;
      return {
        ...state,
        phase: hovered ? 'hover-segment' : 'ring-open',
        isDragging: true,
        hasInteracted: true,
        pointer: { x: action.x, y: action.y },
        ringCenter: { x: action.ringCenter.x, y: action.ringCenter.y },
        hoveredToolId: hovered,
        activeResultToolId: null,
      };
    }

    case 'MOVE_POINTER': {
      if (state.phase !== 'ring-open' && state.phase !== 'hover-segment') {
        return state;
      }
      const nextPhase: RingDemoPhase = action.hoveredToolId
        ? 'hover-segment'
        : 'ring-open';
      return {
        ...state,
        phase: nextPhase,
        pointer: { x: action.x, y: action.y },
        hoveredToolId: action.hoveredToolId,
      };
    }

    case 'TAP_OPEN_RING':
      return {
        ...state,
        phase: 'ring-open',
        isDragging: false,
        hasInteracted: true,
        pointer: { x: action.x, y: action.y },
        ringCenter: { x: action.x, y: action.y },
        hoveredToolId: null,
        activeResultToolId: null,
      };

    case 'KEY_OPEN_RING': {
      const defaultTool = DEMO_RING_TOOL_IDS[0];
      return {
        ...state,
        phase: 'hover-segment',
        isDragging: false,
        hasInteracted: true,
        pointer: { x: action.x, y: action.y },
        ringCenter: { x: action.x, y: action.y },
        focusedIndex: 0,
        hoveredToolId: defaultTool,
        activeResultToolId: null,
      };
    }

    case 'KEY_NAV': {
      if (state.phase !== 'ring-open' && state.phase !== 'hover-segment') {
        return state;
      }
      const count = action.totalSegments || DEMO_RING_TOOL_IDS.length;
      const nextIndex = (state.focusedIndex + action.delta + count) % count;
      return {
        ...state,
        phase: 'hover-segment',
        focusedIndex: nextIndex,
        hoveredToolId: DEMO_RING_TOOL_IDS[nextIndex] || null,
      };
    }

    case 'HOVER_SEGMENT': {
      if (state.phase !== 'ring-open' && state.phase !== 'hover-segment') {
        return state;
      }
      const idx = action.toolId
        ? DEMO_RING_TOOL_IDS.indexOf(action.toolId as (typeof DEMO_RING_TOOL_IDS)[number])
        : -1;
      return {
        ...state,
        phase: action.toolId ? 'hover-segment' : 'ring-open',
        hoveredToolId: action.toolId,
        focusedIndex: idx >= 0 ? idx : state.focusedIndex,
      };
    }

    case 'DROP_OR_RUN': {
      const chosen = action.toolId ?? state.hoveredToolId;
      if (!chosen) {
        return {
          ...state,
          phase: 'idle',
          isDragging: false,
          hoveredToolId: null,
          activeResultToolId: null,
        };
      }
      return {
        ...state,
        phase: 'result-animating',
        isDragging: false,
        hasInteracted: true,
        hoveredToolId: null,
        activeResultToolId: chosen,
      };
    }

    case 'RESET':
      return {
        ...INITIAL_RING_DEMO_STATE,
        hasInteracted: state.hasInteracted,
      };

    default:
      return state;
  }
}
