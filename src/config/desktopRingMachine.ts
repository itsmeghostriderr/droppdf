import type { RingFileGroup, RingToolKey } from '../config/ringSettings';

export type DesktopRingPhase = 'idle' | 'dragging' | 'ring-visible' | 'dropping' | 'hidden';

export interface DesktopRingMachineState {
  phase: DesktopRingPhase;
  cursor: { x: number; y: number };
  ringCenter: { x: number; y: number };
  paths: string[];
  fileGroup: RingFileGroup | null;
  hoveredToolId: RingToolKey | null;
  centerHovered: boolean;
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
  | {
      type: 'POINTER_OVER';
      x: number;
      y: number;
      hoveredToolId: RingToolKey | null;
      centerHovered?: boolean;
    }
  | { type: 'POINTER_LEAVE' }
  | { type: 'DROP_START'; paths?: string[] }
  | { type: 'DROP_ON_SEGMENT'; toolId: RingToolKey }
  | { type: 'DROP_ON_CENTER' }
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
  centerHovered: false,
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
        centerHovered: false,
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
          centerHovered: false,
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
        centerHovered: false,
        lastOutcome: null,
      };

    case 'POINTER_OVER':
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        cursor: { x: action.x, y: action.y },
        hoveredToolId: action.hoveredToolId,
        centerHovered: Boolean(action.centerHovered) && !action.hoveredToolId,
      };

    case 'POINTER_LEAVE':
      // A leave event right before/after drop must NEVER cancel a drop in progress.
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        hoveredToolId: null,
        centerHovered: false,
      };

    case 'DROP_START':
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        phase: 'dropping',
        paths: action.paths && action.paths.length > 0 ? [...action.paths] : state.paths,
      };

    case 'DROP_ON_SEGMENT':
      if (state.phase !== 'ring-visible' && state.phase !== 'dropping') return state;
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: action.toolId,
        centerHovered: false,
        lastOutcome: 'dropped',
      };

    case 'DROP_ON_CENTER':
      if (state.phase !== 'ring-visible' && state.phase !== 'dropping') return state;
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
        centerHovered: true,
        lastOutcome: 'dropped',
      };

    case 'DROP_OUTSIDE_OR_CANCEL':
      return {
        ...state,
        phase: 'hidden',
        paths: [],
        fileGroup: null,
        hoveredToolId: null,
        centerHovered: false,
        lastOutcome: 'cancelled',
      };

    case 'HIDE':
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
        centerHovered: false,
      };

    case 'RESET':
      return INITIAL_DESKTOP_RING_MACHINE_STATE;

    default:
      return state;
  }
}
