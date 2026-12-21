import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyBrushStroke,
  applyMaskThreshold,
  compositeWithBackground,
  defringeForeground,
  erodeOrDilateMask,
  featherMask,
  fillSmallHoles,
  processAlphaMask,
  removeSmallSpecks,
  upscaleMaskBilinear,
} from '../src/utils/maskProcessing';

test('upscaleMaskBilinear scales mask to exact original dimensions and interpolates smoothly', () => {
  const src = new Uint8Array([
    0, 255,
    0, 255,
  ]);
  const dst = upscaleMaskBilinear(src, 2, 2, 5, 5);
  assert.equal(dst.length, 25);
  assert.equal(dst[0], 0);
  assert.equal(dst[4], 255);
  // Center column (x=2) should be ~128
  assert.ok(dst[2] >= 126 && dst[2] <= 129, `expected ~128, got ${dst[2]}`);
  assert.ok(dst[12] >= 126 && dst[12] <= 129, `expected ~128, got ${dst[12]}`);
});

test('applyMaskThreshold keeps more when negative and removes more when positive', () => {
  const mask = new Uint8Array([0, 40, 100, 140, 200, 255]);
  const keepMore = applyMaskThreshold(mask, -50);
  const removeMore = applyMaskThreshold(mask, 50);

  assert.ok(keepMore[2] > mask[2], 'negative bias should boost mid-low alpha');
  assert.ok(removeMore[3] < mask[3], 'positive bias should suppress mid alpha');
  assert.equal(removeMore[0], 0);
  assert.equal(keepMore[5], 255);
});

test('erodeOrDilateMask shrinks and expands foreground region accurately', () => {
  const w = 7;
  const h = 7;
  const mask = new Uint8Array(w * h);
  // Single opaque pixel at center (3, 3)
  mask[3 * w + 3] = 255;

  const dilated = erodeOrDilateMask(mask, w, h, 1);
  assert.equal(dilated[2 * w + 2], 255);
  assert.equal(dilated[3 * w + 4], 255);
  assert.equal(dilated[1 * w + 3], 0);

  const eroded = erodeOrDilateMask(dilated, w, h, -1);
  assert.equal(eroded[3 * w + 3], 255);
  assert.equal(eroded[2 * w + 2], 0);
});

test('featherMask softens hard binary edges without overflowing bounds', () => {
  const w = 9;
  const h = 9;
  const mask = new Uint8Array(w * h);
  for (let y = 2; y <= 6; y++) {
    for (let x = 2; x <= 6; x++) {
      mask[y * w + x] = 255;
    }
  }
  const soft = featherMask(mask, w, h, 2);
  assert.ok(soft[4 * w + 4] > 140 && soft[4 * w + 4] > soft[2 * w + 2], 'interior should stay stronger than edge');
  assert.ok(soft[2 * w + 2] > 0 && soft[2 * w + 2] < 255, 'edge pixel should be feathered');
  assert.ok(soft[1 * w + 4] > 0, 'blur should bleed outward gently');
});

test('fillSmallHoles fills enclosed interior holes while leaving exterior background transparent', () => {
  const w = 7;
  const h = 7;
  const mask = new Uint8Array(w * h);
  // Solid 5x5 square from (1,1) to (5,5)
  for (let y = 1; y <= 5; y++) {
    for (let x = 1; x <= 5; x++) {
      mask[y * w + x] = 255;
    }
  }
  // Punch a 2-pixel interior hole
  mask[3 * w + 3] = 0;
  mask[3 * w + 4] = 0;

  const filled = fillSmallHoles(mask, w, h, 4);
  assert.equal(filled[3 * w + 3], 255);
  assert.equal(filled[3 * w + 4], 255);
  // Exterior border stays transparent
  assert.equal(filled[0], 0);
  assert.equal(filled[w - 1], 0);
});

test('removeSmallSpecks removes tiny isolated opaque islands and preserves large foreground', () => {
  const w = 10;
  const h = 10;
  const mask = new Uint8Array(w * h);
  // Large 4x4 subject (16 px)
  for (let y = 1; y <= 4; y++) {
    for (let x = 1; x <= 4; x++) {
      mask[y * w + x] = 255;
    }
  }
  // Small 2-px speck
  mask[8 * w + 8] = 255;
  mask[8 * w + 9] = 255;

  const cleaned = removeSmallSpecks(mask, w, h, 4);
  assert.equal(cleaned[8 * w + 8], 0);
  assert.equal(cleaned[8 * w + 9], 0);
  assert.equal(cleaned[2 * w + 2], 255);
});

test('applyBrushStroke restores and erases mask with hardness falloff', () => {
  const w = 21;
  const h = 21;
  const mask = new Uint8Array(w * h);

  // Restore soft circle at center (10, 10)
  applyBrushStroke(mask, w, h, 10, 10, 5, 0, 'restore');
  assert.equal(mask[10 * w + 10], 255, 'center should be fully restored');
  assert.ok(mask[10 * w + 13] > 0 && mask[10 * w + 13] < 255, 'soft edge should be partial');
  assert.equal(mask[0], 0);

  // Erase hard circle at center
  applyBrushStroke(mask, w, h, 10, 10, 2, 100, 'erase');
  assert.equal(mask[10 * w + 10], 0, 'center should be erased');
  assert.ok(mask[10 * w + 13] > 0, 'outside erase radius remains intact');
});

test('defringeForeground pulls semi-transparent edge RGB toward solid foreground color', () => {
  const w = 3;
  const h = 1;
  // Pixel 0: solid red foreground; Pixel 1: semi-transparent green-tinted halo; Pixel 2: transparent bg
  const rgba = new Uint8ClampedArray([
    240, 20, 20, 255,
    20, 230, 20, 128,
    0, 255, 0, 0,
  ]);
  const mask = new Uint8Array([255, 128, 0]);
  const out = defringeForeground(rgba, mask, w, h, 100);
  assert.ok(out[4] > rgba[4], 'red channel should increase toward foreground');
  assert.ok(out[5] < rgba[5], 'green halo channel should decrease');
});

test('processAlphaMask and compositeWithBackground produce expected outputs', () => {
  const w = 4;
  const h = 4;
  const raw = new Uint8Array(w * h).fill(200);
  const refined = processAlphaMask(raw, w, h, {
    thresholdBias: 0,
    feather: 0,
    edgeShift: 0,
    fillHolesMaxArea: 0,
    removeSpecksMaxArea: 0,
  });
  const fg = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    fg[i * 4] = 100;
    fg[i * 4 + 1] = 150;
    fg[i * 4 + 2] = 200;
    fg[i * 4 + 3] = 255;
  }
  const transparent = compositeWithBackground(fg, refined, w, h, 'transparent');
  assert.equal(transparent[3], 200);

  const onWhite = compositeWithBackground(fg, refined, w, h, 'white');
  assert.equal(onWhite[3], 255);
  assert.ok(onWhite[0] > 100 && onWhite[0] < 255);
});
