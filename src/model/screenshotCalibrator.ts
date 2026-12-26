import {
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  clampSafeRect,
  type NormalizedRect,
  type UiChromeElement,
} from './safeZoneProfiles';

export interface CalibrationResult {
  mode: 'diff_pair' | 'single_heuristic';
  safeRect: NormalizedRect;
  topDangerBottom: number;
  bottomDangerTop: number;
  rightDangerLeft: number;
  rightColumnTop: number;
  rightColumnBottom: number;
  leftMarginRight: number;
  confidence: number;
  detectedChrome: UiChromeElement[];
  staticMaskRatio: number;
  overlayMaskRgba?: Uint8ClampedArray;
  maskWidth: number;
  maskHeight: number;
  summary: string;
}

const GRID_COLS = 24;
const GRID_ROWS = 42;
const MAX_CHROME_ELEMENTS = 24;

const TOP_MIN = 0.04;
const TOP_MAX = 0.24;
const BOTTOM_MIN = 0.54;
const BOTTOM_MAX = 0.90;
const LEFT_MIN = 0.03;
const LEFT_MAX = 0.15;
const RIGHT_MIN = 0.72;
const RIGHT_MAX = 0.96;

const OVERLAY_R = 255;
const OVERLAY_G = 77;
const OVERLAY_B = 109;
const OVERLAY_A = 130;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildOverlayMask(mask: Uint8Array, width: number, height: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] === 1) {
      const o = i * 4;
      rgba[o] = OVERLAY_R;
      rgba[o + 1] = OVERLAY_G;
      rgba[o + 2] = OVERLAY_B;
      rgba[o + 3] = OVERLAY_A;
    }
  }
  return rgba;
}

interface BandAnalysis {
  topDangerBottom: number;
  bottomDangerTop: number;
  rightDangerLeft: number;
  rightColumnTop: number;
  rightColumnBottom: number;
  leftMarginRight: number;
}

