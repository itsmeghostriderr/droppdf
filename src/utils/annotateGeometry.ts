export type AnnotationFontFamily = 'Helvetica' | 'Times' | 'Courier';
export type PageRotation = 0 | 90 | 180 | 270;

export interface PreviewRect {
  /** Left edge in rendered preview CSS pixels (top-left origin). */
  x: number;
  /** Top edge in rendered preview CSS pixels (top-left origin). */
  y: number;
  /** Width in rendered preview CSS pixels. */
  width: number;
  /** Height in rendered preview CSS pixels. */
  height: number;
}

export interface PdfPlacementCoords {
  /** PDF user-space anchor X (bottom-left of rotated element). */
  x: number;
  /** PDF user-space anchor Y (bottom-left of rotated element). */
  y: number;
  /** Element width in PDF points. */
  width: number;
  /** Element height in PDF points. */
  height: number;
  /** Rotation angle in PDF CCW degrees to pass to pdf-lib `degrees()`. */
  rotationDeg: number;
}

export interface FittedImageRect {
  /** Centered left X in PDF points (visual top-left origin). */
  xPt: number;
  /** Centered top Y in PDF points (visual top-left origin). */
  yPt: number;
  /** Fitted width in PDF points. */
  widthPt: number;
  /** Fitted height in PDF points. */
  heightPt: number;
  /** Centered left X in preview px. */
  xPx: number;
  /** Centered top Y in preview px. */
  yPx: number;
  /** Fitted width in preview px. */
  widthPx: number;
  /** Fitted height in preview px. */
  heightPx: number;
}

export const DEFAULT_TEXT_FONT_SIZE_PX = 14;
export const MIN_TEXT_FONT_SIZE_PX = 6;
export const MAX_TEXT_FONT_SIZE_PX = 120;
export const DEFAULT_IMAGE_MAX_WIDTH_RATIO = 0.25;
export const DEFAULT_IMAGE_MAX_HEIGHT_RATIO = 0.15;

export function normalizePageRotation(angle: number): PageRotation {
  const norm = ((Math.round(angle) % 360) + 360) % 360;
  if (norm === 90 || norm === 180 || norm === 270) return norm;
  return 0;
}

export function normalizeDegrees(angle: number): number {
  const norm = ((angle % 360) + 360) % 360;
  return norm === 0 ? 0 : norm;
}

export function getDisplayPageSizePt(
  mediaWidthPt: number,
  mediaHeightPt: number,
  pageRotation: number,
): { widthPt: number; heightPt: number } {
  const rot = normalizePageRotation(pageRotation);
  if (rot === 90 || rot === 270) {
    return { widthPt: mediaHeightPt, heightPt: mediaWidthPt };
  }
  return { widthPt: mediaWidthPt, heightPt: mediaHeightPt };
}

/**
 * Converts a rendered preview font size / length in CSS px to PDF points.
 * `previewScale` is rendered CSS pixels per PDF point (`previewWidthPx / displayPageWidthPt`).
 */
export function previewPxToPdfPoints(px: number, previewScale: number): number {
  if (!Number.isFinite(px) || !Number.isFinite(previewScale) || previewScale <= 0) {
    return px;
  }
  return px / previewScale;
}

/**
 * Converts PDF points back to rendered preview CSS pixels.
 */
export function pdfPointsToPreviewPx(pt: number, previewScale: number): number {
  if (!Number.isFinite(pt) || !Number.isFinite(previewScale) || previewScale <= 0) {
    return pt;
  }
  return pt * previewScale;
}

/**
 * Fits an uploaded image or drawn signature inside 25% of the page width
 * and 15% of the page height while preserving aspect ratio, centered on the page.
 * Optional `scaleMultiplier` applies the user's last remembered image scale.
 */
export function computeDefaultImageFit(
  naturalWidth: number,
  naturalHeight: number,
  displayPageWidthPt: number,
  displayPageHeightPt: number,
  previewScale = 1,
  scaleMultiplier = 1,
): FittedImageRect {
  const safeNatW = Math.max(1, naturalWidth);
  const safeNatH = Math.max(1, naturalHeight);
  const safePageW = Math.max(1, displayPageWidthPt);
  const safePageH = Math.max(1, displayPageHeightPt);
  const safeScale = previewScale > 0 ? previewScale : 1;
  const clampedMult = Math.max(0.2, Math.min(3, scaleMultiplier));

  const maxW = safePageW * DEFAULT_IMAGE_MAX_WIDTH_RATIO * clampedMult;
  const maxH = safePageH * DEFAULT_IMAGE_MAX_HEIGHT_RATIO * clampedMult;
  const fitRatio = Math.min(maxW / safeNatW, maxH / safeNatH);

  // Never allow default placement to exceed page bounds even with large scaleMultiplier
  const widthPt = Math.min(safePageW * 0.9, safeNatW * fitRatio);
  const heightPt = Math.min(safePageH * 0.9, safeNatH * fitRatio);
  const aspectRatio = safeNatW / safeNatH;

  let finalW = widthPt;
  let finalH = heightPt;
  if (finalW / finalH > aspectRatio) {
    finalW = finalH * aspectRatio;
  } else {
    finalH = finalW / aspectRatio;
  }

  const xPt = (safePageW - finalW) / 2;
  const yPt = (safePageH - finalH) / 2;

  return {
    xPt,
    yPt,
    widthPt: finalW,
    heightPt: finalH,
    xPx: xPt * safeScale,
    yPx: yPt * safeScale,
    widthPx: finalW * safeScale,
    heightPx: finalH * safeScale,
  };
}

