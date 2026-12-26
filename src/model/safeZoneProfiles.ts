import rawBundledRegistry from '../../public/profiles/safe-zone-registry.json';

export const EXPORT_WIDTH = 1080;
export const EXPORT_HEIGHT = 1920;
export const ASPECT_RATIO_9_16 = 9 / 16;

export interface NormalizedRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function rectWidth(rect: NormalizedRect): number {
  return Math.max(0, rect.right - rect.left);
}

export function rectHeight(rect: NormalizedRect): number {
  return Math.max(0, rect.bottom - rect.top);
}

export function rectPixelWidth(rect: NormalizedRect, canvasWidth = EXPORT_WIDTH): number {
  return Math.round(rectWidth(rect) * canvasWidth);
}

export function rectPixelHeight(rect: NormalizedRect, canvasHeight = EXPORT_HEIGHT): number {
  return Math.round(rectHeight(rect) * canvasHeight);
}

export enum PlatformMode {
  TIKTOK_ORGANIC = 'TIKTOK_ORGANIC',
  TIKTOK_AD = 'TIKTOK_AD',
  TIKTOK_SHOP = 'TIKTOK_SHOP',
  INSTAGRAM_REELS = 'INSTAGRAM_REELS',
  INSTAGRAM_REELS_AD = 'INSTAGRAM_REELS_AD',
  INSTAGRAM_STORIES = 'INSTAGRAM_STORIES',
  YOUTUBE_SHORTS = 'YOUTUBE_SHORTS',
  YOUTUBE_SHORTS_AD = 'YOUTUBE_SHORTS_AD',
  SNAPCHAT_SPOTLIGHT = 'SNAPCHAT_SPOTLIGHT',
  FACEBOOK_REELS = 'FACEBOOK_REELS',
  LINKEDIN_VERTICAL = 'LINKEDIN_VERTICAL',
  X_VERTICAL = 'X_VERTICAL',
  COMMON_ALL = 'COMMON_ALL',
  CUSTOM_PRESET = 'CUSTOM_PRESET',
}

export const BUILT_IN_PLATFORM_MODES: PlatformMode[] = [
  PlatformMode.TIKTOK_ORGANIC,
  PlatformMode.TIKTOK_AD,
  PlatformMode.TIKTOK_SHOP,
  PlatformMode.INSTAGRAM_REELS,
  PlatformMode.INSTAGRAM_REELS_AD,
  PlatformMode.INSTAGRAM_STORIES,
  PlatformMode.YOUTUBE_SHORTS,
  PlatformMode.YOUTUBE_SHORTS_AD,
  PlatformMode.SNAPCHAT_SPOTLIGHT,
  PlatformMode.FACEBOOK_REELS,
  PlatformMode.LINKEDIN_VERTICAL,
  PlatformMode.X_VERTICAL,
];

export const DEFAULT_COMMON_TARGETS: PlatformMode[] = [
  PlatformMode.TIKTOK_ORGANIC,
  PlatformMode.TIKTOK_AD,
  PlatformMode.INSTAGRAM_REELS,
  PlatformMode.YOUTUBE_SHORTS,
];

export const PLATFORM_MODES: PlatformMode[] = [
  ...BUILT_IN_PLATFORM_MODES,
  PlatformMode.COMMON_ALL,
];