function analyzeMaskBands(
  mask: Uint8Array,
  width: number,
  height: number,
  thresholds: {
    topRow: number;
    bottomRow: number;
    rightCol: number;
    rightRow: number;
    leftCol: number;
    edgeSkipFrac: number;
  },
): BandAnalysis {
  const rowCounts = new Uint32Array(height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      sum += mask[rowOffset + x];
    }
    rowCounts[y] = sum;
  }

  const maxTopScan = Math.floor(height * TOP_MAX);
  const maxTopEdgeSkip = Math.max(2, Math.round(height * thresholds.edgeSkipFrac));
  const maxGapRows = Math.max(2, Math.round(height * 0.03));

  let foundTopRow = -1;
  let lastDenseTopRow = -1;
  let gapRows = 0;
  for (let y = 0; y <= maxTopScan && y < height; y++) {
    const density = rowCounts[y] / width;
    if (density >= thresholds.topRow) {
      foundTopRow = y;
      lastDenseTopRow = y;
      gapRows = 0;
    } else if (foundTopRow === -1) {
      if (y > maxTopEdgeSkip) break;
    } else {
      gapRows += 1;
      if (gapRows > maxGapRows) break;
    }
  }
  const topDangerBottom =
    lastDenseTopRow >= 0 ? clamp((lastDenseTopRow + 1) / height, TOP_MIN, TOP_MAX) : TOP_MIN;

  const minBottomScan = Math.floor(height * BOTTOM_MIN);
  const maxBottomEdgeSkip = Math.max(2, Math.round(height * thresholds.edgeSkipFrac));
  let foundBottomRow = -1;
  let firstDenseBottomRow = -1;
  gapRows = 0;
  for (let y = height - 1; y >= minBottomScan && y >= 0; y--) {
    const density = rowCounts[y] / width;
    if (density >= thresholds.bottomRow) {
      foundBottomRow = y;
      firstDenseBottomRow = y;
      gapRows = 0;
    } else if (foundBottomRow === -1) {
      if (height - 1 - y > maxBottomEdgeSkip) break;
    } else {
      gapRows += 1;
      if (gapRows > maxGapRows) break;
    }
  }
  const bottomDangerTop =
    firstDenseBottomRow >= 0
      ? clamp(firstDenseBottomRow / height, BOTTOM_MIN, BOTTOM_MAX)
      : BOTTOM_MAX;

  const bandYStart = clamp(Math.floor(topDangerBottom * height), 0, height - 1);
  const bandYEnd = clamp(Math.ceil(bottomDangerTop * height), bandYStart + 1, height);
  const bandHeight = Math.max(1, bandYEnd - bandYStart);

  const minRightCol = Math.floor(width * RIGHT_MIN);
  const maxRightEdgeSkip = Math.max(2, Math.round(width * 0.06));
  const maxGapCols = Math.max(2, Math.round(width * 0.03));

  let foundRightCol = -1;
  let leftmostRightCol = -1;
  let gapCols = 0;
  for (let x = width - 1; x >= minRightCol && x >= 0; x--) {
    let colHits = 0;
    for (let y = bandYStart; y < bandYEnd; y++) {
      colHits += mask[y * width + x];
    }
    const density = colHits / bandHeight;
    if (density >= thresholds.rightCol) {
      foundRightCol = x;
      leftmostRightCol = x;
      gapCols = 0;
    } else if (foundRightCol === -1) {
      if (width - 1 - x > maxRightEdgeSkip) break;
    } else {
      gapCols += 1;
      if (gapCols > maxGapCols) break;
    }
  }
  const rightDangerLeft =
    leftmostRightCol >= 0 ? clamp(leftmostRightCol / width, RIGHT_MIN, RIGHT_MAX) : RIGHT_MAX;

  // Locate vertical span of right-rail cluster when a right rail band was detected.
  let rightColumnTop = bottomDangerTop;
  let rightColumnBottom = bottomDangerTop;
  if (leftmostRightCol >= 0) {
    const railWidth = Math.max(1, width - leftmostRightCol);
    let firstRailY = -1;
    let lastRailY = -1;
    for (let y = bandYStart; y < bandYEnd; y++) {
      let rowHits = 0;
      const rowOffset = y * width;
      for (let x = leftmostRightCol; x < width; x++) {
        rowHits += mask[rowOffset + x];
      }
      if (rowHits / railWidth >= thresholds.rightRow) {
        if (firstRailY === -1) firstRailY = y;
        lastRailY = y;
      }
    }
    if (firstRailY >= 0 && lastRailY >= firstRailY) {
      rightColumnTop = clamp(firstRailY / height, topDangerBottom, bottomDangerTop);
      rightColumnBottom = clamp((lastRailY + 1) / height, rightColumnTop, bottomDangerTop);
    }
  }

  const maxLeftCol = Math.floor(width * 0.14);
  let lastDenseLeftCol = -1;
  let leftGap = 0;
  for (let x = 0; x <= maxLeftCol && x < width; x++) {
    let colHits = 0;
    for (let y = bandYStart; y < bandYEnd; y++) {
      colHits += mask[y * width + x];
    }
    if (colHits / bandHeight >= thresholds.leftCol) {
      lastDenseLeftCol = x;
      leftGap = 0;
    } else if (lastDenseLeftCol !== -1) {
      leftGap += 1;
      if (leftGap > 1) break;
    } else if (x > Math.max(1, Math.round(width * 0.02))) {
      break;
    }
  }
  const detectedLeft = lastDenseLeftCol >= 0 ? (lastDenseLeftCol + 1) / width : 0.04;
  const leftMarginRight = clamp(Math.max(0.04, detectedLeft), LEFT_MIN, LEFT_MAX);

  return {
    topDangerBottom,
    bottomDangerTop,
    rightDangerLeft,
    rightColumnTop,
    rightColumnBottom,
    leftMarginRight,
  };
}