function mapVisualPointToPdf(
  vx: number,
  vy: number,
  mediaWidthPt: number,
  mediaHeightPt: number,
  pageRotation: PageRotation,
  originX = 0,
  originY = 0,
): { x: number; y: number } {
  switch (pageRotation) {
    case 90:
      return {
        x: originX + vy,
        y: originY + vx,
      };
    case 180:
      return {
        x: originX + (mediaWidthPt - vx),
        y: originY + vy,
      };
    case 270:
      return {
        x: originX + (mediaWidthPt - vy),
        y: originY + (mediaHeightPt - vx),
      };
    case 0:
    default:
      return {
        x: originX + vx,
        y: originY + (mediaHeightPt - vy),
      };
  }
}

/**
 * Shared coordinate conversion from visual preview coordinates (top-left origin,
 * rendered px scaled by `previewScale`, rotated visually by the PDF viewer)
 * to raw `pdf-lib` unrotated page coordinates (bottom-left origin, PDF points).
 *
 * Handles y-axis flip, PDF `/Rotate` (0, 90, 180, 270), optional user clockwise
 * rotation around the box center, and non-zero CropBox origin.
 */
export function previewRectToPdfPlacement(params: {
  rectPx: PreviewRect;
  previewScale: number;
  mediaWidthPt: number;
  mediaHeightPt: number;
  pageRotation?: number;
  userRotationDeg?: number;
  cropBoxOriginX?: number;
  cropBoxOriginY?: number;
}): PdfPlacementCoords {
  const {
    rectPx,
    previewScale,
    mediaWidthPt,
    mediaHeightPt,
    pageRotation = 0,
    userRotationDeg = 0,
    cropBoxOriginX = 0,
    cropBoxOriginY = 0,
  } = params;

  const rot = normalizePageRotation(pageRotation);
  const vx = previewPxToPdfPoints(rectPx.x, previewScale);
  const vy = previewPxToPdfPoints(rectPx.y, previewScale);
  const vw = previewPxToPdfPoints(rectPx.width, previewScale);
  const vh = previewPxToPdfPoints(rectPx.height, previewScale);

  // Rotate visual bottom-left corner around visual center by userRotationDeg (CW in UI)
  const vcx = vx + vw / 2;
  const vcy = vy + vh / 2;
  const rad = (userRotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const localBlX = -vw / 2;
  const localBlY = vh / 2;
  const anchorVx = vcx + (localBlX * cos - localBlY * sin);
  const anchorVy = vcy + (localBlX * sin + localBlY * cos);

  const mapped = mapVisualPointToPdf(
    anchorVx,
    anchorVy,
    mediaWidthPt,
    mediaHeightPt,
    rot,
    cropBoxOriginX,
    cropBoxOriginY,
  );

  // PDF rotation is CCW, UI rotation is CW
  const pdfRot = normalizeDegrees(rot - userRotationDeg);

  return {
    x: mapped.x,
    y: mapped.y,
    width: vw,
    height: vh,
    rotationDeg: pdfRot,
  };
}

/**
 * Convenience converter for normalized (0..1) visual box coordinates relative to
 * the displayed (post-rotation) page.
 */
export function normalizedRectToPdfPlacement(params: {
  xNorm: number;
  yNorm: number;
  wNorm: number;
  hNorm: number;
  mediaWidthPt: number;
  mediaHeightPt: number;
  pageRotation?: number;
  userRotationDeg?: number;
  cropBoxOriginX?: number;
  cropBoxOriginY?: number;
}): PdfPlacementCoords {
  const { widthPt: displayW, heightPt: displayH } = getDisplayPageSizePt(
    params.mediaWidthPt,
    params.mediaHeightPt,
    params.pageRotation ?? 0,
  );
  return previewRectToPdfPlacement({
    rectPx: {
      x: params.xNorm * displayW,
      y: params.yNorm * displayH,
      width: params.wNorm * displayW,
      height: params.hNorm * displayH,
    },
    previewScale: 1,
    mediaWidthPt: params.mediaWidthPt,
    mediaHeightPt: params.mediaHeightPt,
    pageRotation: params.pageRotation,
    userRotationDeg: params.userRotationDeg,
    cropBoxOriginX: params.cropBoxOriginX,
    cropBoxOriginY: params.cropBoxOriginY,
  });
}

/**
 * Trims empty transparent margins (and optional pure-white background) from a
 * drawn signature HTMLCanvasElement and returns a clean transparent PNG data URL
 * plus its trimmed pixel dimensions. Returns null if the canvas is blank.
 */
export function trimSignatureCanvas(
  canvas: HTMLCanvasElement,
  paddingPx = 6,
): { dataUrl: string; width: number; height: number } | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];
      if (alpha > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const sx = Math.max(0, minX - paddingPx);
  const sy = Math.max(0, minY - paddingPx);
  const sw = Math.min(width - sx, maxX - minX + 1 + paddingPx * 2);
  const sh = Math.min(height - sy, maxY - minY + 1 + paddingPx * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = Math.max(1, sw);
  trimmed.height = Math.max(1, sh);
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return null;
  tCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    dataUrl: trimmed.toDataURL('image/png'),
    width: trimmed.width,
    height: trimmed.height,
  };
}
