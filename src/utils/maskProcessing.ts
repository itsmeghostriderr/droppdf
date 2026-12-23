export type MaskBrushMode = 'restore' | 'erase';
export type ExportBgMode = 'transparent' | 'white' | 'solid' | 'blurred';

export interface MaskRefinementOptions {
  /**
   * -100..+100. Negative keeps more of the original image (lower threshold / boost alpha);
   * positive removes more background (higher threshold / suppress alpha).
   */
  thresholdBias: number;
  /** Softness / blur radius in pixels (0..24). */
  feather: number;
  /** Edge shift in pixels: negative erodes (shrinks subject), positive dilates (expands subject). */
  edgeShift: number;
  /** Fill enclosed transparent holes up to this area in pixels (0 = disabled). */
  fillHolesMaxArea: number;
  /** Remove isolated opaque foreground specks up to this area in pixels (0 = disabled). */
  removeSpecksMaxArea: number;
}

export const DEFAULT_MASK_REFINEMENT: MaskRefinementOptions = {
  thresholdBias: 0,
  feather: 0,
  edgeShift: 0,
  fillHolesMaxArea: 0,
  removeSpecksMaxArea: 0,
};

function clampU8(val: number): number {
  if (val <= 0) return 0;
  if (val >= 255) return 255;
  return Math.round(val);
}

/**
 * Bilinearly upscales (or resizes) a single-channel Uint8 alpha mask
 * from (srcW, srcH) to (dstW, dstH) so the mask always aligns with
 * the ORIGINAL full-resolution image pixels.
 */
export function upscaleMaskBilinear(
  src: Uint8Array,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): Uint8Array {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return new Uint8Array(Math.max(0, dstW * dstH));
  }
  if (srcW === dstW && srcH === dstH) {
    return new Uint8Array(src);
  }

  const out = new Uint8Array(dstW * dstH);
  const scaleX = srcW > 1 && dstW > 1 ? (srcW - 1) / (dstW - 1) : 0;
  const scaleY = srcH > 1 && dstH > 1 ? (srcH - 1) / (dstH - 1) : 0;

  for (let y = 0; y < dstH; y++) {
    const sy = y * scaleY;
    const y0 = Math.floor(sy);
    const y1 = Math.min(srcH - 1, y0 + 1);
    const fy = sy - y0;
    const invFy = 1 - fy;
    const row0 = y0 * srcW;
    const row1 = y1 * srcW;
    const dstRow = y * dstW;

    for (let x = 0; x < dstW; x++) {
      const sx = x * scaleX;
      const x0 = Math.floor(sx);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const fx = sx - x0;
      const invFx = 1 - fx;

      const v00 = src[row0 + x0];
      const v10 = src[row0 + x1];
      const v01 = src[row1 + x0];
      const v11 = src[row1 + x1];

      const top = v00 * invFx + v10 * fx;
      const bot = v01 * invFx + v11 * fx;
      out[dstRow + x] = clampU8(top * invFy + bot * fy);
    }
  }
  return out;
}

/**
 * Adjusts alpha mask values with a smooth bias curve:
 * - bias < 0 ("Keep more"): lifts low/mid alpha so faint hair/edges & soft subject parts survive.
 * - bias > 0 ("Remove more"): suppresses low/mid alpha to trim background haze tightly.
 */
export function applyMaskThreshold(mask: Uint8Array, bias: number): Uint8Array {
  if (bias === 0) return new Uint8Array(mask);
  const clamped = Math.max(-100, Math.min(100, bias));
  const out = new Uint8Array(mask.length);
  // Shift the midpoint (127.5) and slightly steepen contrast when pushing aggressively
  const shift = (clamped / 100) * 120; // -120..+120
  const gain = 1 + (Math.abs(clamped) / 100) * 1.4; // 1.0..2.4

  for (let i = 0; i < mask.length; i++) {
    const a = mask[i];
    if (a === 0 && clamped >= 0) {
      out[i] = 0;
      continue;
    }
    if (a === 255 && clamped <= 0) {
      out[i] = 255;
      continue;
    }
    const v = 127.5 + (a - shift - 127.5) * gain;
    out[i] = clampU8(v);
  }
  return out;
}

