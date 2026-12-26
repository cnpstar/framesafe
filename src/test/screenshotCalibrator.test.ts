import { describe, expect, it } from 'vitest';
import {
  calibrateFromScreenshotPair,
  calibrateFromSingleScreenshot,
} from '../model/screenshotCalibrator';

const W = 180;
const H = 320;

function createSyntheticPair(): { pixelsA: Uint8ClampedArray; pixelsB: Uint8ClampedArray } {
  const pixelsA = new Uint8ClampedArray(W * H * 4);
  const pixelsB = new Uint8ClampedArray(W * H * 4);

  for (let y = 0; y < H; y += 1) {
    const fy = y / H;
    for (let x = 0; x < W; x += 1) {
      const fx = x / W;
      const idx = (y * W + x) * 4;

      const isTopBar = fy < 0.12;
      const isBottomBar = fy > 0.72;
      const isRightRail = fx > 0.82 && fy >= 0.42 && fy <= 0.72;

      if (isTopBar || isBottomBar || isRightRail) {
        const uiVal = (x + y) % 8 < 4 ? 235 : 40;
        pixelsA[idx] = uiVal;
        pixelsA[idx + 1] = uiVal;
        pixelsA[idx + 2] = uiVal;
        pixelsA[idx + 3] = 255;

        pixelsB[idx] = uiVal;
        pixelsB[idx + 1] = uiVal;
        pixelsB[idx + 2] = uiVal;
        pixelsB[idx + 3] = 255;
      } else {
        // Completely different moving background between screenshots A and B.
        pixelsA[idx] = 20;
        pixelsA[idx + 1] = 60 + Math.floor(fx * 60);
        pixelsA[idx + 2] = 180 + Math.floor(fy * 60);
        pixelsA[idx + 3] = 255;

        pixelsB[idx] = 230;
        pixelsB[idx + 1] = 190 - Math.floor(fy * 60);
        pixelsB[idx + 2] = 25;
        pixelsB[idx + 3] = 255;
      }
    }
  }

  return { pixelsA, pixelsB };
}

describe('screenshotCalibrator', () => {
  it('detects static top, bottom, and right action rail bounds from a 2-screenshot pair', () => {
    const { pixelsA, pixelsB } = createSyntheticPair();
    const result = calibrateFromScreenshotPair(pixelsA, pixelsB, W, H);

    expect(result.mode).toBe('diff_pair');
    expect(result.topDangerBottom).toBeGreaterThanOrEqual(0.08);
    expect(result.topDangerBottom).toBeLessThanOrEqual(0.16);
    expect(result.bottomDangerTop).toBeGreaterThanOrEqual(0.68);
    expect(result.bottomDangerTop).toBeLessThanOrEqual(0.76);
    expect(result.rightDangerLeft).toBeGreaterThanOrEqual(0.78);
    expect(result.rightDangerLeft).toBeLessThanOrEqual(0.86);

    expect(result.confidence).toBeGreaterThanOrEqual(70);
    expect(result.maskWidth).toBe(W);
    expect(result.maskHeight).toBe(H);
    expect(result.overlayMaskRgba).toBeDefined();
    expect(result.overlayMaskRgba?.length).toBe(W * H * 4);
    expect(result.detectedChrome.length).toBeGreaterThan(0);

    // Top bar pixel should be highlighted in overlay mask, dynamic center should be transparent.
    const topPixelAlpha = result.overlayMaskRgba![(10 * W + 90) * 4 + 3];
    const centerPixelAlpha = result.overlayMaskRgba![(110 * W + 80) * 4 + 3];
    expect(topPixelAlpha).toBeGreaterThan(0);
    expect(centerPixelAlpha).toBe(0);
  });

  it('reports low confidence when both screenshots are identical', () => {
    const { pixelsA } = createSyntheticPair();
    const result = calibrateFromScreenshotPair(pixelsA, new Uint8ClampedArray(pixelsA), W, H);

    expect(result.mode).toBe('diff_pair');
    expect(result.confidence).toBeLessThanOrEqual(30);
    expect(result.staticMaskRatio).toBeCloseTo(1, 5);
  });

  it('returns fallback result cleanly on empty or mismatched buffers', () => {
    const result = calibrateFromScreenshotPair(new Uint8ClampedArray(0), new Uint8ClampedArray(16), 0, 0);
    expect(result.mode).toBe('diff_pair');
    expect(result.confidence).toBeLessThan(30);
    expect(result.safeRect.left).toBeLessThan(result.safeRect.right);
    expect(result.safeRect.top).toBeLessThan(result.safeRect.bottom);
  });

  it('calibrates from a single screenshot with clamped bounds and confidence in [45, 76]', () => {
    const { pixelsA } = createSyntheticPair();
    const result = calibrateFromSingleScreenshot(pixelsA, W, H);

    expect(result.mode).toBe('single_heuristic');
    expect(result.confidence).toBeGreaterThanOrEqual(45);
    expect(result.confidence).toBeLessThanOrEqual(76);
    expect(result.safeRect.left).toBeGreaterThanOrEqual(0.03);
    expect(result.safeRect.left).toBeLessThanOrEqual(0.15);
    expect(result.safeRect.top).toBeGreaterThanOrEqual(0.04);
    expect(result.safeRect.top).toBeLessThanOrEqual(0.24);
    expect(result.safeRect.right).toBeGreaterThanOrEqual(0.72);
    expect(result.safeRect.right).toBeLessThanOrEqual(0.96);
    expect(result.safeRect.bottom).toBeGreaterThanOrEqual(0.54);
    expect(result.safeRect.bottom).toBeLessThanOrEqual(0.9);
    expect(result.overlayMaskRgba?.length).toBe(W * H * 4);
  });
});