function classifyChromeElement(rect: NormalizedRect, bands: BandAnalysis): {
  kind: ChromeElementKind;
  label: string;
} {
  const w = rect.right - rect.left;
  const h = rect.bottom - rect.top;
  const cx = (rect.left + rect.right) / 2;
  const cy = (rect.top + rect.bottom) / 2;

  if (rect.bottom <= bands.topDangerBottom + 0.05 || cy <= 0.18) {
    if (w >= 0.14) {
      return { kind: ChromeElementKind.TOP_PILL, label: 'Top Bar' };
    }
    return { kind: ChromeElementKind.TOP_ICON_CIRCLE, label: 'Top Icon' };
  }

  if (cx >= RIGHT_MIN) {
    if (rect.top >= 0.78) {
      return { kind: ChromeElementKind.AUDIO_DISC, label: 'Audio Disc' };
    }
    if (rect.bottom < 0.54 && h <= 0.12) {
      return { kind: ChromeElementKind.AVATAR_CIRCLE, label: 'Creator Avatar' };
    }
    return { kind: ChromeElementKind.ACTION_CIRCLE, label: 'Action Button' };
  }

  if (cy >= BOTTOM_MIN) {
    if (w >= 0.45 && h >= 0.045 && rect.top >= 0.74) {
      return { kind: ChromeElementKind.CTA_BANNER, label: 'CTA Banner' };
    }
    if (rect.left < 0.16 && w <= 0.14 && h <= 0.08) {
      return { kind: ChromeElementKind.AVATAR_CIRCLE, label: 'Profile Avatar' };
    }
    if (w >= 0.12 && w <= 0.28 && h <= 0.055 && rect.left > 0.25 && rect.left < 0.65) {
      return { kind: ChromeElementKind.SUBSCRIBE_PILL, label: 'Follow Pill' };
    }
    return { kind: ChromeElementKind.CAPTION_LINE, label: 'Caption Block' };
  }

  return { kind: ChromeElementKind.ACTION_CIRCLE, label: 'Overlay Element' };
}

function extractChromeClusters(
  mask: Uint8Array,
  width: number,
  height: number,
  bands: BandAnalysis,
  cellThreshold: number,
): UiChromeElement[] {
  const cols = Math.min(GRID_COLS, width);
  const rows = Math.min(GRID_ROWS, height);
  const active = new Uint8Array(cols * rows);

  for (let gy = 0; gy < rows; gy++) {
    const y0 = Math.floor((gy * height) / rows);
    const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * height) / rows));
    for (let gx = 0; gx < cols; gx++) {
      const x0 = Math.floor((gx * width) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * width) / cols));
      let hits = 0;
      let total = 0;
      for (let y = y0; y < y1; y++) {
        const rowOffset = y * width;
        for (let x = x0; x < x1; x++) {
          hits += mask[rowOffset + x];
          total += 1;
        }
      }
      if (total > 0 && hits / total >= cellThreshold) {
        active[gy * cols + gx] = 1;
      }
    }
  }

  const visited = new Uint8Array(cols * rows);
  const totalCells = cols * rows;
  const candidates: Array<{ area: number; rect: NormalizedRect }> = [];
  const queueX = new Int16Array(totalCells);
  const queueY = new Int16Array(totalCells);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const startIdx = gy * cols + gx;
      if (active[startIdx] === 0 || visited[startIdx] === 1) continue;

      let head = 0;
      let tail = 0;
      queueX[tail] = gx;
      queueY[tail] = gy;
      tail += 1;
      visited[startIdx] = 1;

      let minX = gx;
      let maxX = gx;
      let minY = gy;
      let maxY = gy;
      let area = 0;

      while (head < tail) {
        const cx = queueX[head];
        const cy = queueY[head];
        head += 1;
        area += 1;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors: Array<[number, number]> = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1],
        ];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
          const nIdx = ny * cols + nx;
          if (active[nIdx] === 1 && visited[nIdx] === 0) {
            visited[nIdx] = 1;
            queueX[tail] = nx;
            queueY[tail] = ny;
            tail += 1;
          }
        }
      }

      if (area > totalCells * 0.6) continue;

      const rect: NormalizedRect = {
        left: clamp(minX / cols, 0, 1),
        top: clamp(minY / rows, 0, 1),
        right: clamp((maxX + 1) / cols, 0, 1),
        bottom: clamp((maxY + 1) / rows, 0, 1),
      };
      const centerX = (rect.left + rect.right) / 2;
      const centerY = (rect.top + rect.bottom) / 2;
      const inOuterZone =
        centerY <= TOP_MAX || centerY >= BOTTOM_MIN || centerX >= RIGHT_MIN || centerX <= LEFT_MAX;
      if (!inOuterZone) continue;

      candidates.push({ area, rect });
    }
  }

  candidates.sort((a, b) => b.area - a.area);
  return candidates.slice(0, MAX_CHROME_ELEMENTS).map((item, idx) => {
    const classified = classifyChromeElement(item.rect, bands);
    return {
      id: `cal_chrome_${idx + 1}`,
      kind: classified.kind,
      label: classified.label,
      visible: true,
      rect: item.rect,
    };
  });
}

