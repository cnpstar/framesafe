import {
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  PlatformMode,
  rectHeight,
  rectWidth,
  type NormalizedRect,
  type SafeZoneProfile,
} from './safeZoneProfiles';

export type PlacementBoxKind = 'HOOK_TITLE' | 'CAPTION_BLOCK' | 'BRAND_LOGO' | 'CUSTOM_TEXT';

export interface PlacementTestBox {
  id: string;
  kind: PlacementBoxKind;
  rect: NormalizedRect;
  text: string;
  fontSizeScale: number;
  hasBackdrop: boolean;
}

export type CollisionType =
  | 'TOP_BAR'
  | 'BOTTOM_CTA'
  | 'BOTTOM_CAPTION'
  | 'RIGHT_ACTION_RAIL'
  | 'LEFT_MARGIN'
  | 'FEED_4_5_CROP'
  | 'GRID_3_4_CROP'
  | 'DEVICE_CUTOUT';

export interface BoxCollisionResult {
  boxId: string;
  collisions: CollisionType[];
  isSafe: boolean;
}

export interface BoxPixelMetrics {
  xPx: number;
  yPx: number;
  wPx: number;
  hPx: number;
  marginTopPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  marginRightPx: number;
  marginTopPct: number;
  marginBottomPct: number;
  marginLeftPct: number;
  marginRightPct: number;
}

export interface SnapDragResult {
  rect: NormalizedRect;
  snappedCenterX: boolean;
  snappedCenterY: boolean;
  snappedEdgeLeft: boolean;
  snappedEdgeRight: boolean;
  snappedEdgeTop: boolean;
  snappedEdgeBottom: boolean;
}

export interface CollisionOptions {
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showDeviceCrop: boolean;
}

export type EditorCoordFormat = 'capcut' | 'premiere' | 'after_effects' | 'css';

const MIN_BOX_WIDTH = 0.14;
const MIN_BOX_HEIGHT = 0.05;
const DEFAULT_SNAP_THRESHOLD = 0.016;
const EPS = 0.0005;

const DEFAULT_BOX_RECTS: Record<PlacementBoxKind, NormalizedRect> = {
  HOOK_TITLE: { left: 0.12, top: 0.22, right: 0.80, bottom: 0.34 },
  CAPTION_BLOCK: { left: 0.10, top: 0.48, right: 0.78, bottom: 0.59 },
  BRAND_LOGO: { left: 0.10, top: 0.16, right: 0.34, bottom: 0.23 },
  CUSTOM_TEXT: { left: 0.14, top: 0.36, right: 0.78, bottom: 0.44 },
};

function clamp(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(max, Math.max(min, value));
}