export const PLATFORM_FILE_SLUGS: Record<PlatformMode, string> = {
  [PlatformMode.TIKTOK_ORGANIC]: 'tiktok_organic',
  [PlatformMode.TIKTOK_AD]: 'tiktok_ad',
  [PlatformMode.TIKTOK_SHOP]: 'tiktok_shop',
  [PlatformMode.INSTAGRAM_REELS]: 'ig_reels',
  [PlatformMode.INSTAGRAM_REELS_AD]: 'ig_reels_ad',
  [PlatformMode.INSTAGRAM_STORIES]: 'ig_stories',
  [PlatformMode.YOUTUBE_SHORTS]: 'yt_shorts',
  [PlatformMode.YOUTUBE_SHORTS_AD]: 'yt_shorts_ad',
  [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'snap_spotlight',
  [PlatformMode.FACEBOOK_REELS]: 'fb_reels',
  [PlatformMode.LINKEDIN_VERTICAL]: 'linkedin_vertical',
  [PlatformMode.X_VERTICAL]: 'x_vertical',
  [PlatformMode.COMMON_ALL]: 'common_all',
  [PlatformMode.CUSTOM_PRESET]: 'custom_preset',
};

export enum OverlayVisualMode {
  STANDARD = 'STANDARD',
  HIGH_CONTRAST = 'HIGH_CONTRAST',
  OUTLINE_ONLY = 'OUTLINE_ONLY',
}

const VISUAL_MODE_ORDER: OverlayVisualMode[] = [
  OverlayVisualMode.STANDARD,
  OverlayVisualMode.HIGH_CONTRAST,
  OverlayVisualMode.OUTLINE_ONLY,
];

export function nextVisualMode(current: OverlayVisualMode): OverlayVisualMode {
  const idx = VISUAL_MODE_ORDER.indexOf(current);
  return VISUAL_MODE_ORDER[(idx + 1) % VISUAL_MODE_ORDER.length];
}

export enum ChromeElementKind {
  TOP_PILL = 'TOP_PILL',
  ACTION_CIRCLE = 'ACTION_CIRCLE',
  AVATAR_CIRCLE = 'AVATAR_CIRCLE',
  AUDIO_DISC = 'AUDIO_DISC',
  CAPTION_LINE = 'CAPTION_LINE',
  CTA_BANNER = 'CTA_BANNER',
  SUBSCRIBE_PILL = 'SUBSCRIBE_PILL',
  TOP_ICON_CIRCLE = 'TOP_ICON_CIRCLE',
}

export interface UiChromeElement {
  id: string;
  kind: ChromeElementKind;
  label?: string;
  visible?: boolean;
  rect: NormalizedRect;
}

export type ProfileConfidence = 'verified' | 'estimated' | 'custom';

export interface SafeZoneProfile {
  mode: PlatformMode;
  id?: string;
  name?: string;
  slug: string;
  version: string;
  verifiedDate: string;
  confidence: ProfileConfidence;
  notes: string;
  safeRect: NormalizedRect;
  topDangerBottom: number;
  bottomDangerTop: number;
  rightDangerLeft: number;
  rightColumnTop: number;
  rightColumnBottom: number;
  leftMarginRight: number;
  hasSponsoredCta: boolean;
  chromeElements: UiChromeElement[];
  isCustomized?: boolean;
  defaultInCommon?: boolean;
}

export interface SafeZoneRegistry {
  schemaVersion: number;
  registryVersion: string;
  updatedAt: string;
  sourceName: string;
  remoteFeedUrl: string;
  changelog: string[];
  profiles: SafeZoneProfile[];
}

export interface CustomFramePreset {
  id: string;
  name: string;
  basePlatform?: PlatformMode;
  safeRect: NormalizedRect;
  rightColumnTop: number;
  hasSponsoredCta: boolean;
  showSplit5050: boolean;
  chromeElements: UiChromeElement[];
  updatedAt: string;
}

export interface FrameEdgeMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
  rightColumnTop: number;
}

// 4:5 Feed crop centered inside 1080x1920 -> 1080x1350 (top = 285px, bottom = 1635px)
export const FEED_4_5_RECT: NormalizedRect = {
  left: 0,
  top: 285 / EXPORT_HEIGHT,
  right: 1,
  bottom: 1635 / EXPORT_HEIGHT,
};

// 3:4 Portrait Profile Grid crop centered inside 1080x1920 -> 1080x1440 (top = 240px, bottom = 1680px)
export const GRID_3_4_RECT: NormalizedRect = {
  left: 0,
  top: 240 / EXPORT_HEIGHT,
  right: 1,
  bottom: 1680 / EXPORT_HEIGHT,
};

export const DEVICE_20_9_SIDE_MARGIN = 0.06;