function buildFallbackResult(
  mode: 'diff_pair' | 'single_heuristic',
  width: number,
  height: number,
  message: string,
): CalibrationResult {
  const safeRect = clampSafeRect({
    left: 0.04,
    top: 0.12,
    right: 0.84,
    bottom: 0.72,
  });
  return {
    mode,
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    rightColumnTop: Math.min(safeRect.bottom, Math.max(safeRect.top, 0.44)),
    rightColumnBottom: safeRect.bottom,
    leftMarginRight: safeRect.left,
    confidence: mode === 'diff_pair' ? 15 : 45,
    detectedChrome: [],
    staticMaskRatio: 0,
    maskWidth: Math.max(0, width),
    maskHeight: Math.max(0, height),
    summary: message,
  };
}

function formatSummary(
  mode: 'diff_pair' | 'single_heuristic',
  safeRect: NormalizedRect,
  chromeCount: number,
  confidence: number,
): string {
  const safeW = Math.round((safeRect.right - safeRect.left) * EXPORT_WIDTH);
  const safeH = Math.round((safeRect.bottom - safeRect.top) * EXPORT_HEIGHT);
  const label = mode === 'diff_pair' ? '2-frame diff calibration' : 'Single-frame edge calibration';
  return `${label}: ${safeW}x${safeH}px safe canvas, ${chromeCount} UI region${chromeCount === 1 ? '' : 's'} detected (${confidence}% confidence).`;
}

