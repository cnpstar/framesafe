import { describe, expect, it } from 'vitest';
import {
  applyDragWithSnap,
  applyResize,
  autoFixBoxToSafeZone,
  computeBoxPixelMetrics,
  defaultRectForBoxKind,
  evaluateBoxCollision,
  evaluateMultiPlatformCollisions,
  formatEditorCoordinates,
  type CollisionOptions,
  type PlacementTestBox,
} from '../model/collisionEngine';
import {
  analyzeImageDataRegion,
  analyzeRgb,
  contrastRatio,
  relativeLuminance,
} from '../model/contrastAnalyzer';
import { computePrePublishAudit } from '../model/prePublishAudit';
import {
  BUILT_IN_PLATFORM_MODES,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  PLATFORM_MODES,
  PlatformMode,
  getProfileForMode,
  type NormalizedRect,
} from '../model/safeZoneProfiles';

const NO_GUIDES: CollisionOptions = {
  showFeed45Guide: false,
  showGrid34Guide: false,
  showDeviceCrop: false,
};

const ALL_GUIDES: CollisionOptions = {
  showFeed45Guide: true,
  showGrid34Guide: true,
  showDeviceCrop: true,
};

function makeBox(rect: NormalizedRect, id = 'box_1', kind: PlacementTestBox['kind'] = 'HOOK_TITLE'): PlacementTestBox {
  return {
    id,
    kind,
    rect,
    text: 'Hook headline',
    fontSizeScale: 1,
    hasBackdrop: false,
  };
}