/**
 * Separable min/max morphological erode/dilate on a single-channel alpha mask.
 * radius > 0 dilates (expands foreground); radius < 0 erodes (shrinks foreground).
 */
export function erodeOrDilateMask(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Uint8Array {
  const r = Math.round(radius);
  if (r === 0 || width <= 0 || height <= 0) return new Uint8Array(mask);
  const absR = Math.min(24, Math.abs(r));
  const dilate = r > 0;

  const horiz = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const xStart = Math.max(0, x - absR);
      const xEnd = Math.min(width - 1, x + absR);
      let best = dilate ? 0 : 255;
      for (let kx = xStart; kx <= xEnd; kx++) {
        const v = mask[row + kx];
        if (dilate ? v > best : v < best) best = v;
      }
      horiz[row + x] = best;
    }
  }

  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const yStart = Math.max(0, y - absR);
    const yEnd = Math.min(height - 1, y + absR);
    for (let x = 0; x < width; x++) {
      let best = dilate ? 0 : 255;
      for (let ky = yStart; ky <= yEnd; ky++) {
        const v = horiz[ky * width + x];
        if (dilate ? v > best : v < best) best = v;
      }
      out[y * width + x] = best;
    }
  }
  return out;
}

/**
 * Separable box blur (2 passes approximating Gaussian softness) for edge feathering.
 */
export function featherMask(
  mask: Uint8Array,
  width: number,
  height: number,
  radius: number,
): Uint8Array {
  const r = Math.round(radius);
  if (r <= 0 || width <= 0 || height <= 0) return new Uint8Array(mask);
  const absR = Math.min(24, r);

  let src = new Uint8Array(mask);
  const temp = new Uint8Array(mask.length);
  const dst = new Uint8Array(mask.length);

  for (let pass = 0; pass < 2; pass++) {
    // Horizontal sliding sum
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let sum = 0;
      let count = 0;
      for (let kx = 0; kx <= Math.min(width - 1, absR); kx++) {
        sum += src[row + kx];
        count++;
      }
      for (let x = 0; x < width; x++) {
        temp[row + x] = Math.round(sum / count);
        const removeX = x - absR;
        if (removeX >= 0) {
          sum -= src[row + removeX];
          count--;
        }
        const addX = x + absR + 1;
        if (addX < width) {
          sum += src[row + addX];
          count++;
        }
      }
    }

    // Vertical sliding sum
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let ky = 0; ky <= Math.min(height - 1, absR); ky++) {
        sum += temp[ky * width + x];
        count++;
      }
      for (let y = 0; y < height; y++) {
        dst[y * width + x] = Math.round(sum / count);
        const removeY = y - absR;
        if (removeY >= 0) {
          sum -= temp[removeY * width + x];
          count--;
        }
        const addY = y + absR + 1;
        if (addY < height) {
          sum += temp[addY * width + x];
          count++;
        }
      }
    }

    if (pass === 0) {
      src = new Uint8Array(dst);
    }
  }
  return dst;
}

/**
 * Fills interior enclosed transparent regions (holes) whose area <= maxAreaPx.
 * Any transparent region touching the image border is treated as exterior background and kept transparent.
 */
