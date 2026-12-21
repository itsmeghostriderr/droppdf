export interface ImageSimilarityResult {
  /** 0..100 score combining luminance SSIM and pixel similarity. */
  similarityPct: number;
  /** Mean squared error across RGB channels (0..65025). */
  mse: number;
  /** Number of pixels whose RGB delta exceeds tolerance. */
  diffPixels: number;
  totalPixels: number;
  /** True when similarityPct < 90. */
  warnBelow90: boolean;
}

/**
 * Pure TypeScript image similarity scorer combining structural luminance (SSIM)
 * with normalized RGB RMSE so both Node tests and browser previews produce consistent scores.
 */
export function computeImageSimilarity(
  rgbaA: Uint8ClampedArray | Uint8Array,
  rgbaB: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  channelTolerance = 18,
): ImageSimilarityResult {
  const totalPixels = Math.max(0, width * height);
  if (totalPixels === 0 || rgbaA.length < totalPixels * 4 || rgbaB.length < totalPixels * 4) {
    return { similarityPct: 0, mse: 65025, diffPixels: totalPixels, totalPixels, warnBelow90: true };
  }

  let sqErrSum = 0;
  let diffPixels = 0;
  let sumA = 0;
  let sumB = 0;
  let sumA2 = 0;
  let sumB2 = 0;
  let sumAB = 0;

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const dr = rgbaA[p] - rgbaB[p];
    const dg = rgbaA[p + 1] - rgbaB[p + 1];
    const db = rgbaA[p + 2] - rgbaB[p + 2];
    sqErrSum += (dr * dr + dg * dg + db * db) / 3;
    if (
      Math.abs(dr) > channelTolerance ||
      Math.abs(dg) > channelTolerance ||
      Math.abs(db) > channelTolerance
    ) {
      diffPixels++;
    }

    const lumA = 0.299 * rgbaA[p] + 0.587 * rgbaA[p + 1] + 0.114 * rgbaA[p + 2];
    const lumB = 0.299 * rgbaB[p] + 0.587 * rgbaB[p + 1] + 0.114 * rgbaB[p + 2];
    sumA += lumA;
    sumB += lumB;
    sumA2 += lumA * lumA;
    sumB2 += lumB * lumB;
    sumAB += lumA * lumB;
  }

  const mse = sqErrSum / totalPixels;
  const meanA = sumA / totalPixels;
  const meanB = sumB / totalPixels;
  const varA = Math.max(0, sumA2 / totalPixels - meanA * meanA);
  const varB = Math.max(0, sumB2 / totalPixels - meanB * meanB);
  const cov = sumAB / totalPixels - meanA * meanB;

  // Standard global SSIM constants for 8-bit dynamic range (L = 255)
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  const ssim =
    ((2 * meanA * meanB + c1) * (2 * cov + c2)) /
    ((meanA * meanA + meanB * meanB + c1) * (varA + varB + c2));

  const pixelSim = 1 - Math.sqrt(mse) / 255;
  const clampedSsim = Math.max(0, Math.min(1, ssim));
  const combined = Math.max(0, Math.min(1, pixelSim * 0.5 + clampedSsim * 0.5));
  const similarityPct = Math.round(combined * 1000) / 10;

  return {
    similarityPct,
    mse: Math.round(mse * 100) / 100,
    diffPixels,
    totalPixels,
    warnBelow90: similarityPct < 90,
  };
}

/**
 * Browser helper: downscales two HTMLCanvasElements to a shared comparison buffer
 * and returns a perceptual similarity score (0..100%).
 */
export function compareCanvasesSimilarity(
  canvasA: HTMLCanvasElement,
  canvasB: HTMLCanvasElement,
  sampleWidth = 240,
): ImageSimilarityResult {
  const aspect = canvasA.width > 0 ? canvasA.height / canvasA.width : 1;
  const w = Math.max(32, sampleWidth);
  const h = Math.max(32, Math.round(w * aspect));

  const drawResized = (src: HTMLCanvasElement): Uint8ClampedArray => {
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d');
    if (!ctx) return new Uint8ClampedArray(w * h * 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(src, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  };

  return computeImageSimilarity(drawResized(canvasA), drawResized(canvasB), w, h);
}