describe('collisionEngine', () => {
  it('returns safe for a box cleanly inside safeRect', () => {
    const profile = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const result = evaluateBoxCollision(
      makeBox({ left: 0.15, top: 0.25, right: 0.72, bottom: 0.45 }),
      profile,
      ALL_GUIDES,
    );
    expect(result.isSafe).toBe(true);
    expect(result.collisions).toEqual([]);
  });

  it('detects every collision type accurately', () => {
    const organic = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const paidAd = getProfileForMode(PlatformMode.TIKTOK_AD);

    expect(
      evaluateBoxCollision(makeBox({ left: 0.2, top: 0.06, right: 0.6, bottom: 0.2 }), organic, NO_GUIDES).collisions,
    ).toContain('TOP_BAR');

    expect(
      evaluateBoxCollision(makeBox({ left: 0.2, top: 0.55, right: 0.6, bottom: 0.78 }), organic, NO_GUIDES).collisions,
    ).toContain('BOTTOM_CAPTION');

    expect(
      evaluateBoxCollision(makeBox({ left: 0.2, top: 0.55, right: 0.6, bottom: 0.72 }), paidAd, NO_GUIDES).collisions,
    ).toContain('BOTTOM_CTA');

    expect(
      evaluateBoxCollision(makeBox({ left: 0.5, top: 0.48, right: 0.88, bottom: 0.6 }), organic, NO_GUIDES).collisions,
    ).toContain('RIGHT_ACTION_RAIL');

    expect(
      evaluateBoxCollision(makeBox({ left: 0.01, top: 0.3, right: 0.4, bottom: 0.4 }), organic, NO_GUIDES).collisions,
    ).toContain('LEFT_MARGIN');

    expect(
      evaluateBoxCollision(
        makeBox({ left: 0.15, top: FEED_4_5_RECT.top - 0.02, right: 0.7, bottom: 0.4 }),
        organic,
        { showFeed45Guide: true, showGrid34Guide: false, showDeviceCrop: false },
      ).collisions,
    ).toContain('FEED_4_5_CROP');

    expect(
      evaluateBoxCollision(
        makeBox({ left: 0.15, top: 0.5, right: 0.7, bottom: GRID_3_4_RECT.bottom + 0.02 }),
        organic,
        { showFeed45Guide: false, showGrid34Guide: true, showDeviceCrop: false },
      ).collisions,
    ).toContain('GRID_3_4_CROP');

    expect(
      evaluateBoxCollision(
        makeBox({
          left: DEVICE_CUTOUT_RECT.left + 0.02,
          top: DEVICE_CUTOUT_RECT.top,
          right: DEVICE_CUTOUT_RECT.right - 0.02,
          bottom: DEVICE_CUTOUT_RECT.bottom + 0.02,
        }),
        organic,
        { showFeed45Guide: false, showGrid34Guide: false, showDeviceCrop: true },
      ).collisions,
    ).toContain('DEVICE_CUTOUT');

    expect(
      evaluateBoxCollision(
        makeBox({ left: 0.03, top: 0.3, right: 0.5, bottom: 0.4 }),
        organic,
        { showFeed45Guide: false, showGrid34Guide: false, showDeviceCrop: true },
      ).collisions,
    ).toContain('DEVICE_CUTOUT');
  });

  it('evaluates multi-platform collisions across boxes and profiles', () => {
    const hook = makeBox({ left: 0.15, top: 0.25, right: 0.7, bottom: 0.69 }, 'hook');
    const safeLogo = makeBox(defaultRectForBoxKind('BRAND_LOGO'), 'logo', 'BRAND_LOGO');
    const profiles = [
      getProfileForMode(PlatformMode.TIKTOK_ORGANIC),
      getProfileForMode(PlatformMode.TIKTOK_AD),
    ];

    const matrix = evaluateMultiPlatformCollisions([hook, safeLogo], profiles, NO_GUIDES);
    expect(matrix.hook[PlatformMode.TIKTOK_ORGANIC].isSafe).toBe(true);
    expect(matrix.hook[PlatformMode.TIKTOK_AD].isSafe).toBe(false);
    expect(matrix.hook[PlatformMode.TIKTOK_AD].collisions).toContain('BOTTOM_CTA');
    expect(matrix.logo[PlatformMode.TIKTOK_ORGANIC].isSafe).toBe(true);
  });

  it('auto-fixes an overflowing box to be safe across all profiles and guide combinations', () => {
    const oversized = makeBox({ left: 0, top: 0.01, right: 0.99, bottom: 0.96 }, 'oversized');
    const guideCombinations: CollisionOptions[] = [];
    for (const showFeed45Guide of [false, true]) {
      for (const showGrid34Guide of [false, true]) {
        for (const showDeviceCrop of [false, true]) {
          guideCombinations.push({ showFeed45Guide, showGrid34Guide, showDeviceCrop });
        }
      }
    }
    expect(guideCombinations).toHaveLength(8);
    expect(BUILT_IN_PLATFORM_MODES).toHaveLength(12);

    for (const mode of PLATFORM_MODES) {
      const profile = getProfileForMode(mode);
      for (const opts of guideCombinations) {
        const fixedRect = autoFixBoxToSafeZone(oversized, profile, opts);
        const fixedCheck = evaluateBoxCollision({ ...oversized, rect: fixedRect }, profile, opts);
        expect(fixedCheck.isSafe, `${mode} ${JSON.stringify(opts)}`).toBe(true);
        expect(fixedRect.left).toBeLessThan(fixedRect.right);
        expect(fixedRect.top).toBeLessThan(fixedRect.bottom);
      }
    }
  });

  it('snaps dragged boxes to horizontal/vertical center and safeRect inner edges', () => {
    const centerSnap = applyDragWithSnap({ left: 0.3, top: 0.4, right: 0.68, bottom: 0.58 }, 0.004, 0.004);
    expect(centerSnap.snappedCenterX).toBe(true);
    expect(centerSnap.snappedCenterY).toBe(true);
    expect((centerSnap.rect.left + centerSnap.rect.right) / 2).toBeCloseTo(0.5, 5);
    expect((centerSnap.rect.top + centerSnap.rect.bottom) / 2).toBeCloseTo(0.5, 5);

    const safeRect: NormalizedRect = { left: 0.05, top: 0.14, right: 0.82, bottom: 0.66 };
    const topLeftSnap = applyDragWithSnap({ left: 0.08, top: 0.17, right: 0.38, bottom: 0.3 }, -0.025, -0.025, safeRect);
    expect(topLeftSnap.snappedEdgeLeft).toBe(true);
    expect(topLeftSnap.snappedEdgeTop).toBe(true);
    expect(topLeftSnap.rect.left).toBeCloseTo(safeRect.left, 5);
    expect(topLeftSnap.rect.top).toBeCloseTo(safeRect.top, 5);

    const bottomRightSnap = applyDragWithSnap({ left: 0.48, top: 0.5, right: 0.78, bottom: 0.63 }, 0.032, 0.024, safeRect);
    expect(bottomRightSnap.snappedEdgeRight).toBe(true);
    expect(bottomRightSnap.snappedEdgeBottom).toBe(true);
    expect(bottomRightSnap.rect.right).toBeCloseTo(safeRect.right, 5);
    expect(bottomRightSnap.rect.bottom).toBeCloseTo(safeRect.bottom, 5);
  });

  it('clamps resized boxes to minimum dimensions and unit bounds', () => {
    const shrunk = applyResize({ left: 0.2, top: 0.2, right: 0.5, bottom: 0.5 }, -0.9, -0.9);
    expect(shrunk.right - shrunk.left).toBeCloseTo(0.14, 5);
    expect(shrunk.bottom - shrunk.top).toBeCloseTo(0.05, 5);

    const expanded = applyResize({ left: 0.7, top: 0.8, right: 0.9, bottom: 0.9 }, 0.5, 0.5);
    expect(expanded.right).toBe(1);
    expect(expanded.bottom).toBe(1);
  });

  it('computes pixel metrics and formats coordinates for CapCut, Premiere, After Effects, and CSS', () => {
    const profile = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const box = makeBox({ left: 0.1, top: 0.2, right: 0.6, bottom: 0.4 });
    const metrics = computeBoxPixelMetrics(box, profile);

    expect(metrics.xPx).toBe(Math.round(0.1 * EXPORT_WIDTH));
    expect(metrics.yPx).toBe(Math.round(0.2 * EXPORT_HEIGHT));
    expect(metrics.wPx).toBe(Math.round(0.5 * EXPORT_WIDTH));
    expect(metrics.hPx).toBe(Math.round(0.2 * EXPORT_HEIGHT));

    const capcut = formatEditorCoordinates('capcut', 'Hook', 'TikTok', metrics, 'SAFE');
    expect(capcut).toContain('CapCut');
    expect(capcut).toContain('Transform Position:');
    expect(capcut).toContain('Scale≈50%');

    const premiere = formatEditorCoordinates('premiere', 'Hook', 'TikTok', metrics, 'SAFE');
    expect(premiere).toContain('Premiere Pro');
    expect(premiere).toContain('Anchor Point:');

    const ae = formatEditorCoordinates('after_effects', 'Hook', 'TikTok', metrics, 'SAFE');
    expect(ae).toContain('After Effects');
    expect(ae).toContain('Layer Position:');

    const css = formatEditorCoordinates('css', 'Hook', 'TikTok', metrics, 'SAFE');
    expect(css).toContain('position: absolute;');
    expect(css).toContain('left: 10.00%;');
    expect(css).toContain('width: 50.00%;');
  });
});

