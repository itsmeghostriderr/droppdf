import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDefaultImageFit,
  getDisplayPageSizePt,
  normalizedRectToPdfPlacement,
  previewPxToPdfPoints,
  previewRectToPdfPlacement,
} from '../src/utils/annotateGeometry';

const A4 = { widthPt: 595.28, heightPt: 841.89 };
const LETTER = { widthPt: 612, heightPt: 792 };

function approxEqual(actual: number, expected: number, eps = 0.05, msg?: string) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg ? `${msg}: ` : ''}expected ${expected}, got ${actual}`,
  );
}

test('previewPxToPdfPoints scales accurately across A4, Letter, and zoom levels', () => {
  // Rendered at 620 px wide on A4 (595.28 pt)
  const a4Scale1x = 620 / A4.widthPt;
  approxEqual(previewPxToPdfPoints(14, a4Scale1x), 14 / a4Scale1x, 0.001);

  // Zoomed 2x: 28 px visually on screen is the exact same PDF point size as 14 px at 1x
  const a4Scale2x = (620 * 2) / A4.widthPt;
  approxEqual(previewPxToPdfPoints(28, a4Scale2x), previewPxToPdfPoints(14, a4Scale1x), 0.001);

  // Letter page at 75% zoom
  const letterScale = (620 * 0.75) / LETTER.widthPt;
  const pt = previewPxToPdfPoints(14, letterScale);
  approxEqual(pt * letterScale, 14, 0.001, 'round-trip back to px matches');
});

test('computeDefaultImageFit centers and fits inside 25% width x 15% height', () => {
  // Wide signature (e.g. 2000x400 px -> aspect 5:1) on A4
  const wide = computeDefaultImageFit(2000, 400, A4.widthPt, A4.heightPt, 1.04);
  assert.ok(wide.widthPt <= A4.widthPt * 0.25 + 0.01);
  assert.ok(wide.heightPt <= A4.heightPt * 0.15 + 0.01);
  approxEqual(wide.widthPt / wide.heightPt, 5, 0.01, 'aspect ratio preserved for wide signature');
  approxEqual(wide.xPt + wide.widthPt / 2, A4.widthPt / 2, 0.05, 'centered X');
  approxEqual(wide.yPt + wide.heightPt / 2, A4.heightPt / 2, 0.05, 'centered Y');

  // Tall portrait photo (e.g. 1200x3000 px -> aspect 0.4) on Letter
  const tall = computeDefaultImageFit(1200, 3000, LETTER.widthPt, LETTER.heightPt, 1.5);
  assert.ok(tall.widthPt <= LETTER.widthPt * 0.25 + 0.01);
  assert.ok(tall.heightPt <= LETTER.heightPt * 0.15 + 0.01);
  approxEqual(tall.heightPt, LETTER.heightPt * 0.15, 0.05, 'constrained by 15% height');
  approxEqual(tall.widthPt / tall.heightPt, 0.4, 0.01, 'aspect ratio preserved for tall photo');
  approxEqual(tall.widthPx, tall.widthPt * 1.5, 0.05, 'preview px scaled correctly');
  approxEqual(tall.xPt + tall.widthPt / 2, LETTER.widthPt / 2, 0.05, 'centered X');
  approxEqual(tall.yPt + tall.heightPt / 2, LETTER.heightPt / 2, 0.05, 'centered Y');
});

test('previewRectToPdfPlacement flips Y axis accurately for unrotated pages', () => {
  const scale = 620 / A4.widthPt;
  const rectPx = { x: 100 * scale, y: 100 * scale, width: 120 * scale, height: 40 * scale };
  const res = previewRectToPdfPlacement({
    rectPx,
    previewScale: scale,
    mediaWidthPt: A4.widthPt,
    mediaHeightPt: A4.heightPt,
    pageRotation: 0,
  });

  approxEqual(res.x, 100);
  approxEqual(res.y, A4.heightPt - 140);
  approxEqual(res.width, 120);
  approxEqual(res.height, 40);
  approxEqual(res.rotationDeg, 0);
});

test('previewRectToPdfPlacement maps rotated PDF pages (90, 180, 270) accurately', () => {
  // Visual top-left box at (vx=10, vy=20, vw=100, vh=30)
  const rectPx = { x: 10, y: 20, width: 100, height: 30 };

  // 90° CW display rotation: displayW = mediaH (800), displayH = mediaW (600)
  const display90 = getDisplayPageSizePt(600, 800, 90);
  assert.deepEqual(display90, { widthPt: 800, heightPt: 600 });
  const r90 = previewRectToPdfPlacement({
    rectPx,
    previewScale: 1,
    mediaWidthPt: 600,
    mediaHeightPt: 800,
    pageRotation: 90,
  });
  approxEqual(r90.rotationDeg, 90);
  // Visual bottom-left (vx=10, vy=50) -> PDF (vy, vx) = (50, 10)
  approxEqual(r90.x, 50);
  approxEqual(r90.y, 10);

  // 180° display rotation
  const r180 = previewRectToPdfPlacement({
    rectPx,
    previewScale: 1,
    mediaWidthPt: 600,
    mediaHeightPt: 800,
    pageRotation: 180,
  });
  approxEqual(r180.rotationDeg, 180);
  // Visual bottom-left (10, 50) -> PDF (600 - 10, 50) = (590, 50)
  approxEqual(r180.x, 590);
  approxEqual(r180.y, 50);

  // 270° CW display rotation
  const r270 = previewRectToPdfPlacement({
    rectPx,
    previewScale: 1,
    mediaWidthPt: 600,
    mediaHeightPt: 800,
    pageRotation: 270,
  });
  approxEqual(r270.rotationDeg, 270);
  // Visual bottom-left (10, 50) -> PDF (600 - 50, 800 - 10) = (550, 790)
  approxEqual(r270.x, 550);
  approxEqual(r270.y, 790);
});

test('normalizedRectToPdfPlacement accounts for CropBox origin and user clockwise rotation', () => {
  const res = normalizedRectToPdfPlacement({
    xNorm: 0.25,
    yNorm: 0.25,
    wNorm: 0.5,
    hNorm: 0.2,
    mediaWidthPt: 400,
    mediaHeightPt: 500,
    pageRotation: 0,
    userRotationDeg: 90,
    cropBoxOriginX: 20,
    cropBoxOriginY: 30,
  });
  approxEqual(res.width, 200);
  approxEqual(res.height, 100);
  // 90° clockwise user rotation -> 270° CCW in PDF
  approxEqual(res.rotationDeg, 270);
  // Visual center = (200, 175); bottom-left (-100, +50) rotated 90° CW -> (-50, -100) => anchor visual = (150, 75)
  approxEqual(res.x, 20 + 150);
  approxEqual(res.y, 30 + (500 - 75));
});
