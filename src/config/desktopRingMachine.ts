import type { RingFileGroup, RingToolKey } from '../config/ringSettings';

export type DesktopRingPhase = 'idle' | 'dragging' | 'ring-visible' | 'hidden';

export interface DesktopRingMachineState {
  phase: DesktopRingPhase;
  cursor: { x: number; y: number };
  ringCenter: { x: number; y: number };
  paths: string[];
  fileGroup: RingFileGroup | null;
  hoveredToolId: RingToolKey | null;
  lastOutcome: 'dropped' | 'cancelled' | null;
}

export type DesktopRingMachineAction =
  | { type: 'POINTER_DOWN_IN_EXPLORER'; x: number; y: number }
  | {
      type: 'DRAG_START';
      x: number;
      y: number;
      paths: string[];
      fileGroup: RingFileGroup | null;
    }
  | { type: 'POINTER_OVER'; x: number; y: number; hoveredToolId: RingToolKey | null }
  | { type: 'DROP_ON_SEGMENT'; toolId: RingToolKey }
  | { type: 'DROP_OUTSIDE_OR_CANCEL' }
  | { type: 'HIDE' }
  | { type: 'RESET' };

export const INITIAL_DESKTOP_RING_MACHINE_STATE: DesktopRingMachineState = {
  phase: 'idle',
  cursor: { x: 0, y: 0 },
  ringCenter: { x: 0, y: 0 },
  paths: [],
  fileGroup: null,
  hoveredToolId: null,
  lastOutcome: null,
};

export function desktopRingReducer(
  state: DesktopRingMachineState,
  action: DesktopRingMachineAction,
): DesktopRingMachineState {
  switch (action.type) {
    case 'POINTER_DOWN_IN_EXPLORER':
      return {
        ...state,
        phase: 'dragging',
        cursor: { x: action.x, y: action.y },
        hoveredToolId: null,
        lastOutcome: null,
      };

    case 'DRAG_START':
      if (!action.fileGroup || action.paths.length === 0) {
        return {
          ...state,
          phase: 'hidden',
          paths: [],
          fileGroup: null,
          hoveredToolId: null,
          lastOutcome: 'cancelled',
        };
      }
      return {
        ...state,
        phase: 'ring-visible',
        cursor: { x: action.x, y: action.y },
        ringCenter: { x: action.x, y: action.y },
        paths: [...action.paths],
        fileGroup: action.fileGroup,
        hoveredToolId: null,
        lastOutcome: null,
      };

    case 'POINTER_OVER':
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        cursor: { x: action.x, y: action.y },
        hoveredToolId: action.hoveredToolId,
      };

    case 'DROP_ON_SEGMENT':
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: action.toolId,
        lastOutcome: 'dropped',
      };

    case 'DROP_OUTSIDE_OR_CANCEL':
      return {
        ...state,
        phase: 'hidden',
        paths: [],
        fileGroup: null,
        hoveredToolId: null,
        lastOutcome: 'cancelled',
      };

    case 'HIDE':
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
      };

    case 'RESET':
      return INITIAL_DESKTOP_RING_MACHINE_STATE;

    default:
      return state;
  }
}