describe('contrastAnalyzer', () => {
  it('computes exact WCAG 21:1 contrast for pure black and white', () => {
    expect(relativeLuminance(0, 0, 0)).toBeCloseTo(0, 6);
    expect(relativeLuminance(255, 255, 255)).toBeCloseTo(1, 6);
    expect(contrastRatio(1, 0)).toBeCloseTo(21, 5);

    const onBlack = analyzeRgb(0, 0, 0);
    expect(onBlack.whiteContrast).toBeCloseTo(21, 5);
    expect(onBlack.blackContrast).toBeCloseTo(1, 5);
    expect(onBlack.recommendedTextIsWhite).toBe(true);
    expect(onBlack.rating).toBe('EXCELLENT');

    const onWhite = analyzeRgb(255, 255, 255);
    expect(onWhite.blackContrast).toBeCloseTo(21, 5);
    expect(onWhite.whiteContrast).toBeCloseTo(1, 5);
    expect(onWhite.recommendedTextIsWhite).toBe(false);
    expect(onWhite.rating).toBe('EXCELLENT');
  });

  it('evaluates mid-grey luminance and recommends the higher-contrast text polarity', () => {
    const midGrey = analyzeRgb(120, 120, 120);
    expect(midGrey.avgLuminance).toBeGreaterThan(0.15);
    expect(midGrey.avgLuminance).toBeLessThan(0.25);
    expect(midGrey.bestContrast).toBeCloseTo(Math.max(midGrey.whiteContrast, midGrey.blackContrast), 5);
    expect(midGrey.isBusyBackground).toBe(false);
    expect(midGrey.recommendedTextIsWhite).toBe(midGrey.whiteContrast >= midGrey.blackContrast);
  });

  it('flags a high-contrast checkerboard region as busy background', () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const val = (x + y) % 2 === 0 ? 0 : 255;
        const idx = (y * w + x) * 4;
        rgba[idx] = val;
        rgba[idx + 1] = val;
        rgba[idx + 2] = val;
        rgba[idx + 3] = 255;
      }
    }

    const result = analyzeImageDataRegion(rgba, w, h, { left: 0, top: 0, right: 1, bottom: 1 });
    expect(result.avgLuminance).toBeCloseTo(0.5, 2);
    expect(result.luminanceStdDev).toBeGreaterThan(0.45);
    expect(result.isBusyBackground).toBe(true);
  });
});