export function fillSmallHoles(
  mask: Uint8Array,
  width: number,
  height: number,
  maxAreaPx: number,
  binaryThreshold = 128,
): Uint8Array {
  const out = new Uint8Array(mask);
  if (maxAreaPx <= 0 || width <= 0 || height <= 0) return out;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  for (let i = 0; i < total; i++) {
    if (visited[i] || out[i] >= binaryThreshold) continue;

    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = i;
    visited[i] = 1;
    let touchesBorder = false;

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
        touchesBorder = true;
      }

      if (x > 0) {
        const n = idx - 1;
        if (!visited[n] && out[n] < binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (x < width - 1) {
        const n = idx + 1;
        if (!visited[n] && out[n] < binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (!visited[n] && out[n] < binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (y < height - 1) {
        const n = idx + width;
        if (!visited[n] && out[n] < binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
    }

    if (!touchesBorder && qTail <= maxAreaPx) {
      for (let k = 0; k < qTail; k++) {
        out[queue[k]] = 255;
      }
    }
  }

  return out;
}

/**
 * Removes isolated opaque foreground islands (specks) whose area <= maxAreaPx.
 */
export function removeSmallSpecks(
  mask: Uint8Array,
  width: number,
  height: number,
  maxAreaPx: number,
  binaryThreshold = 128,
): Uint8Array {
  const out = new Uint8Array(mask);
  if (maxAreaPx <= 0 || width <= 0 || height <= 0) return out;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  for (let i = 0; i < total; i++) {
    if (visited[i] || out[i] < binaryThreshold) continue;

    let qHead = 0;
    let qTail = 0;
    queue[qTail++] = i;
    visited[i] = 1;

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) {
        const n = idx - 1;
        if (!visited[n] && out[n] >= binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (x < width - 1) {
        const n = idx + 1;
        if (!visited[n] && out[n] >= binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (!visited[n] && out[n] >= binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
      if (y < height - 1) {
        const n = idx + width;
        if (!visited[n] && out[n] >= binaryThreshold) {
          visited[n] = 1;
          queue[qTail++] = n;
        }
      }
    }

    if (qTail <= maxAreaPx) {
      for (let k = 0; k < qTail; k++) {
        out[queue[k]] = 0;
      }
    }
  }

  return out;
}

/**
 * Removes leftover background color halo (defringe) on semi-transparent edge pixels
 * by pulling RGB toward the nearest solid foreground neighbor color.
 * strength: 0..100.
 */
export function defringeForeground(
  origRgba: Uint8ClampedArray | Uint8Array,
  mask: Uint8Array,
  width: number,
  height: number,
  strength: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(origRgba);
  const s = Math.max(0, Math.min(100, strength)) / 100;
  if (s <= 0 || width <= 0 || height <= 0) return out;

  const solidThresh = 225;
  const searchRadius = Math.max(2, Math.min(6, Math.round(2 + s * 4)));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const a = mask[idx];
      if (a <= 4 || a >= solidThresh) continue;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let wSum = 0;

      const y0 = Math.max(0, y - searchRadius);
      const y1 = Math.min(height - 1, y + searchRadius);
      const x0 = Math.max(0, x - searchRadius);
      const x1 = Math.min(width - 1, x + searchRadius);

      for (let ny = y0; ny <= y1; ny++) {
        const row = ny * width;
        for (let nx = x0; nx <= x1; nx++) {
          const nIdx = row + nx;
          if (mask[nIdx] < solidThresh) continue;
          const dist2 = (nx - x) * (nx - x) + (ny - y) * (ny - y);
          if (dist2 === 0) continue;
          const w = 1 / dist2;
          const p = nIdx * 4;
          rSum += origRgba[p] * w;
          gSum += origRgba[p + 1] * w;
          bSum += origRgba[p + 2] * w;
          wSum += w;
        }
      }

      if (wSum > 0) {
        const p = idx * 4;
        const blend = s * (1 - a / 255 * 0.35);
        out[p] = clampU8(origRgba[p] * (1 - blend) + (rSum / wSum) * blend);
        out[p + 1] = clampU8(origRgba[p + 1] * (1 - blend) + (gSum / wSum) * blend);
        out[p + 2] = clampU8(origRgba[p + 2] * (1 - blend) + (bSum / wSum) * blend);
      }
    }
  }
  return out;
}

/**
 * Stamps a circular Restore or Erase brush stroke directly onto an alpha mask in-place
 * (or returns mutated mask). Hardness 0..100 (100 = crisp solid circle, 0 = soft radial falloff).
 */
export function applyBrushStroke(
  mask: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  hardness: number,
  mode: MaskBrushMode,
): void {
  if (radius <= 0 || width <= 0 || height <= 0) return;
  const r = Math.max(1, radius);
  const r2 = r * r;
  const hardFrac = Math.max(0, Math.min(1, hardness / 100));
  const innerR = r * hardFrac;

  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(height - 1, Math.ceil(cy + r));

  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const row = y * width;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > r2) continue;

      const dist = Math.sqrt(dist2);
      let weight = 1;
      if (dist > innerR && r > innerR) {
        const t = (dist - innerR) / (r - innerR);
        // Smoothstep falloff
        weight = 1 - t * t * (3 - 2 * t);
      }

      const idx = row + x;
      const prev = mask[idx];
      if (mode === 'restore') {
        const next = Math.round(prev + (255 - prev) * weight);
        if (next > prev) mask[idx] = next;
      } else {
        const next = Math.round(prev * (1 - weight));
        if (next < prev) mask[idx] = next;
      }
    }
  }
}

/**
 * Applies the full non-destructive mask refinement pipeline in deterministic order:
 * threshold -> fill holes -> remove specks -> erode/dilate -> feather.
 */
export function processAlphaMask(
  rawMask: Uint8Array,
  width: number,
  height: number,
  options: MaskRefinementOptions,
): Uint8Array {
  let mask = applyMaskThreshold(rawMask, options.thresholdBias);
  if (options.fillHolesMaxArea > 0) {
    mask = fillSmallHoles(mask, width, height, options.fillHolesMaxArea);
  }
  if (options.removeSpecksMaxArea > 0) {
    mask = removeSmallSpecks(mask, width, height, options.removeSpecksMaxArea);
  }
  if (options.edgeShift !== 0) {
    mask = erodeOrDilateMask(mask, width, height, options.edgeShift);
  }
  if (options.feather > 0) {
    mask = featherMask(mask, width, height, options.feather);
  }
  return mask;
}

export function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = Number.parseInt(clean[0] + clean[0], 16);
    const g = Number.parseInt(clean[1] + clean[1], 16);
    const b = Number.parseInt(clean[2] + clean[2], 16);
    return [Number.isFinite(r) ? r : 255, Number.isFinite(g) ? g : 255, Number.isFinite(b) ? b : 255];
  }
  if (clean.length >= 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return [Number.isFinite(r) ? r : 255, Number.isFinite(g) ? g : 255, Number.isFinite(b) ? b : 255];
  }
  return [255, 255, 255];
}

/**
 * Composites foreground RGBA pixels with the refined alpha mask onto the chosen background.
 */
export function compositeWithBackground(
  fgRgba: Uint8ClampedArray | Uint8Array,
  mask: Uint8Array,
  width: number,
  height: number,
  bgMode: ExportBgMode,
  solidHex = '#FFFFFF',
  blurredBgRgba?: Uint8ClampedArray | Uint8Array,
): Uint8ClampedArray {
  const len = width * height;
  const out = new Uint8ClampedArray(len * 4);
  const [sr, sg, sb] = bgMode === 'white' ? [255, 255, 255] : parseHexColor(solidHex);

  for (let i = 0; i < len; i++) {
    const p = i * 4;
    const a = mask[i];
    if (bgMode === 'transparent') {
      out[p] = fgRgba[p];
      out[p + 1] = fgRgba[p + 1];
      out[p + 2] = fgRgba[p + 2];
      out[p + 3] = a;
    } else {
      const alpha = a / 255;
      const inv = 1 - alpha;
      const br = bgMode === 'blurred' && blurredBgRgba ? blurredBgRgba[p] : sr;
      const bg = bgMode === 'blurred' && blurredBgRgba ? blurredBgRgba[p + 1] : sg;
      const bb = bgMode === 'blurred' && blurredBgRgba ? blurredBgRgba[p + 2] : sb;
      out[p] = clampU8(fgRgba[p] * alpha + br * inv);
      out[p + 1] = clampU8(fgRgba[p + 1] * alpha + bg * inv);
      out[p + 2] = clampU8(fgRgba[p + 2] * alpha + bb * inv);
      out[p + 3] = 255;
    }
  }
  return out;
}
