import type { ToolId } from '../engine/types';

export const RING_BASE_RADIUS = 142;
export const RING_SEGMENT_HALF = 44; // 80px segment * 1.1 highlight scale / 2
export const RING_VIEWPORT_MARGIN = 12;
export const RING_CENTER_HUB_RADIUS = 56;

export interface RingLayoutBounds {
  x: number;
  y: number;
  scale: number;
  baseRadius: number;
  margin: number;
  effectiveExtent: number;
}

/**
 * Clamps ringCenter to the visible viewport and scales down smoothly
 * when the viewport is narrower/shorter than the full ring diameter.
 */
export function clampRingToViewport(
  rawX: number,
  rawY: number,
  viewportWidth: number,
  viewportHeight: number,
  options?: {
    baseRadius?: number;
    segmentHalf?: number;
    margin?: number;
  },
): RingLayoutBounds {
  const baseRadius = options?.baseRadius ?? RING_BASE_RADIUS;
  const segmentHalf = options?.segmentHalf ?? RING_SEGMENT_HALF;
  const margin = options?.margin ?? RING_VIEWPORT_MARGIN;

  const vw = Math.max(120, viewportWidth);
  const vh = Math.max(120, viewportHeight);
  const fullDiameter = (baseRadius + segmentHalf) * 2;
  const availableMin = Math.max(80, Math.min(vw, vh) - margin * 2);
  const scale = Math.min(1, availableMin / fullDiameter);

  const effectiveExtent = (baseRadius + segmentHalf) * scale + margin;
  const minX = effectiveExtent;
  const maxX = vw - effectiveExtent;
  const minY = effectiveExtent;
  const maxY = vh - effectiveExtent;

  const fallbackX = vw / 2;
  const fallbackY = vh / 2;
  const targetX = Number.isFinite(rawX) ? rawX : fallbackX;
  const targetY = Number.isFinite(rawY) ? rawY : fallbackY;

  const x = minX <= maxX ? Math.min(Math.max(targetX, minX), maxX) : fallbackX;
  const y = minY <= maxY ? Math.min(Math.max(targetY, minY), maxY) : fallbackY;

  return {
    x,
    y,
    scale,
    baseRadius,
    margin,
    effectiveExtent,
  };
}

/**
 * Polar hit-testing relative to ringCenter using distance and angle.
 * Angle 0 is straight up (12 o'clock) matching RadialDropRing node placement.
 */
export function hitTestRingSegment<T extends string>(
  pointer: { x: number; y: number },
  ringCenter: { x: number; y: number },
  toolIds: readonly T[],
  options?: {
    scale?: number;
    baseRadius?: number;
    centerHubRadius?: number;
  },
): T | null {
  if (toolIds.length === 0) return null;
  const scale = options?.scale ?? 1;
  const baseRadius = options?.baseRadius ?? RING_BASE_RADIUS;
  const centerHubRadius = options?.centerHubRadius ?? RING_CENTER_HUB_RADIUS;

  const dx = pointer.x - ringCenter.x;
  const dy = pointer.y - ringCenter.y;
  const dist = Math.hypot(dx, dy);

  const minDist = centerHubRadius * scale;
  const maxDist = (baseRadius + RING_SEGMENT_HALF + 28) * scale;
  if (dist < minDist || dist > maxDist) {
    return null;
  }

  const fullCircle = Math.PI * 2;
  let angle = Math.atan2(dy, dx) + Math.PI / 2;
  angle = ((angle % fullCircle) + fullCircle) % fullCircle;

  const sector = fullCircle / toolIds.length;
  const index = Math.round(angle / sector) % toolIds.length;
  return toolIds[index] ?? null;
}

export function isPointInRingCenterHub(
  pointer: { x: number; y: number },
  ringCenter: { x: number; y: number },
  scale = 1,
): boolean {
  const dist = Math.hypot(pointer.x - ringCenter.x, pointer.y - ringCenter.y);
  return dist <= RING_CENTER_HUB_RADIUS * scale;
}

/**
 * Converts physical pixel coordinates (such as Tauri v2 DragDropEvent positions)
 * into CSS/logical pixels using the window scale factor / devicePixelRatio.
 */
export function convertPhysicalToCssPoint(
  raw: { x: number; y: number },
  scaleFactor?: number,
): { x: number; y: number } {
  const safeScale =
    typeof scaleFactor === 'number' && Number.isFinite(scaleFactor) && scaleFactor > 0
      ? scaleFactor
      : 1;
  return {
    x: raw.x / safeScale,
    y: raw.y / safeScale,
  };
}