function intersects(a: NormalizedRect, b: NormalizedRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function defaultRectForBoxKind(kind: PlacementBoxKind): NormalizedRect {
  return { ...DEFAULT_BOX_RECTS[kind] };
}

export function evaluateBoxCollision(
  box: PlacementTestBox,
  profile: SafeZoneProfile,
  opts: CollisionOptions,
): BoxCollisionResult {
  const r = box.rect;
  const collisions: CollisionType[] = [];

  if (r.top < profile.topDangerBottom - EPS) {
    collisions.push('TOP_BAR');
  }
  if (r.bottom > profile.bottomDangerTop + EPS) {
    collisions.push(profile.hasSponsoredCta ? 'BOTTOM_CTA' : 'BOTTOM_CAPTION');
  }
  const hitsRightRail =
    (r.right > profile.rightDangerLeft + EPS &&
      r.bottom > profile.rightColumnTop + EPS &&
      r.top < profile.rightColumnBottom - EPS) ||
    r.right > profile.safeRect.right + EPS;
  if (hitsRightRail) {
    collisions.push('RIGHT_ACTION_RAIL');
  }
  if (r.left < profile.leftMarginRight - EPS) {
    collisions.push('LEFT_MARGIN');
  }
  if (
    opts.showFeed45Guide &&
    (r.top < FEED_4_5_RECT.top - EPS || r.bottom > FEED_4_5_RECT.bottom + EPS)
  ) {
    collisions.push('FEED_4_5_CROP');
  }
  if (
    opts.showGrid34Guide &&
    (r.top < GRID_3_4_RECT.top - EPS || r.bottom > GRID_3_4_RECT.bottom + EPS)
  ) {
    collisions.push('GRID_3_4_CROP');
  }
  if (opts.showDeviceCrop) {
    const hitsSides =
      r.left < DEVICE_20_9_SIDE_MARGIN - EPS || r.right > 1 - DEVICE_20_9_SIDE_MARGIN + EPS;
    const hitsCutout = intersects(r, DEVICE_CUTOUT_RECT);
    if (hitsSides || hitsCutout) {
      collisions.push('DEVICE_CUTOUT');
    }
  }

  return {
    boxId: box.id,
    collisions,
    isSafe: collisions.length === 0,
  };
}

export function evaluateMultiPlatformCollisions(
  boxes: PlacementTestBox[],
  profiles: SafeZoneProfile[],
  opts: CollisionOptions,
): Record<string, Record<PlatformMode, BoxCollisionResult>> {
  const results: Record<string, Record<PlatformMode, BoxCollisionResult>> = {};
  for (const box of boxes) {
    const perPlatform = {} as Record<PlatformMode, BoxCollisionResult>;
    for (const profile of profiles) {
      perPlatform[profile.mode] = evaluateBoxCollision(box, profile, opts);
    }
    results[box.id] = perPlatform;
  }
  return results;
}

export function autoFixBoxToSafeZone(
  box: PlacementTestBox,
  profile: SafeZoneProfile,
  opts: CollisionOptions,
): NormalizedRect {
  let allowedLeft = Math.max(profile.safeRect.left, profile.leftMarginRight);
  let allowedTop = Math.max(profile.safeRect.top, profile.topDangerBottom);
  let allowedRight = profile.safeRect.right;
  let allowedBottom = Math.min(profile.safeRect.bottom, profile.bottomDangerTop);

  if (opts.showFeed45Guide) {
    allowedTop = Math.max(allowedTop, FEED_4_5_RECT.top);
    allowedBottom = Math.min(allowedBottom, FEED_4_5_RECT.bottom);
  }
  if (opts.showGrid34Guide) {
    allowedTop = Math.max(allowedTop, GRID_3_4_RECT.top);
    allowedBottom = Math.min(allowedBottom, GRID_3_4_RECT.bottom);
  }
  if (opts.showDeviceCrop) {
    allowedLeft = Math.max(allowedLeft, DEVICE_20_9_SIDE_MARGIN);
    allowedRight = Math.min(allowedRight, 1 - DEVICE_20_9_SIDE_MARGIN);
    allowedTop = Math.max(allowedTop, DEVICE_CUTOUT_RECT.bottom);
  }

  allowedLeft = clamp(allowedLeft, 0, 1);
  allowedTop = clamp(allowedTop, 0, 1);
  allowedRight = clamp(allowedRight, allowedLeft, 1);
  allowedBottom = clamp(allowedBottom, allowedTop, 1);

  const allowedWidth = Math.max(0, allowedRight - allowedLeft);
  const allowedHeight = Math.max(0, allowedBottom - allowedTop);

  const targetWidth = Math.min(Math.max(rectWidth(box.rect), 0), allowedWidth);
  const targetHeight = Math.min(Math.max(rectHeight(box.rect), 0), allowedHeight);

  let nextLeft = clamp(box.rect.left, allowedLeft, allowedRight - targetWidth);
  const nextTop = clamp(box.rect.top, allowedTop, allowedBottom - targetHeight);
  let nextRight = nextLeft + targetWidth;
  const nextBottom = nextTop + targetHeight;

  // Guard against custom profiles where rightDangerLeft is stricter than safeRect.right inside the right rail band.
  const overlapsRightBand =
    nextBottom > profile.rightColumnTop + EPS && nextTop < profile.rightColumnBottom - EPS;
  if (overlapsRightBand && nextRight > profile.rightDangerLeft + EPS) {
    const railSafeRight = clamp(profile.rightDangerLeft, allowedLeft, allowedRight);
    const shiftedLeft = clamp(railSafeRight - targetWidth, allowedLeft, railSafeRight);
    nextLeft = shiftedLeft;
    nextRight = Math.min(railSafeRight, shiftedLeft + targetWidth);
  }

  return {
    left: nextLeft,
    top: nextTop,
    right: nextRight,
    bottom: nextBottom,
  };
}

export function applyDragWithSnap(
  rect: NormalizedRect,
  deltaX: number,
  deltaY: number,
  safeRect?: NormalizedRect,
  snapThreshold = DEFAULT_SNAP_THRESHOLD,
): SnapDragResult {
  const width = clamp(rectWidth(rect), MIN_BOX_WIDTH, 1);
  const height = clamp(rectHeight(rect), MIN_BOX_HEIGHT, 1);

  let newLeft = clamp(rect.left + deltaX, 0, 1 - width);
  let newTop = clamp(rect.top + deltaY, 0, 1 - height);

  let snappedCenterX = false;
  let snappedCenterY = false;
  let snappedEdgeLeft = false;
  let snappedEdgeRight = false;
  let snappedEdgeTop = false;
  let snappedEdgeBottom = false;

  const threshold = Math.max(0, snapThreshold);

  const xCandidates: Array<{
    kind: 'center' | 'left' | 'right';
    dist: number;
    left: number;
  }> = [
    {
      kind: 'center',
      dist: Math.abs(newLeft + width / 2 - 0.5),
      left: clamp(0.5 - width / 2, 0, 1 - width),
    },
  ];
  if (safeRect) {
    xCandidates.push(
      {
        kind: 'left',
        dist: Math.abs(newLeft - safeRect.left),
        left: clamp(safeRect.left, 0, 1 - width),
      },
      {
        kind: 'right',
        dist: Math.abs(newLeft + width - safeRect.right),
        left: clamp(safeRect.right - width, 0, 1 - width),
      },
    );
  }
  const bestX = xCandidates.reduce((best, curr) => (curr.dist < best.dist ? curr : best));
  if (bestX.dist <= threshold) {
    newLeft = bestX.left;
    if (bestX.kind === 'center') snappedCenterX = true;
    if (bestX.kind === 'left') snappedEdgeLeft = true;
    if (bestX.kind === 'right') snappedEdgeRight = true;
    if (safeRect && (bestX.kind === 'left' || bestX.kind === 'right')) {
      if (Math.abs(newLeft - safeRect.left) <= EPS) snappedEdgeLeft = true;
      if (Math.abs(newLeft + width - safeRect.right) <= EPS) snappedEdgeRight = true;
    }
  }

  const yCandidates: Array<{
    kind: 'center' | 'top' | 'bottom';
    dist: number;
    top: number;
  }> = [
    {
      kind: 'center',
      dist: Math.abs(newTop + height / 2 - 0.5),
      top: clamp(0.5 - height / 2, 0, 1 - height),
    },
  ];
  if (safeRect) {
    yCandidates.push(
      {
        kind: 'top',
        dist: Math.abs(newTop - safeRect.top),
        top: clamp(safeRect.top, 0, 1 - height),
      },
      {
        kind: 'bottom',
        dist: Math.abs(newTop + height - safeRect.bottom),
        top: clamp(safeRect.bottom - height, 0, 1 - height),
      },
    );
  }
  const bestY = yCandidates.reduce((best, curr) => (curr.dist < best.dist ? curr : best));
  if (bestY.dist <= threshold) {
    newTop = bestY.top;
    if (bestY.kind === 'center') snappedCenterY = true;
    if (bestY.kind === 'top') snappedEdgeTop = true;
    if (bestY.kind === 'bottom') snappedEdgeBottom = true;
    if (safeRect && (bestY.kind === 'top' || bestY.kind === 'bottom')) {
      if (Math.abs(newTop - safeRect.top) <= EPS) snappedEdgeTop = true;
      if (Math.abs(newTop + height - safeRect.bottom) <= EPS) snappedEdgeBottom = true;
    }
  }

  return {
    rect: {
      left: newLeft,
      top: newTop,
      right: newLeft + width,
      bottom: newTop + height,
    },
    snappedCenterX,
    snappedCenterY,
    snappedEdgeLeft,
    snappedEdgeRight,
    snappedEdgeTop,
    snappedEdgeBottom,
  };
}

export function applyResize(rect: NormalizedRect, deltaW: number, deltaH: number): NormalizedRect {
  const minRight = Math.min(1, Math.max(rect.left, rect.left + MIN_BOX_WIDTH));
  const minBottom = Math.min(1, Math.max(rect.top, rect.top + MIN_BOX_HEIGHT));
  const newRight = clamp(rect.right + deltaW, minRight, 1);
  const newBottom = clamp(rect.bottom + deltaH, minBottom, 1);
  return {
    left: rect.left,
    top: rect.top,
    right: newRight,
    bottom: newBottom,
  };
}

export function computeBoxPixelMetrics(
  box: PlacementTestBox,
  profile: SafeZoneProfile,
): BoxPixelMetrics {
  const r = box.rect;
  const safe = profile.safeRect;

  const mTop = r.top - safe.top;
  const mBottom = safe.bottom - r.bottom;
  const mLeft = r.left - safe.left;
  const mRight = safe.right - r.right;

  return {
    xPx: Math.round(r.left * EXPORT_WIDTH),
    yPx: Math.round(r.top * EXPORT_HEIGHT),
    wPx: Math.round(rectWidth(r) * EXPORT_WIDTH),
    hPx: Math.round(rectHeight(r) * EXPORT_HEIGHT),
    marginTopPx: Math.round(mTop * EXPORT_HEIGHT),
    marginBottomPx: Math.round(mBottom * EXPORT_HEIGHT),
    marginLeftPx: Math.round(mLeft * EXPORT_WIDTH),
    marginRightPx: Math.round(mRight * EXPORT_WIDTH),
    marginTopPct: Math.round(mTop * 100),
    marginBottomPct: Math.round(mBottom * 100),
    marginLeftPct: Math.round(mLeft * 100),
    marginRightPct: Math.round(mRight * 100),
  };
}

function pct2(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

export function formatEditorCoordinates(
  format: EditorCoordFormat,
  boxLabel: string,
  platformName: string,
  metrics: BoxPixelMetrics,
  statusLabel: string,
): string {
  const centerXPx = metrics.xPx + Math.round(metrics.wPx / 2);
  const centerYPx = metrics.yPx + Math.round(metrics.hPx / 2);
  const anchorXPx = Math.round(metrics.wPx / 2);
  const anchorYPx = Math.round(metrics.hPx / 2);

  switch (format) {
    case 'capcut': {
      const capCutX = Math.round(((centerXPx - EXPORT_WIDTH / 2) / (EXPORT_WIDTH / 2)) * 1000);
      const capCutY = Math.round(((EXPORT_HEIGHT / 2 - centerYPx) / (EXPORT_HEIGHT / 2)) * 1000);
      const scalePct = Math.round((metrics.wPx / EXPORT_WIDTH) * 100);
      return [
        `FrameSafe ${EXPORT_WIDTH}x${EXPORT_HEIGHT} — CapCut (${platformName})`,
        `${boxLabel}: ${statusLabel}`,
        `Transform Position: X=${capCutX} Y=${capCutY} (canvas center = 0,0) | Scale≈${scalePct}%`,
        `Bounds: X=${metrics.xPx}px Y=${metrics.yPx}px W=${metrics.wPx}px H=${metrics.hPx}px`,
        `Safe Margins: T=${metrics.marginTopPx}px (${metrics.marginTopPct}%) | B=${metrics.marginBottomPx}px (${metrics.marginBottomPct}%) | L=${metrics.marginLeftPx}px (${metrics.marginLeftPct}%) | R=${metrics.marginRightPx}px (${metrics.marginRightPct}%)`,
      ].join('\n');
    }
    case 'premiere':
      return [
        `FrameSafe ${EXPORT_WIDTH}x${EXPORT_HEIGHT} — Premiere Pro (${platformName})`,
        `${boxLabel}: ${statusLabel}`,
        `Position: [${centerXPx}, ${centerYPx}] | Anchor Point: [${anchorXPx}, ${anchorYPx}]`,
        `Top-Left: [${metrics.xPx}, ${metrics.yPx}] | Size: ${metrics.wPx}x${metrics.hPx}px`,
        `Margins: T=${metrics.marginTopPx}px (${metrics.marginTopPct}%) | B=${metrics.marginBottomPx}px (${metrics.marginBottomPct}%) | L=${metrics.marginLeftPx}px (${metrics.marginLeftPct}%) | R=${metrics.marginRightPx}px (${metrics.marginRightPct}%)`,
      ].join('\n');
    case 'after_effects':
      return [
        `FrameSafe ${EXPORT_WIDTH}x${EXPORT_HEIGHT} — After Effects (${platformName})`,
        `${boxLabel}: ${statusLabel}`,
        `Layer Position: [${centerXPx}, ${centerYPx}]`,
        `Anchor Point: [${anchorXPx}, ${anchorYPx}] | Size: [${metrics.wPx}, ${metrics.hPx}]`,
        `Safe Insets (px): top=${metrics.marginTopPx}, bottom=${metrics.marginBottomPx}, left=${metrics.marginLeftPx}, right=${metrics.marginRightPx}`,
      ].join('\n');
    case 'css':
      return [
        `/* FrameSafe ${EXPORT_WIDTH}x${EXPORT_HEIGHT} — ${platformName} | ${boxLabel}: ${statusLabel} */`,
        `position: absolute;`,
        `left: ${pct2(metrics.xPx / EXPORT_WIDTH)}; /* ${metrics.xPx}px */`,
        `top: ${pct2(metrics.yPx / EXPORT_HEIGHT)}; /* ${metrics.yPx}px */`,
        `width: ${pct2(metrics.wPx / EXPORT_WIDTH)}; /* ${metrics.wPx}px */`,
        `height: ${pct2(metrics.hPx / EXPORT_HEIGHT)}; /* ${metrics.hPx}px */`,
      ].join('\n');
  }
}
