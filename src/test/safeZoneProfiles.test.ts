// @ts-expect-error -- @types/node is not installed in the web tsconfig
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ASPECT_RATIO_9_16,
  BUILT_IN_PLATFORM_MODES,
  BUNDLED_REGISTRY,
  ChromeElementKind,
  DEFAULT_COMMON_TARGETS,
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  PLATFORM_FILE_SLUGS,
  PLATFORM_MODES,
  PlatformMode,
  SAFE_ZONE_PROFILES,
  applyDeviceVariant,
  applyMarginsToProfile,
  applyRtlMirror,
  buildEffectiveProfiles,
  clampSafeRect,
  computeCommonProfile,
  customPresetToProfile,
  deriveSafeRectFromChrome,
  getProfileForMode,
  nextVisualMode,
  profileToMargins,
  rectHeight,
  rectPixelHeight,
  rectPixelWidth,
  rectWidth,
  resolutionDimensions,
  type CustomFramePreset,
  type DeviceVariant,
  type NormalizedRect,
  type UiChromeElement,
} from '../model/safeZoneProfiles';

function expectNormalizedRect(rect: NormalizedRect): void {
  expect(rect.left).toBeGreaterThanOrEqual(0);
  expect(rect.left).toBeLessThanOrEqual(1);
  expect(rect.top).toBeGreaterThanOrEqual(0);
  expect(rect.top).toBeLessThanOrEqual(1);
  expect(rect.right).toBeGreaterThanOrEqual(0);
  expect(rect.right).toBeLessThanOrEqual(1);
  expect(rect.bottom).toBeGreaterThanOrEqual(0);
  expect(rect.bottom).toBeLessThanOrEqual(1);
  expect(rect.left).toBeLessThan(rect.right);
  expect(rect.top).toBeLessThan(rect.bottom);
}