describe('prePublishAudit', () => {
  it('sums check weights to 100 and assigns A+/A/B/C/D grades accurately', () => {
    const full = computePrePublishAudit({
      isVertical916: true,
      activeCollisionsOk: true,
      crossPlatformSafeOk: true,
      hook3sChecked: true,
      coverGuidesChecked: true,
      contrastOk: true,
      boxCount: 2,
    });
    expect(full.score).toBe(100);
    expect(full.grade).toBe('A+');
    expect(full.items.reduce((sum, item) => sum + item.weight, 0)).toBe(100);

    const gradeA = computePrePublishAudit({
      isVertical916: true,
      activeCollisionsOk: true,
      crossPlatformSafeOk: true,
      hook3sChecked: true,
      coverGuidesChecked: true,
      contrastOk: false,
      boxCount: 1,
    });
    expect(gradeA.score).toBe(85);
    expect(gradeA.grade).toBe('A');

    const gradeB = computePrePublishAudit({
      isVertical916: true,
      activeCollisionsOk: false,
      crossPlatformSafeOk: true,
      hook3sChecked: true,
      coverGuidesChecked: true,
      contrastOk: true,
      boxCount: 1,
    });
    expect(gradeB.score).toBe(70);
    expect(gradeB.grade).toBe('B');

    const gradeC = computePrePublishAudit({
      isVertical916: true,
      activeCollisionsOk: false,
      crossPlatformSafeOk: true,
      hook3sChecked: true,
      coverGuidesChecked: true,
      contrastOk: false,
      boxCount: 1,
    });
    expect(gradeC.score).toBe(55);
    expect(gradeC.grade).toBe('C');

    const gradeD = computePrePublishAudit({
      isVertical916: true,
      activeCollisionsOk: false,
      crossPlatformSafeOk: false,
      hook3sChecked: true,
      coverGuidesChecked: true,
      contrastOk: true,
      boxCount: 0,
    });
    expect(gradeD.score).toBe(50);
    expect(gradeD.grade).toBe('D');
  });
});