export function calibrateFromScreenshotPair(
  pixelsA: Uint8ClampedArray,
  pixelsB: Uint8ClampedArray,
  width: number,
  height: number,
  diffThreshold = 26,
): CalibrationResult {
  const totalPixels = width * height;
  if (
    width <= 0 ||
    height <= 0 ||
    pixelsA.length < totalPixels * 4 ||
    pixelsB.length < totalPixels * 4
  ) {
    return buildFallbackResult(
      'diff_pair',
      width,
      height,
      'Unable to calibrate: image buffers are empty or mismatched.',
    );
  }

  const mask = new Uint8Array(totalPixels);
  let staticCount = 0;

  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    const diff =
      (Math.abs(pixelsA[o] - pixelsB[o]) +
        Math.abs(pixelsA[o + 1] - pixelsB[o + 1]) +
        Math.abs(pixelsA[o + 2] - pixelsB[o + 2])) /
      3;
    if (diff <= diffThreshold) {
      mask[i] = 1;
      staticCount += 1;
    }
  }

  const staticMaskRatio = staticCount / totalPixels;
  const dynamicRatio = 1 - staticMaskRatio;

  const bands = analyzeMaskBands(mask, width, height, {
    topRow: 0.45,
    bottomRow: 0.4,
    rightCol: 0.28,
    rightRow: 0.25,
    leftCol: 0.45,
    edgeSkipFrac: 0.035,
  });

  const safeRect = clampSafeRect({
    left: bands.leftMarginRight,
    top: bands.topDangerBottom,
    right: bands.rightDangerLeft,
    bottom: bands.bottomDangerTop,
  });
  const rightColumnTop = clamp(bands.rightColumnTop, safeRect.top, safeRect.bottom);
  const syncedBands: BandAnalysis = {
    topDangerBottom: clamp(safeRect.top, TOP_MIN, TOP_MAX),
    bottomDangerTop: clamp(safeRect.bottom, BOTTOM_MIN, BOTTOM_MAX),
    rightDangerLeft: clamp(safeRect.right, RIGHT_MIN, RIGHT_MAX),
    rightColumnTop,
    rightColumnBottom: clamp(bands.rightColumnBottom, rightColumnTop, safeRect.bottom),
    leftMarginRight: clamp(safeRect.left, LEFT_MIN, LEFT_MAX),
  };

  const detectedChrome = extractChromeClusters(mask, width, height, syncedBands, 0.35);
  const overlayMaskRgba = buildOverlayMask(mask, width, height);

  let confidence: number;
  let summary: string;
  if (dynamicRatio < 0.08) {
    confidence = Math.round(clamp(12 + dynamicRatio * 200, 10, 28));
    summary =
      'Frames look nearly identical — upload two screenshots with different video content behind the same UI overlay for accurate calibration.';
  } else if (staticMaskRatio < 0.02) {
    confidence = Math.round(clamp(25 + staticMaskRatio * 600, 25, 40));
    summary =
      'Very little static UI was detected between frames — verify both screenshots come from the same platform interface.';
  } else {
    const dynamicScore =
      dynamicRatio >= 0.35 && dynamicRatio <= 0.9
        ? 45
        : dynamicRatio < 0.35
          ? (dynamicRatio / 0.35) * 45
          : ((1 - dynamicRatio) / 0.1) * 45;
    const bandScore =
      (syncedBands.topDangerBottom > 0.05 ? 12 : 0) +
      (syncedBands.bottomDangerTop < 0.88 ? 13 : 0) +
      (syncedBands.rightDangerLeft < 0.94 ? 10 : 0);
    const chromeScore = Math.min(20, detectedChrome.length * 4);
    confidence = Math.round(clamp(dynamicScore + bandScore + chromeScore, 35, 99));
    summary = formatSummary('diff_pair', safeRect, detectedChrome.length, confidence);
  }

  return {
    mode: 'diff_pair',
    safeRect,
    topDangerBottom: syncedBands.topDangerBottom,
    bottomDangerTop: syncedBands.bottomDangerTop,
    rightDangerLeft: syncedBands.rightDangerLeft,
    rightColumnTop: syncedBands.rightColumnTop,
    rightColumnBottom: syncedBands.rightColumnBottom,
    leftMarginRight: syncedBands.leftMarginRight,
    confidence,
    detectedChrome,
    staticMaskRatio,
    overlayMaskRgba,
    maskWidth: width,
    maskHeight: height,
    summary,
  };
}