describe('safeZoneProfiles', () => {
  it('keeps web and Android registry JSON files byte-for-byte identical', () => {
    const webRegistryPath = new URL('../../public/profiles/safe-zone-registry.json', import.meta.url);
    const androidRegistryPath = new URL('../../app/src/main/assets/safe_zone_registry.json', import.meta.url);

    const webBytes = readFileSync(webRegistryPath);
    const androidBytes = readFileSync(androidRegistryPath);

    expect(webBytes.length).toBeGreaterThan(0);
    expect(webBytes.length).toBe(androidBytes.length);
    for (let i = 0; i < webBytes.length; i += 1) {
      expect(webBytes[i]).toBe(androidBytes[i]);
    }
  });

  it('exposes valid canvas constants and guide rectangles', () => {
    expect(EXPORT_WIDTH).toBe(1080);
    expect(EXPORT_HEIGHT).toBe(1920);
    expect(ASPECT_RATIO_9_16).toBeCloseTo(9 / 16, 6);
    expect(DEVICE_20_9_SIDE_MARGIN).toBeCloseTo(0.06, 6);
    expectNormalizedRect(FEED_4_5_RECT);
    expectNormalizedRect(GRID_3_4_RECT);
    expectNormalizedRect(DEVICE_CUTOUT_RECT);
    expect(rectPixelHeight(FEED_4_5_RECT)).toBe(1350);
    expect(rectPixelHeight(GRID_3_4_RECT)).toBe(1440);
  });

  it('bundles all 12 built-in platforms with valid normalized bounds and chrome elements', () => {
    expect(BUNDLED_REGISTRY.schemaVersion).toBe(3);
    expect(BUILT_IN_PLATFORM_MODES).toHaveLength(12);
    expect(PLATFORM_MODES).toHaveLength(13);
    expect(BUNDLED_REGISTRY.profiles).toHaveLength(12);

    const registryModes = BUNDLED_REGISTRY.profiles.map((p) => p.mode);
    for (const mode of BUILT_IN_PLATFORM_MODES) {
      expect(registryModes).toContain(mode);
      expect(PLATFORM_FILE_SLUGS[mode]).toBeTruthy();

      const profile = getProfileForMode(mode);
      expect(profile.mode).toBe(mode);
      expect(profile.slug).toBe(PLATFORM_FILE_SLUGS[mode]);
      expect(profile.version.length).toBeGreaterThan(0);
      expect(['verified', 'estimated', 'custom']).toContain(profile.confidence);
      expectNormalizedRect(profile.safeRect);

      expect(profile.topDangerBottom).toBeCloseTo(profile.safeRect.top, 6);
      expect(profile.bottomDangerTop).toBeCloseTo(profile.safeRect.bottom, 6);
      expect(profile.rightDangerLeft).toBeCloseTo(profile.safeRect.right, 6);
      expect(profile.leftMarginRight).toBeCloseTo(profile.safeRect.left, 6);
      expect(profile.rightColumnTop).toBeGreaterThanOrEqual(profile.safeRect.top);
      expect(profile.rightColumnTop).toBeLessThanOrEqual(profile.safeRect.bottom);
      expect(profile.rightColumnBottom).toBeCloseTo(profile.safeRect.bottom, 6);

      expect(profile.chromeElements.length).toBeGreaterThan(0);
      for (const chrome of profile.chromeElements) {
        expect(chrome.id.length).toBeGreaterThan(0);
        expect(Object.values(ChromeElementKind)).toContain(chrome.kind);
        expectNormalizedRect(chrome.rect);
      }
    }
  });

  it('matches TikTok Ad 240px/660px and Instagram Reels 14%/672px reference calibrations', () => {
    const tiktokAd = getProfileForMode(PlatformMode.TIKTOK_AD);
    expect(Math.round(tiktokAd.topDangerBottom * EXPORT_HEIGHT)).toBe(240);
    expect(Math.round((1 - tiktokAd.bottomDangerTop) * EXPORT_HEIGHT)).toBe(660);
    expect(tiktokAd.hasSponsoredCta).toBe(true);

    const igReels = getProfileForMode(PlatformMode.INSTAGRAM_REELS);
    expect(igReels.topDangerBottom).toBeCloseTo(0.14, 5);
    expect(Math.round((1 - igReels.bottomDangerTop) * EXPORT_HEIGHT)).toBe(672);
    expect(igReels.hasSponsoredCta).toBe(false);
  });

  it('computes rect dimension and pixel helper values accurately', () => {
    const rect: NormalizedRect = { left: 0.1, top: 0.2, right: 0.6, bottom: 0.7 };
    expect(rectWidth(rect)).toBeCloseTo(0.5, 6);
    expect(rectHeight(rect)).toBeCloseTo(0.5, 6);
    expect(rectPixelWidth(rect)).toBe(540);
    expect(rectPixelHeight(rect)).toBe(960);
    expect(rectWidth({ left: 0.8, top: 0.5, right: 0.2, bottom: 0.1 })).toBe(0);
    expect(rectHeight({ left: 0.8, top: 0.5, right: 0.2, bottom: 0.1 })).toBe(0);
  });

  it('clamps invalid and undersized safe rectangles safely', () => {
    const clampedTiny = clampSafeRect({ left: 0.9, top: 0.92, right: 0.91, bottom: 0.93 });
    expectNormalizedRect(clampedTiny);
    expect(rectWidth(clampedTiny)).toBeGreaterThanOrEqual(0.2 - 1e-6);
    expect(rectHeight(clampedTiny)).toBeGreaterThanOrEqual(0.15 - 1e-6);

    const clampedNan = clampSafeRect({ left: Number.NaN, top: -1, right: 2, bottom: Number.POSITIVE_INFINITY });
    expectNormalizedRect(clampedNan);
    expect(clampedNan.top).toBe(0);
    expect(clampedNan.right).toBe(1);
  });

  it('computes dynamic common profile over custom subsets and falls back when empty', () => {
    const subset = [
      SAFE_ZONE_PROFILES[PlatformMode.TIKTOK_ORGANIC],
      SAFE_ZONE_PROFILES[PlatformMode.YOUTUBE_SHORTS],
    ];
    const commonSubset = computeCommonProfile(subset);
    expect(commonSubset.mode).toBe(PlatformMode.COMMON_ALL);
    expect(commonSubset.safeRect.left).toBeCloseTo(0.045, 5);
    expect(commonSubset.safeRect.top).toBeCloseTo(0.115, 5);
    expect(commonSubset.safeRect.right).toBeCloseTo(0.825, 5);
    expect(commonSubset.safeRect.bottom).toBeCloseTo(0.72, 5);
    expect(commonSubset.hasSponsoredCta).toBe(false);

    const strictSubset = [
      SAFE_ZONE_PROFILES[PlatformMode.TIKTOK_SHOP],
      SAFE_ZONE_PROFILES[PlatformMode.INSTAGRAM_REELS_AD],
    ];
    const commonStrict = computeCommonProfile(strictSubset);
    expect(commonStrict.safeRect.top).toBeCloseTo(0.14, 5);
    expect(commonStrict.safeRect.right).toBeCloseTo(0.815, 5);
    expect(commonStrict.safeRect.bottom).toBeCloseTo(0.605, 5);
    expect(commonStrict.hasSponsoredCta).toBe(true);

    const emptyFallback = computeCommonProfile([]);
    const expectedDefault = computeCommonProfile(DEFAULT_COMMON_TARGETS.map((m) => SAFE_ZONE_PROFILES[m]));
    expect(emptyFallback.safeRect).toEqual(expectedDefault.safeRect);
    expect(emptyFallback.rightColumnTop).toBeCloseTo(expectedDefault.rightColumnTop, 6);
  });

  it('converts between profiles and margins and keeps danger boundaries synchronized', () => {
    const base = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const margins = profileToMargins(base);
    expect(margins.top).toBeCloseTo(base.safeRect.top, 6);
    expect(margins.bottom).toBeCloseTo(1 - base.safeRect.bottom, 6);
    expect(margins.left).toBeCloseTo(base.safeRect.left, 6);
    expect(margins.right).toBeCloseTo(1 - base.safeRect.right, 6);

    const customized = applyMarginsToProfile(base, {
      top: 0.16,
      bottom: 0.32,
      left: 0.08,
      right: 0.22,
      rightColumnTop: 0.02, // should clamp up to safeRect.top
    });
    expect(customized.isCustomized).toBe(true);
    expect(customized.confidence).toBe('custom');
    expect(customized.safeRect.left).toBeCloseTo(0.08, 6);
    expect(customized.safeRect.top).toBeCloseTo(0.16, 6);
    expect(customized.safeRect.right).toBeCloseTo(0.78, 6);
    expect(customized.safeRect.bottom).toBeCloseTo(0.68, 6);
    expect(customized.topDangerBottom).toBeCloseTo(0.16, 6);
    expect(customized.bottomDangerTop).toBeCloseTo(0.68, 6);
    expect(customized.rightDangerLeft).toBeCloseTo(0.78, 6);
    expect(customized.leftMarginRight).toBeCloseTo(0.08, 6);
    expect(customized.rightColumnTop).toBeCloseTo(0.16, 6);
    expect(customized.rightColumnBottom).toBeCloseTo(0.68, 6);
  });

  it('derives safe rect tightly from visible chrome elements while ignoring hidden ones', () => {
    const fallback: NormalizedRect = { left: 0.05, top: 0.12, right: 0.84, bottom: 0.72 };
    const chrome: UiChromeElement[] = [
      {
        id: 'top',
        kind: ChromeElementKind.TOP_PILL,
        visible: true,
        rect: { left: 0.2, top: 0.04, right: 0.8, bottom: 0.1 },
      },
      {
        id: 'hidden_top',
        kind: ChromeElementKind.TOP_PILL,
        visible: false,
        rect: { left: 0.2, top: 0.05, right: 0.8, bottom: 0.28 },
      },
      {
        id: 'right_btn',
        kind: ChromeElementKind.ACTION_CIRCLE,
        visible: true,
        rect: { left: 0.84, top: 0.45, right: 0.94, bottom: 0.51 },
      },
      {
        id: 'cta',
        kind: ChromeElementKind.CTA_BANNER,
        visible: true,
        rect: { left: 0.05, top: 0.7, right: 0.8, bottom: 0.77 },
      },
    ];

    const derived = deriveSafeRectFromChrome(chrome, fallback);
    expect(derived.top).toBeCloseTo(0.115, 5);
    expect(derived.right).toBeCloseTo(0.82, 5);
    expect(derived.bottom).toBeCloseTo(0.685, 5);
    expect(derived.left).toBeCloseTo(0.05, 5);

    expect(deriveSafeRectFromChrome([], fallback)).toEqual(clampSafeRect(fallback));
    expect(deriveSafeRectFromChrome([{ ...chrome[0], visible: false }], fallback)).toEqual(
      clampSafeRect(fallback),
    );
  });

  it('maps custom presets and builds effective profiles with overrides and target subsets', () => {
    const preset: CustomFramePreset = {
      id: 'client_alpha',
      name: 'Client Alpha Reel',
      basePlatform: PlatformMode.INSTAGRAM_REELS,
      safeRect: { left: 0.07, top: 0.15, right: 0.8, bottom: 0.62 },
      rightColumnTop: 0.9, // intentionally beyond safeRect.bottom to verify clamping
      hasSponsoredCta: true,
      showSplit5050: false,
      chromeElements: [],
      updatedAt: '2026-12-25T18:30:00Z',
    };

    const customProfile = customPresetToProfile(preset);
    expect(customProfile.mode).toBe(PlatformMode.CUSTOM_PRESET);
    expect(customProfile.id).toBe('client_alpha');
    expect(customProfile.name).toBe('Client Alpha Reel');
    expect(customProfile.confidence).toBe('custom');
    expect(customProfile.isCustomized).toBe(true);
    expect(customProfile.rightColumnTop).toBeCloseTo(0.62, 6);
    expect(customProfile.version).toBe('2026-12-25');

    const overriddenTt = applyMarginsToProfile(getProfileForMode(PlatformMode.TIKTOK_ORGANIC), {
      top: 0.18,
      bottom: 0.3,
      left: 0.09,
      right: 0.25,
      rightColumnTop: 0.4,
    });
    const effective = buildEffectiveProfiles(
      BUNDLED_REGISTRY,
      {
        [PlatformMode.TIKTOK_ORGANIC]: overriddenTt,
        [PlatformMode.CUSTOM_PRESET]: customProfile,
      },
      [PlatformMode.TIKTOK_ORGANIC, PlatformMode.SNAPCHAT_SPOTLIGHT],
    );

    expect(effective[PlatformMode.TIKTOK_ORGANIC].isCustomized).toBe(true);
    expect(effective[PlatformMode.COMMON_ALL].safeRect.left).toBeCloseTo(0.09, 6);
    expect(effective[PlatformMode.COMMON_ALL].safeRect.top).toBeCloseTo(0.18, 6);
    expect(effective[PlatformMode.COMMON_ALL].safeRect.right).toBeCloseTo(0.75, 6);
    expect(effective[PlatformMode.COMMON_ALL].safeRect.bottom).toBeCloseTo(0.7, 6);
    expect(effective[PlatformMode.COMMON_ALL].confidence).toBe('custom');
    expect(effective[PlatformMode.CUSTOM_PRESET].id).toBe('client_alpha');
  });

  it('cycles OverlayVisualMode deterministically', () => {
    expect(nextVisualMode(OverlayVisualMode.STANDARD)).toBe(OverlayVisualMode.HIGH_CONTRAST);
    expect(nextVisualMode(OverlayVisualMode.HIGH_CONTRAST)).toBe(OverlayVisualMode.OUTLINE_ONLY);
    expect(nextVisualMode(OverlayVisualMode.OUTLINE_ONLY)).toBe(OverlayVisualMode.STANDARD);
  });

  it('returns exact dimensions for hd_1080 and uhd_4k export resolutions', () => {
    expect(resolutionDimensions('hd_1080')).toEqual({ width: 1080, height: 1920 });
    expect(resolutionDimensions('uhd_4k')).toEqual({ width: 2160, height: 3840 });

    const hd = resolutionDimensions('hd_1080');
    const uhd = resolutionDimensions('uhd_4k');
    const rect: NormalizedRect = { left: 0.1, top: 0.2, right: 0.6, bottom: 0.7 };
    expect(rectPixelWidth(rect, uhd.width)).toBe(rectPixelWidth(rect, hd.width) * 2);
    expect(rectPixelHeight(rect, uhd.height)).toBe(rectPixelHeight(rect, hd.height) * 2);
  });

  it('applies all 5 device variants accurately without mutating the base profile', () => {
    const base = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const originalChromeVisible = base.chromeElements.map((c) => c.visible);
    const variants: DeviceVariant[] = [
      'STANDARD_9_16',
      'IPHONE_19_5_9',
      'ANDROID_20_9',
      'EXPANDED_CAPTION',
      'CLEAN_MODE',
    ];

    for (const variant of variants) {
      const updated = applyDeviceVariant(base, variant);
      expectNormalizedRect(updated.safeRect);
      expect(updated.topDangerBottom).toBeCloseTo(updated.safeRect.top, 6);
      expect(updated.bottomDangerTop).toBeCloseTo(updated.safeRect.bottom, 6);
      expect(updated.rightDangerLeft).toBeCloseTo(updated.safeRect.right, 6);
      expect(updated.leftMarginRight).toBeCloseTo(updated.safeRect.left, 6);
      expect(updated.rightColumnBottom).toBeCloseTo(updated.safeRect.bottom, 6);
      expect(updated.rightColumnTop).toBeGreaterThanOrEqual(updated.safeRect.top);
      expect(updated.rightColumnTop).toBeLessThanOrEqual(updated.safeRect.bottom);
    }

    expect(applyDeviceVariant(base, 'STANDARD_9_16')).toBe(base);

    const iphone = applyDeviceVariant(base, 'IPHONE_19_5_9');
    expect(iphone.safeRect.left).toBeCloseTo(base.safeRect.left + 0.03, 6);
    expect(iphone.safeRect.top).toBeCloseTo(Math.max(base.safeRect.top, 0.125), 6);
    expect(iphone.safeRect.right).toBeCloseTo(base.safeRect.right - 0.03, 6);
    expect(iphone.safeRect.bottom).toBeCloseTo(Math.min(0.95, base.safeRect.bottom - 0.02), 6);

    const android = applyDeviceVariant(base, 'ANDROID_20_9');
    expect(android.safeRect.left).toBeCloseTo(base.safeRect.left + 0.045, 6);
    expect(android.safeRect.top).toBeCloseTo(base.safeRect.top, 6);
    expect(android.safeRect.right).toBeCloseTo(base.safeRect.right - 0.045, 6);
    expect(android.safeRect.bottom).toBeCloseTo(Math.min(0.95, base.safeRect.bottom - 0.015), 6);

    const expanded = applyDeviceVariant(base, 'EXPANDED_CAPTION');
    expect(expanded.safeRect.left).toBeCloseTo(base.safeRect.left, 6);
    expect(expanded.safeRect.top).toBeCloseTo(base.safeRect.top, 6);
    expect(expanded.safeRect.right).toBeCloseTo(base.safeRect.right, 6);
    expect(expanded.safeRect.bottom).toBeCloseTo(base.safeRect.bottom - 0.08, 6);
    expect(expanded.safeRect.bottom).toBeLessThan(base.safeRect.bottom);

    const clean = applyDeviceVariant(base, 'CLEAN_MODE');
    expect(clean.safeRect).toEqual({ left: 0.03, top: 0.06, right: 0.97, bottom: 0.92 });
    expect(clean.chromeElements.every((el) => el.visible === false)).toBe(true);
    expect(base.chromeElements.map((c) => c.visible)).toEqual(originalChromeVisible);
  });

  it('mirrors horizontally with symmetry and exact double-mirror involution across all 12 platforms', () => {
    for (const mode of BUILT_IN_PLATFORM_MODES) {
      const profile = getProfileForMode(mode);
      expect(applyRtlMirror(profile, false)).toBe(profile);

      const mirrored = applyRtlMirror(profile, true);
      expectNormalizedRect(mirrored.safeRect);
      expect(mirrored.safeRect.left).toBeCloseTo(1 - profile.safeRect.right, 12);
      expect(mirrored.safeRect.right).toBeCloseTo(1 - profile.safeRect.left, 12);
      expect(mirrored.safeRect.top).toBe(profile.safeRect.top);
      expect(mirrored.safeRect.bottom).toBe(profile.safeRect.bottom);
      expect(mirrored.leftMarginRight).toBeCloseTo(1 - profile.rightDangerLeft, 12);
      expect(mirrored.rightDangerLeft).toBeCloseTo(1 - profile.leftMarginRight, 12);
      expect(mirrored.chromeElements).toHaveLength(profile.chromeElements.length);

      for (let i = 0; i < profile.chromeElements.length; i += 1) {
        const orig = profile.chromeElements[i];
        const refl = mirrored.chromeElements[i];
        expect(refl.id).toBe(orig.id);
        expect(refl.kind).toBe(orig.kind);
        expect(refl.visible).toBe(orig.visible);
        expect(refl.rect.left).toBeCloseTo(1 - orig.rect.right, 12);
        expect(refl.rect.right).toBeCloseTo(1 - orig.rect.left, 12);
        expect(refl.rect.top).toBe(orig.rect.top);
        expect(refl.rect.bottom).toBe(orig.rect.bottom);
      }

      const doubleMirrored = applyRtlMirror(mirrored, true);
      expect(doubleMirrored.safeRect.left).toBeCloseTo(profile.safeRect.left, 12);
      expect(doubleMirrored.safeRect.right).toBeCloseTo(profile.safeRect.right, 12);
      expect(doubleMirrored.safeRect.top).toBe(profile.safeRect.top);
      expect(doubleMirrored.safeRect.bottom).toBe(profile.safeRect.bottom);
      expect(doubleMirrored.leftMarginRight).toBeCloseTo(profile.leftMarginRight, 12);
      expect(doubleMirrored.rightDangerLeft).toBeCloseTo(profile.rightDangerLeft, 12);

      for (let i = 0; i < profile.chromeElements.length; i += 1) {
        const orig = profile.chromeElements[i];
        const round = doubleMirrored.chromeElements[i];
        expect(round.rect.left).toBeCloseTo(orig.rect.left, 12);
        expect(round.rect.right).toBeCloseTo(orig.rect.right, 12);
        expect(round.rect.top).toBe(orig.rect.top);
        expect(round.rect.bottom).toBe(orig.rect.bottom);
      }
    }
  });
});
