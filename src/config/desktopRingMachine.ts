import type { RingFileGroup, RingToolKey } from '../config/ringSettings';

export type DesktopRingPhase =
  | 'idle'
  | 'dragging'
  | 'ring-visible'
  | 'dropping'
  | 'popover-open'
  | 'running'
  | 'result'
  | 'hidden';

export const POPOVER_INACTIVITY_TIMEOUT_MS = 60_000;
export const RESULT_AUTO_HIDE_MS = 4_000;

export interface DesktopRingMachineState {
  phase: DesktopRingPhase;
  cursor: { x: number; y: number };
  ringCenter: { x: number; y: number };
  paths: string[];
  fileGroup: RingFileGroup | null;
  hoveredToolId: RingToolKey | null;
  centerHovered: boolean;
  activeToolId: RingToolKey | null;
  popoverOpenedAtMs: number | null;
  lastPopoverActivityMs: number | null;
  resultShownAtMs: number | null;
  resultHovered: boolean;
  focusResult: string | null;
  pendingOpenInApp: {
    toolId: RingToolKey;
    paths: string[];
    options?: Record<string, unknown>;
  } | null;
  lastHideReason: string | null;
  lastOutcome: 'dropped' | 'cancelled' | 'completed' | 'open-in-app' | null;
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
  | { type: 'BUTTON_UP' }
  | { type: 'NO_ACTIVITY_HIDE' }
  | { type: 'DROP_START'; paths?: string[] }
  | { type: 'DROP_ON_SEGMENT'; toolId: RingToolKey }
  | { type: 'OPEN_POPOVER'; toolId: RingToolKey; nowMs: number }
  | { type: 'POPOVER_ACTIVITY'; nowMs: number }
  | { type: 'FOCUS_SUCCEEDED'; detail?: string }
  | {
      type: 'FOCUS_FAILED';
      reason: string;
      toolId: RingToolKey;
      paths?: string[];
      options?: Record<string, unknown>;
    }
  | { type: 'RUN_START'; toolId: RingToolKey }
  | { type: 'RUN_SUCCEEDED'; nowMs: number }
  | { type: 'RUN_FAILED' }
  | { type: 'RESULT_HOVER'; hovered: boolean }
  | { type: 'TICK'; nowMs: number }
  | { type: 'ESCAPE' }
  | { type: 'OUTSIDE_CLICK' }
  | { type: 'CANCEL' }
  | { type: 'DROP_ON_CENTER' }
  | { type: 'DROP_OUTSIDE_OR_CANCEL' }
  | { type: 'HIDE'; reason?: string }
  | { type: 'RESET' };

export const INITIAL_DESKTOP_RING_MACHINE_STATE: DesktopRingMachineState = {
  phase: 'idle',
  cursor: { x: 0, y: 0 },
  ringCenter: { x: 0, y: 0 },
  paths: [],
  fileGroup: null,
  hoveredToolId: null,
  centerHovered: false,
  activeToolId: null,
  popoverOpenedAtMs: null,
  lastPopoverActivityMs: null,
  resultShownAtMs: null,
  resultHovered: false,
  focusResult: null,
  pendingOpenInApp: null,
  lastHideReason: null,
  lastOutcome: null,
};

export function isPostDropInteractivePhase(phase: DesktopRingPhase): boolean {
  return phase === 'popover-open' || phase === 'running' || phase === 'result';
}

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
        pendingOpenInApp: null,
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
          lastHideReason: 'no-supported-files',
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
        activeToolId: null,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        focusResult: null,
        pendingOpenInApp: null,
        lastHideReason: null,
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
      // A leave event right before/after drop or while popover/running/result is open must NEVER cancel.
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        hoveredToolId: null,
        centerHovered: false,
      };

    case 'BUTTON_UP':
    case 'NO_ACTIVITY_HIDE':
      // Suppress button-up and no-activity hides during drop, popover-open, running, or result.
      if (state.phase !== 'ring-visible') return state;
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
        centerHovered: false,
        lastHideReason: action.type === 'BUTTON_UP' ? 'primary-button-up' : 'no-activity',
        lastOutcome: 'cancelled',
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
        activeToolId: action.toolId,
        centerHovered: false,
        lastHideReason: 'drop-on-segment',
        lastOutcome: 'dropped',
      };

    case 'OPEN_POPOVER':
      if (
        state.phase !== 'ring-visible' &&
        state.phase !== 'dropping' &&
        state.phase !== 'popover-open'
      ) {
        return state;
      }
      return {
        ...state,
        phase: 'popover-open',
        activeToolId: action.toolId,
        hoveredToolId: action.toolId,
        centerHovered: false,
        popoverOpenedAtMs: action.nowMs,
        lastPopoverActivityMs: action.nowMs,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: null,
        lastOutcome: 'dropped',
      };

    case 'POPOVER_ACTIVITY':
      if (state.phase !== 'popover-open') return state;
      return {
        ...state,
        lastPopoverActivityMs: action.nowMs,
      };

    case 'FOCUS_SUCCEEDED':
      return {
        ...state,
        focusResult: action.detail || 'focused',
      };

    case 'FOCUS_FAILED':
      return {
        ...state,
        phase: 'hidden',
        activeToolId: action.toolId,
        focusResult: `failed: ${action.reason}`,
        pendingOpenInApp: {
          toolId: action.toolId,
          paths: action.paths ? [...action.paths] : [...state.paths],
          options: action.options,
        },
        lastHideReason: 'focus-failed-fallback',
        lastOutcome: 'open-in-app',
      };

    case 'RUN_START':
      return {
        ...state,
        phase: 'running',
        activeToolId: action.toolId,
        hoveredToolId: action.toolId,
        resultShownAtMs: null,
      };

    case 'RUN_SUCCEEDED':
      return {
        ...state,
        phase: 'result',
        resultShownAtMs: action.nowMs,
        resultHovered: false,
        lastOutcome: 'completed',
      };

    case 'RUN_FAILED':
      return {
        ...state,
        phase: 'popover-open',
        resultShownAtMs: null,
        resultHovered: false,
      };

    case 'RESULT_HOVER':
      if (state.phase !== 'result') return state;
      return {
        ...state,
        resultHovered: action.hovered,
      };

    case 'TICK': {
      if (state.phase === 'popover-open' && state.lastPopoverActivityMs !== null) {
        if (action.nowMs - state.lastPopoverActivityMs >= POPOVER_INACTIVITY_TIMEOUT_MS) {
          return {
            ...state,
            phase: 'hidden',
            activeToolId: null,
            hoveredToolId: null,
            popoverOpenedAtMs: null,
            lastPopoverActivityMs: null,
            lastHideReason: 'popover-inactivity-timeout',
            lastOutcome: 'cancelled',
          };
        }
      }
      if (state.phase === 'result' && state.resultShownAtMs !== null && !state.resultHovered) {
        if (action.nowMs - state.resultShownAtMs >= RESULT_AUTO_HIDE_MS) {
          return {
            ...state,
            phase: 'hidden',
            activeToolId: null,
            hoveredToolId: null,
            resultShownAtMs: null,
            resultHovered: false,
            lastHideReason: 'result-timeout',
            lastOutcome: 'completed',
          };
        }
      }
      return state;
    }

    case 'ESCAPE':
      return {
        ...state,
        phase: 'hidden',
        activeToolId: null,
        hoveredToolId: null,
        centerHovered: false,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: 'escape',
        lastOutcome: 'cancelled',
      };

    case 'OUTSIDE_CLICK':
      if (!isPostDropInteractivePhase(state.phase) && state.phase !== 'ring-visible') {
        return state;
      }
      if (state.phase === 'running') return state;
      return {
        ...state,
        phase: 'hidden',
        activeToolId: null,
        hoveredToolId: null,
        centerHovered: false,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: 'outside-click',
        lastOutcome: 'cancelled',
      };

    case 'CANCEL':
      return {
        ...state,
        phase: 'hidden',
        activeToolId: null,
        hoveredToolId: null,
        centerHovered: false,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: 'cancel',
        lastOutcome: 'cancelled',
      };

    case 'DROP_ON_CENTER':
      if (state.phase !== 'ring-visible' && state.phase !== 'dropping') return state;
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
        centerHovered: true,
        lastHideReason: 'drop-on-center',
        lastOutcome: 'dropped',
      };

    case 'DROP_OUTSIDE_OR_CANCEL':
      if (state.phase === 'dropping') return state;
      return {
        ...state,
        phase: 'hidden',
        paths: [],
        fileGroup: null,
        activeToolId: null,
        hoveredToolId: null,
        centerHovered: false,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: 'drop-outside',
        lastOutcome: 'cancelled',
      };

    case 'HIDE':
      return {
        ...state,
        phase: 'hidden',
        hoveredToolId: null,
        centerHovered: false,
        activeToolId: null,
        popoverOpenedAtMs: null,
        lastPopoverActivityMs: null,
        resultShownAtMs: null,
        resultHovered: false,
        lastHideReason: action.reason || 'frontend-close',
      };

    case 'RESET':
      return INITIAL_DESKTOP_RING_MACHINE_STATE;

    default:
      return state;
  }
}