export function calibrateFromSingleScreenshot(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): CalibrationResult {
  const totalPixels = width * height;
  if (width <= 2 || height <= 2 || pixels.length < totalPixels * 4) {
    return buildFallbackResult(
      'single_heuristic',
      width,
      height,
      'Unable to calibrate: screenshot buffer is too small.',
    );
  }

  const luma = new Float32Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    luma[i] = 0.2126 * pixels[o] + 0.7152 * pixels[o + 1] + 0.0722 * pixels[o + 2];
  }

  const mask = new Uint8Array(totalPixels);
  let staticCount = 0;

  for (let y = 1; y < height - 1; y++) {
    const fy = y / height;
    for (let x = 1; x < width - 1; x++) {
      const fx = x / width;
      const inBand = fy < 0.22 || fy >= 0.58 || fx >= 0.78 || fx < 0.06;
      if (!inBand) continue;

      const idx = y * width + x;
      const tl = luma[idx - width - 1];
      const tc = luma[idx - width];
      const tr = luma[idx - width + 1];
      const ml = luma[idx - 1];
      const mr = luma[idx + 1];
      const bl = luma[idx + width - 1];
      const bc = luma[idx + width];
      const br = luma[idx + width + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = (Math.abs(gx) + Math.abs(gy)) / 4;
      const centerLuma = luma[idx];

      if (mag >= 38 || (centerLuma >= 210 && mag >= 18)) {
        mask[idx] = 1;
        staticCount += 1;
      }
    }
  }

  const staticMaskRatio = staticCount / totalPixels;

  const bands = analyzeMaskBands(mask, width, height, {
    topRow: 0.16,
    bottomRow: 0.16,
    rightCol: 0.14,
    rightRow: 0.14,
    leftCol: 0.25,
    edgeSkipFrac: 0.06,
  });

  const safeRect = clampSafeRect({
    left: bands.leftMarginRight,
    top: bands.topDangerBottom,
    right: bands.rightDangerLeft,
    bottom: bands.bottomDangerTop,
  });
  const rightColumnTop = clamp(bands.rightColumnTop, safeRect.top, safeRect.bottom);
  const syncedBands: BandAnalysis = {
    topDangerBottom: clamp(safeRect.top, TOP_MIN, TOP_MAX),
    bottomDangerTop: clamp(safeRect.bottom, BOTTOM_MIN, BOTTOM_MAX),
    rightDangerLeft: clamp(safeRect.right, RIGHT_MIN, RIGHT_MAX),
    rightColumnTop,
    rightColumnBottom: clamp(bands.rightColumnBottom, rightColumnTop, safeRect.bottom),
    leftMarginRight: clamp(safeRect.left, LEFT_MIN, LEFT_MAX),
  };

  const detectedChrome = extractChromeClusters(mask, width, height, syncedBands, 0.14);
  const overlayMaskRgba = buildOverlayMask(mask, width, height);

  const bandSignals =
    (syncedBands.topDangerBottom > 0.05 ? 9 : 0) +
    (syncedBands.bottomDangerTop < 0.88 ? 10 : 0) +
    (syncedBands.rightDangerLeft < 0.94 ? 6 : 0);
  const chromeScore = Math.min(6, detectedChrome.length);
  const confidence = Math.round(clamp(45 + bandSignals + chromeScore, 45, 76));

  return {
    mode: 'single_heuristic',
    safeRect,
    topDangerBottom: syncedBands.topDangerBottom,
    bottomDangerTop: syncedBands.bottomDangerTop,
    rightDangerLeft: syncedBands.rightDangerLeft,
    rightColumnTop: syncedBands.rightColumnTop,
    rightColumnBottom: syncedBands.rightColumnBottom,
    leftMarginRight: syncedBands.leftMarginRight,
    confidence,
    detectedChrome,
    staticMaskRatio,
    overlayMaskRgba,
    maskWidth: width,
    maskHeight: height,
    summary: formatSummary('single_heuristic', safeRect, detectedChrome.length, confidence),
  };
}

function waitForImageLoad(img: HTMLImageElement): Promise<void> {
  if (img.complete && img.naturalWidth > 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onLoad = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Failed to load screenshot image.'));
    };
    const cleanup = () => {
      img.removeEventListener('load', onLoad);
      img.removeEventListener('error', onError);
    };
    img.addEventListener('load', onLoad);
    img.addEventListener('error', onError);
  });
}

export async function loadImageToRgba(
  source: HTMLImageElement | File,
  targetW = 180,
  targetH = 320,
): Promise<{ pixels: Uint8ClampedArray; width: number; height: number }> {
  if (typeof document === 'undefined') {
    throw new Error('loadImageToRgba requires a browser DOM environment.');
  }

  let objectUrl: string | null = null;
  let image: HTMLImageElement;

  try {
    if (typeof File !== 'undefined' && source instanceof File) {
      objectUrl = URL.createObjectURL(source);
      image = new Image();
      image.decoding = 'async';
      image.src = objectUrl;
      await waitForImageLoad(image);
    } else {
      image = source as HTMLImageElement;
      await waitForImageLoad(image);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context for calibration.');
    }
    // Scale full frame (no cover-crop) so normalized [0..1] coordinates stay aligned with UI edges.
    ctx.drawImage(image, 0, 0, targetW, targetH);
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    return {
      pixels: imageData.data,
      width: targetW,
      height: targetH,
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