export const DEVICE_CUTOUT_RECT: NormalizedRect = {
  left: 0.35,
  top: 0.012,
  right: 0.65,
  bottom: 0.044,
};

const MIN_SAFE_WIDTH = 0.2;
const MIN_SAFE_HEIGHT = 0.15;

function clampUnit(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

export function clampSafeRect(rect: NormalizedRect): NormalizedRect {
  let left = clampUnit(rect.left, 0.045);
  let top = clampUnit(rect.top, 0.11);
  let right = clampUnit(rect.right, 0.83);
  let bottom = clampUnit(rect.bottom, 0.72);

  if (right - left < MIN_SAFE_WIDTH) {
    if (left + MIN_SAFE_WIDTH <= 1) {
      right = left + MIN_SAFE_WIDTH;
    } else {
      right = 1;
      left = Math.max(0, 1 - MIN_SAFE_WIDTH);
    }
  }

  if (bottom - top < MIN_SAFE_HEIGHT) {
    if (top + MIN_SAFE_HEIGHT <= 1) {
      bottom = top + MIN_SAFE_HEIGHT;
    } else {
      bottom = 1;
      top = Math.max(0, 1 - MIN_SAFE_HEIGHT);
    }
  }

  return { left, top, right, bottom };
}

export function profileToMargins(profile: SafeZoneProfile): FrameEdgeMargins {
  return {
    top: profile.safeRect.top,
    bottom: 1 - profile.safeRect.bottom,
    left: profile.safeRect.left,
    right: 1 - profile.safeRect.right,
    rightColumnTop: profile.rightColumnTop,
  };
}

export function applyMarginsToProfile(
  base: SafeZoneProfile,
  margins: FrameEdgeMargins,
): SafeZoneProfile {
  const safeRect = clampSafeRect({
    left: margins.left,
    top: margins.top,
    right: 1 - margins.right,
    bottom: 1 - margins.bottom,
  });
  const clampedRightTop = Math.max(
    safeRect.top,
    Math.min(safeRect.bottom, Number.isFinite(margins.rightColumnTop) ? margins.rightColumnTop : base.rightColumnTop),
  );

  return {
    ...base,
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    leftMarginRight: safeRect.left,
    rightColumnTop: clampedRightTop,
    rightColumnBottom: safeRect.bottom,
    confidence: 'custom',
    isCustomized: true,
  };
}

export function deriveSafeRectFromChrome(
  chromeElements: UiChromeElement[],
  fallback: NormalizedRect,
): NormalizedRect {
  const visible = chromeElements.filter((elem) => elem.visible !== false);
  if (visible.length === 0) {
    return clampSafeRect(fallback);
  }

  const PAD_V = 0.015;
  const PAD_H = 0.02;

  const baseFallback = clampSafeRect(fallback);
  const left = Math.min(Math.max(baseFallback.left, 0.03), 0.15);
  let top = 0.04;
  let right = 0.96;
  let bottom = 0.94;

  for (const elem of visible) {
    const r = elem.rect;
    switch (elem.kind) {
      case ChromeElementKind.TOP_PILL:
      case ChromeElementKind.TOP_ICON_CIRCLE:
        if (r.top < 0.35) {
          top = Math.max(top, r.bottom + PAD_V);
        }
        break;
      case ChromeElementKind.CAPTION_LINE:
      case ChromeElementKind.CTA_BANNER:
      case ChromeElementKind.SUBSCRIBE_PILL:
        if (r.bottom > 0.4) {
          bottom = Math.min(bottom, r.top - PAD_V);
        }
        break;
      case ChromeElementKind.ACTION_CIRCLE:
      case ChromeElementKind.AUDIO_DISC:
        if (r.left > 0.65) {
          right = Math.min(right, r.left - PAD_H);
        }
        break;
      case ChromeElementKind.AVATAR_CIRCLE:
        if (r.left < 0.25 && r.top > 0.55) {
          bottom = Math.min(bottom, r.top - PAD_V);
        } else if (r.left > 0.65 && r.top < 0.85) {
          right = Math.min(right, r.left - PAD_H);
        }
        break;
      default:
        break;
    }
  }

  if (right - left < MIN_SAFE_WIDTH || bottom - top < MIN_SAFE_HEIGHT) {
    return clampSafeRect(fallback);
  }

  return clampSafeRect({ left, top, right, bottom });
}

export function customPresetToProfile(preset: CustomFramePreset): SafeZoneProfile {
  const safeRect = clampSafeRect(preset.safeRect);
  const rightColumnTop = Math.max(
    safeRect.top,
    Math.min(
      safeRect.bottom,
      Number.isFinite(preset.rightColumnTop) ? preset.rightColumnTop : (safeRect.top + safeRect.bottom) / 2,
    ),
  );
  const datePart = preset.updatedAt ? preset.updatedAt.slice(0, 10) : '2026-12-25';

  return {
    mode: PlatformMode.CUSTOM_PRESET,
    id: preset.id,
    name: preset.name,
    slug: preset.id || PLATFORM_FILE_SLUGS[PlatformMode.CUSTOM_PRESET],
    version: datePart,
    verifiedDate: datePart,
    confidence: 'custom',
    notes: preset.basePlatform
      ? `Custom frame preset derived from ${preset.basePlatform}.`
      : 'Custom user-defined safe-zone frame preset.',
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    rightColumnTop,
    rightColumnBottom: safeRect.bottom,
    leftMarginRight: safeRect.left,
    hasSponsoredCta: preset.hasSponsoredCta,
    chromeElements: preset.chromeElements,
    isCustomized: true,
    defaultInCommon: false,
  };
}

function normalizeBundledRegistry(raw: typeof rawBundledRegistry): SafeZoneRegistry {
  return {
    schemaVersion: raw.schemaVersion,
    registryVersion: raw.registryVersion,
    updatedAt: raw.updatedAt,
    sourceName: raw.sourceName,
    remoteFeedUrl: raw.remoteFeedUrl,
    changelog: [...raw.changelog],
    profiles: raw.profiles.map((p) => {
      const safeRect = clampSafeRect(p.safeRect);
      const mode = p.mode as PlatformMode;
      return {
        mode,
        slug: p.slug,
        version: p.version,
        verifiedDate: p.verifiedDate,
        confidence: p.confidence as ProfileConfidence,
        defaultInCommon: p.defaultInCommon,
        notes: p.notes,
        safeRect,
        topDangerBottom: p.topDangerBottom,
        bottomDangerTop: p.bottomDangerTop,
        rightDangerLeft: p.rightDangerLeft,
        rightColumnTop: p.rightColumnTop,
        rightColumnBottom: p.rightColumnBottom,
        leftMarginRight: p.leftMarginRight,
        hasSponsoredCta: p.hasSponsoredCta,
        chromeElements: p.chromeElements.map((c) => ({
          id: c.id,
          kind: c.kind as ChromeElementKind,
          label: c.label,
          visible: c.visible,
          rect: { ...c.rect },
        })),
      };
    }),
  };
}

export const BUNDLED_REGISTRY: SafeZoneRegistry = normalizeBundledRegistry(rawBundledRegistry);

function findBundledProfile(mode: PlatformMode): SafeZoneProfile {
  const found = BUNDLED_REGISTRY.profiles.find((p) => p.mode === mode);
  if (found) return found;
  return BUNDLED_REGISTRY.profiles[0];
}

export function computeCommonProfile(profiles: SafeZoneProfile[]): SafeZoneProfile {
  const list =
    profiles.length > 0
      ? profiles
      : DEFAULT_COMMON_TARGETS.map((mode) => findBundledProfile(mode));

  const commonLeft = Math.max(...list.map((p) => p.safeRect.left));
  const commonTop = Math.max(...list.map((p) => p.safeRect.top));
  const commonRight = Math.min(...list.map((p) => p.safeRect.right));
  const commonBottom = Math.min(...list.map((p) => p.safeRect.bottom));
  const safeRect = clampSafeRect({
    left: commonLeft,
    top: commonTop,
    right: commonRight,
    bottom: commonBottom,
  });

  const commonRightTop = Math.max(
    safeRect.top,
    Math.min(safeRect.bottom, Math.min(...list.map((p) => p.rightColumnTop))),
  );

  // Pick chrome elements from the most restrictive bottom profile so CTA simulation stays visible.
  const strictest = list.reduce((acc, item) =>
    item.safeRect.bottom < acc.safeRect.bottom ? item : acc,
  );
  const hasAnyCustom = list.some((p) => p.isCustomized);

  return {
    mode: PlatformMode.COMMON_ALL,
    slug: PLATFORM_FILE_SLUGS[PlatformMode.COMMON_ALL],
    version: strictest.version,
    verifiedDate: strictest.verifiedDate,
    confidence: hasAnyCustom ? 'custom' : 'verified',
    notes: `Mathematical intersection across ${list.length} target platform${list.length === 1 ? '' : 's'}.`,
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    rightColumnTop: commonRightTop,
    rightColumnBottom: safeRect.bottom,
    leftMarginRight: safeRect.left,
    hasSponsoredCta: list.some((p) => p.hasSponsoredCta),
    chromeElements: strictest.chromeElements,
    isCustomized: hasAnyCustom,
    defaultInCommon: false,
  };
}

function normalizeOverrideProfile(mode: PlatformMode, override: SafeZoneProfile): SafeZoneProfile {
  const safeRect = clampSafeRect(override.safeRect);
  return {
    ...override,
    mode,
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    leftMarginRight: safeRect.left,
    rightColumnTop: Math.max(safeRect.top, Math.min(safeRect.bottom, override.rightColumnTop)),
    rightColumnBottom: safeRect.bottom,
    confidence: 'custom',
    isCustomized: true,
  };
}

export function buildEffectiveProfiles(
  registry: SafeZoneRegistry,
  overrides: Partial<Record<PlatformMode, SafeZoneProfile>> = {},
  activeTargetModes: PlatformMode[] = DEFAULT_COMMON_TARGETS,
): Record<PlatformMode, SafeZoneProfile> {
  const byMode = new Map<PlatformMode, SafeZoneProfile>();
  for (const profile of registry.profiles) {
    if (BUILT_IN_PLATFORM_MODES.includes(profile.mode)) {
      byMode.set(profile.mode, profile);
    }
  }

  const resolvedBuiltIns = {} as Record<PlatformMode, SafeZoneProfile>;
  for (const mode of BUILT_IN_PLATFORM_MODES) {
    const base = byMode.get(mode) ?? findBundledProfile(mode);
    const override = overrides[mode];
    resolvedBuiltIns[mode] = override ? normalizeOverrideProfile(mode, override) : base;
  }

  const validTargets = activeTargetModes.filter((m) => BUILT_IN_PLATFORM_MODES.includes(m));
  const targetModes = validTargets.length > 0 ? validTargets : DEFAULT_COMMON_TARGETS;
  const commonAll = computeCommonProfile(targetModes.map((m) => resolvedBuiltIns[m]));

  const customOverride = overrides[PlatformMode.CUSTOM_PRESET];
  const fallbackCustomBase = resolvedBuiltIns[PlatformMode.TIKTOK_ORGANIC];
  const customPreset: SafeZoneProfile = customOverride
    ? normalizeOverrideProfile(PlatformMode.CUSTOM_PRESET, customOverride)
    : {
        ...fallbackCustomBase,
        mode: PlatformMode.CUSTOM_PRESET,
        name: 'Custom Frame',
        slug: PLATFORM_FILE_SLUGS[PlatformMode.CUSTOM_PRESET],
        confidence: 'custom',
        notes: 'Custom user-defined safe-zone frame.',
        isCustomized: true,
        defaultInCommon: false,
      };

  return {
    ...resolvedBuiltIns,
    [PlatformMode.COMMON_ALL]: commonAll,
    [PlatformMode.CUSTOM_PRESET]: customPreset,
  };
}

export const SAFE_ZONE_PROFILES: Record<PlatformMode, SafeZoneProfile> =
  buildEffectiveProfiles(BUNDLED_REGISTRY);

export function getProfileForMode(mode: PlatformMode): SafeZoneProfile {
  return SAFE_ZONE_PROFILES[mode];
}

export type DeviceVariant =
  | 'STANDARD_9_16'
  | 'IPHONE_19_5_9'
  | 'ANDROID_20_9'
  | 'EXPANDED_CAPTION'
  | 'CLEAN_MODE';

export type UiSkinMode = 'wireframe' | 'realistic';

export interface LiveUiSkinData {
  handle: string;
  caption: string;
  audioLabel: string;
  ctaText: string;
  likesText: string;
  commentsText: string;
  sharesText: string;
}

export const DEFAULT_LIVE_UI_SKIN: LiveUiSkinData = {
  handle: '@creatorstudio',
  caption: 'Stop scrolling — 3 hacks to keep captions clear of every app UI button! #ugc',
  audioLabel: 'Original Audio · Studio Mix',
  ctaText: 'Shop Now',
  likesText: '124K',
  commentsText: '2,480',
  sharesText: '9.1K',
};

export type ReframeBackdropMode = 'none' | 'blur' | 'obsidian' | 'custom';

export type ExportResolution = 'hd_1080' | 'uhd_4k';

export function resolutionDimensions(res: ExportResolution): { width: number; height: number } {
  return res === 'uhd_4k'
    ? { width: EXPORT_WIDTH * 2, height: EXPORT_HEIGHT * 2 }
    : { width: EXPORT_WIDTH, height: EXPORT_HEIGHT };
}

function applySafeRectUpdate(
  profile: SafeZoneProfile,
  candidateRect: NormalizedRect,
  chromeElements?: UiChromeElement[],
): SafeZoneProfile {
  const safeRect = clampSafeRect(candidateRect);
  return {
    ...profile,
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    leftMarginRight: safeRect.left,
    rightColumnTop: Math.max(safeRect.top, Math.min(safeRect.bottom, profile.rightColumnTop)),
    rightColumnBottom: safeRect.bottom,
    ...(chromeElements ? { chromeElements } : {}),
  };
}

export function applyDeviceVariant(
  profile: SafeZoneProfile,
  variant: DeviceVariant,
): SafeZoneProfile {
  const r = profile.safeRect;
  switch (variant) {
    case 'STANDARD_9_16':
      return profile;
    case 'IPHONE_19_5_9':
      return applySafeRectUpdate(profile, {
        left: r.left + 0.03,
        top: Math.max(r.top, 0.125),
        right: r.right - 0.03,
        bottom: Math.min(0.95, r.bottom - 0.02),
      });
    case 'ANDROID_20_9':
      return applySafeRectUpdate(profile, {
        left: r.left + 0.045,
        top: r.top,
        right: r.right - 0.045,
        bottom: Math.min(0.95, r.bottom - 0.015),
      });
    case 'EXPANDED_CAPTION':
      return applySafeRectUpdate(profile, {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom - 0.08,
      });
    case 'CLEAN_MODE':
      return applySafeRectUpdate(
        profile,
        {
          left: 0.03,
          top: 0.06,
          right: 0.97,
          bottom: 0.92,
        },
        profile.chromeElements.map((elem) => ({
          ...elem,
          visible: false,
          rect: { ...elem.rect },
        })),
      );
    default:
      return profile;
  }
}

function mirrorRectHorizontal(rect: NormalizedRect): NormalizedRect {
  return {
    left: 1 - rect.right,
    top: rect.top,
    right: 1 - rect.left,
    bottom: rect.bottom,
  };
}

export function applyRtlMirror(profile: SafeZoneProfile, isRtl: boolean): SafeZoneProfile {
  if (!isRtl) return profile;
  return {
    ...profile,
    safeRect: mirrorRectHorizontal(profile.safeRect),
    leftMarginRight: 1 - profile.rightDangerLeft,
    rightDangerLeft: 1 - profile.leftMarginRight,
    chromeElements: profile.chromeElements.map((elem) => ({
      ...elem,
      rect: mirrorRectHorizontal(elem.rect),
    })),
  };
}
