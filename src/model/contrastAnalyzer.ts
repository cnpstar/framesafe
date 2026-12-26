import type { NormalizedRect } from './safeZoneProfiles';

export type ReadabilityRating = 'EXCELLENT' | 'GOOD_WITH_SHADOW' | 'POOR';

export interface ContrastResult {
  avgLuminance: number;
  luminanceStdDev: number;
  isBusyBackground: boolean;
  whiteContrast: number;
  blackContrast: number;
  bestContrast: number;
  recommendedTextIsWhite: boolean;
  rating: ReadabilityRating;
}

const BUSY_STD_DEV_THRESHOLD = 0.22;
const SAMPLE_CANVAS_WIDTH = 180;
const SAMPLE_CANVAS_HEIGHT = 320;
const MAX_GRID_STEPS = 24;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function linearizeChannel(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const rl = linearizeChannel(clamp(r, 0, 255) / 255);
  const gl = linearizeChannel(clamp(g, 0, 255) / 255);
  const bl = linearizeChannel(clamp(b, 0, 255) / 255);
  return 0.2126 * rl + 0.7152 * gl + 0.0722 * bl;
}

export function contrastRatio(l1: number, l2: number): number {
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function buildResult(avgLuminance: number, luminanceStdDev: number): ContrastResult {
  const whiteContrast = contrastRatio(1, avgLuminance);
  const blackContrast = contrastRatio(avgLuminance, 0);
  const bestContrast = Math.max(whiteContrast, blackContrast);
  const rating: ReadabilityRating =
    bestContrast >= 4.5 ? 'EXCELLENT' : bestContrast >= 3.0 ? 'GOOD_WITH_SHADOW' : 'POOR';

  return {
    avgLuminance,
    luminanceStdDev,
    isBusyBackground: luminanceStdDev >= BUSY_STD_DEV_THRESHOLD,
    whiteContrast,
    blackContrast,
    bestContrast,
    recommendedTextIsWhite: whiteContrast >= blackContrast,
    rating,
  };
}

export function analyzeRgb(r: number, g: number, b: number): ContrastResult {
  return buildResult(relativeLuminance(r, g, b), 0);
}

export function analyzeImageDataRegion(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  normRect: NormalizedRect,
): ContrastResult {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return buildResult(0, 0);
  }

  const x0 = clamp(Math.floor(normRect.left * width), 0, width - 1);
  const x1 = clamp(Math.floor(normRect.right * width), x0, width - 1);
  const y0 = clamp(Math.floor(normRect.top * height), 0, height - 1);
  const y1 = clamp(Math.floor(normRect.bottom * height), y0, height - 1);

  const stepsX = Math.min(MAX_GRID_STEPS, Math.max(1, x1 - x0 + 1));
  const stepsY = Math.min(MAX_GRID_STEPS, Math.max(1, y1 - y0 + 1));

  // Welford's online algorithm tracks mean and variance accurately without per-pixel allocations.
  let count = 0;
  let mean = 0;
  let m2 = 0;

  for (let iy = 0; iy < stepsY; iy++) {
    const y = stepsY === 1 ? y0 : y0 + Math.floor(((y1 - y0) * iy) / (stepsY - 1));
    for (let ix = 0; ix < stepsX; ix++) {
      const x = stepsX === 1 ? x0 : x0 + Math.floor(((x1 - x0) * ix) / (stepsX - 1));
      const idx = (y * width + x) * 4;
      const lum = relativeLuminance(data[idx], data[idx + 1], data[idx + 2]);
      count += 1;
      const delta = lum - mean;
      mean += delta / count;
      const delta2 = lum - mean;
      m2 += delta * delta2;
    }
  }

  if (count === 0) {
    return buildResult(0, 0);
  }
  const stdDev = Math.sqrt(Math.max(0, m2 / count));
  return buildResult(mean, stdDev);
}

export function sampleElementRegionContrast(
  source: HTMLImageElement | HTMLVideoElement,
  normRect: NormalizedRect,
  fillViewport: boolean,
): ContrastResult | null {
  if (typeof document === 'undefined') return null;

  try {
    const isVideo = 'videoWidth' in source;
    const sourceWidth = isVideo ? source.videoWidth : source.naturalWidth;
    const sourceHeight = isVideo ? source.videoHeight : source.naturalHeight;

    if (sourceWidth <= 0 || sourceHeight <= 0) return null;
    if (isVideo && source.readyState < 2) return null;
    if (!isVideo && !source.complete) return null;

    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_CANVAS_WIDTH;
    canvas.height = SAMPLE_CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, SAMPLE_CANVAS_WIDTH, SAMPLE_CANVAS_HEIGHT);

    const scale = fillViewport
      ? Math.max(SAMPLE_CANVAS_WIDTH / sourceWidth, SAMPLE_CANVAS_HEIGHT / sourceHeight)
      : Math.min(SAMPLE_CANVAS_WIDTH / sourceWidth, SAMPLE_CANVAS_HEIGHT / sourceHeight);

    const drawW = sourceWidth * scale;
    const drawH = sourceHeight * scale;
    const drawX = (SAMPLE_CANVAS_WIDTH - drawW) / 2;
    const drawY = (SAMPLE_CANVAS_HEIGHT - drawH) / 2;

    ctx.drawImage(source, drawX, drawY, drawW, drawH);
    const imageData = ctx.getImageData(0, 0, SAMPLE_CANVAS_WIDTH, SAMPLE_CANVAS_HEIGHT);
    return analyzeImageDataRegion(
      imageData.data,
      SAMPLE_CANVAS_WIDTH,
      SAMPLE_CANVAS_HEIGHT,
      normRect,
    );
  } catch {
    return null;
  }
}
