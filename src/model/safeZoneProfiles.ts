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
  INSTAGRAM_REELS = 'INSTAGRAM_REELS',
  YOUTUBE_SHORTS = 'YOUTUBE_SHORTS',
  COMMON_ALL = 'COMMON_ALL',
}

export const PLATFORM_MODES: PlatformMode[] = [
  PlatformMode.TIKTOK_ORGANIC,
  PlatformMode.TIKTOK_AD,
  PlatformMode.INSTAGRAM_REELS,
  PlatformMode.YOUTUBE_SHORTS,
  PlatformMode.COMMON_ALL,
];

export const PLATFORM_FILE_SLUGS: Record<PlatformMode, string> = {
  [PlatformMode.TIKTOK_ORGANIC]: 'tiktok_organic',
  [PlatformMode.TIKTOK_AD]: 'tiktok_ad',
  [PlatformMode.INSTAGRAM_REELS]: 'ig_reels',
  [PlatformMode.YOUTUBE_SHORTS]: 'yt_shorts',
  [PlatformMode.COMMON_ALL]: 'common_all',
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
  kind: ChromeElementKind;
  rect: NormalizedRect;
}

export interface SafeZoneProfile {
  mode: PlatformMode;
  safeRect: NormalizedRect;
  topDangerBottom: number;
  bottomDangerTop: number;
  rightDangerLeft: number;
  rightColumnTop: number;
  rightColumnBottom: number;
  leftMarginRight: number;
  hasSponsoredCta: boolean;
  chromeElements: UiChromeElement[];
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

const tiktokOrganic: SafeZoneProfile = {
  mode: PlatformMode.TIKTOK_ORGANIC,
  safeRect: {
    left: 0.045,
    top: 0.095,
    right: 0.835,
    bottom: 0.785,
  },
  topDangerBottom: 0.095,
  bottomDangerTop: 0.785,
  rightDangerLeft: 0.835,
  rightColumnTop: 0.44,
  rightColumnBottom: 0.785,
  leftMarginRight: 0.045,
  hasSponsoredCta: false,
  chromeElements: [
    { kind: ChromeElementKind.TOP_PILL, rect: { left: 0.26, top: 0.04, right: 0.74, bottom: 0.068 } },
    { kind: ChromeElementKind.TOP_ICON_CIRCLE, rect: { left: 0.875, top: 0.036, right: 0.945, bottom: 0.075 } },
    { kind: ChromeElementKind.AVATAR_CIRCLE, rect: { left: 0.865, top: 0.455, right: 0.955, bottom: 0.506 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.53, right: 0.948, bottom: 0.573 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.598, right: 0.948, bottom: 0.641 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.666, right: 0.948, bottom: 0.709 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.734, right: 0.948, bottom: 0.777 } },
    { kind: ChromeElementKind.AUDIO_DISC, rect: { left: 0.868, top: 0.822, right: 0.952, bottom: 0.869 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.806, right: 0.42, bottom: 0.825 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.838, right: 0.74, bottom: 0.854 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.865, right: 0.6, bottom: 0.88 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.896, right: 0.52, bottom: 0.91 } },
  ],
};

const tiktokAd: SafeZoneProfile = {
  mode: PlatformMode.TIKTOK_AD,
  safeRect: {
    left: 0.045,
    top: 0.095,
    right: 0.835,
    bottom: 0.695,
  },
  topDangerBottom: 0.095,
  bottomDangerTop: 0.695,
  rightDangerLeft: 0.835,
  rightColumnTop: 0.39,
  rightColumnBottom: 0.695,
  leftMarginRight: 0.045,
  hasSponsoredCta: true,
  chromeElements: [
    { kind: ChromeElementKind.TOP_PILL, rect: { left: 0.26, top: 0.04, right: 0.74, bottom: 0.068 } },
    { kind: ChromeElementKind.TOP_ICON_CIRCLE, rect: { left: 0.875, top: 0.036, right: 0.945, bottom: 0.075 } },
    { kind: ChromeElementKind.AVATAR_CIRCLE, rect: { left: 0.865, top: 0.405, right: 0.955, bottom: 0.456 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.48, right: 0.948, bottom: 0.523 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.548, right: 0.948, bottom: 0.591 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.872, top: 0.616, right: 0.948, bottom: 0.659 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.715, right: 0.38, bottom: 0.733 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.746, right: 0.75, bottom: 0.762 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.774, right: 0.58, bottom: 0.789 } },
    { kind: ChromeElementKind.CTA_BANNER, rect: { left: 0.045, top: 0.812, right: 0.78, bottom: 0.864 } },
    { kind: ChromeElementKind.AUDIO_DISC, rect: { left: 0.868, top: 0.815, right: 0.952, bottom: 0.862 } },
  ],
};

const instagramReels: SafeZoneProfile = {
  mode: PlatformMode.INSTAGRAM_REELS,
  safeRect: {
    left: 0.045,
    top: 0.088,
    right: 0.845,
    bottom: 0.775,
  },
  topDangerBottom: 0.088,
  bottomDangerTop: 0.775,
  rightDangerLeft: 0.845,
  rightColumnTop: 0.5,
  rightColumnBottom: 0.775,
  leftMarginRight: 0.045,
  hasSponsoredCta: false,
  chromeElements: [
    { kind: ChromeElementKind.TOP_PILL, rect: { left: 0.05, top: 0.036, right: 0.28, bottom: 0.064 } },
    { kind: ChromeElementKind.TOP_ICON_CIRCLE, rect: { left: 0.875, top: 0.034, right: 0.945, bottom: 0.073 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.878, top: 0.525, right: 0.948, bottom: 0.565 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.878, top: 0.594, right: 0.948, bottom: 0.634 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.878, top: 0.663, right: 0.948, bottom: 0.703 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.878, top: 0.732, right: 0.948, bottom: 0.772 } },
    { kind: ChromeElementKind.AUDIO_DISC, rect: { left: 0.875, top: 0.845, right: 0.948, bottom: 0.886 } },
    { kind: ChromeElementKind.AVATAR_CIRCLE, rect: { left: 0.045, top: 0.798, right: 0.12, bottom: 0.84 } },
    { kind: ChromeElementKind.SUBSCRIBE_PILL, rect: { left: 0.36, top: 0.805, right: 0.54, bottom: 0.835 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.135, top: 0.81, right: 0.34, bottom: 0.828 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.855, right: 0.74, bottom: 0.871 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.885, right: 0.48, bottom: 0.9 } },
  ],
};

const youtubeShorts: SafeZoneProfile = {
  mode: PlatformMode.YOUTUBE_SHORTS,
  safeRect: {
    left: 0.045,
    top: 0.085,
    right: 0.84,
    bottom: 0.76,
  },
  topDangerBottom: 0.085,
  bottomDangerTop: 0.76,
  rightDangerLeft: 0.84,
  rightColumnTop: 0.46,
  rightColumnBottom: 0.76,
  leftMarginRight: 0.045,
  hasSponsoredCta: false,
  chromeElements: [
    { kind: ChromeElementKind.TOP_ICON_CIRCLE, rect: { left: 0.765, top: 0.034, right: 0.835, bottom: 0.073 } },
    { kind: ChromeElementKind.TOP_ICON_CIRCLE, rect: { left: 0.875, top: 0.034, right: 0.945, bottom: 0.073 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.875, top: 0.47, right: 0.948, bottom: 0.511 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.875, top: 0.54, right: 0.948, bottom: 0.581 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.875, top: 0.61, right: 0.948, bottom: 0.651 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.875, top: 0.68, right: 0.948, bottom: 0.721 } },
    { kind: ChromeElementKind.ACTION_CIRCLE, rect: { left: 0.875, top: 0.75, right: 0.948, bottom: 0.791 } },
    { kind: ChromeElementKind.AUDIO_DISC, rect: { left: 0.872, top: 0.835, right: 0.948, bottom: 0.878 } },
    { kind: ChromeElementKind.AVATAR_CIRCLE, rect: { left: 0.045, top: 0.785, right: 0.118, bottom: 0.826 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.132, top: 0.796, right: 0.36, bottom: 0.815 } },
    { kind: ChromeElementKind.SUBSCRIBE_PILL, rect: { left: 0.38, top: 0.789, right: 0.6, bottom: 0.822 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.842, right: 0.76, bottom: 0.859 } },
    { kind: ChromeElementKind.CAPTION_LINE, rect: { left: 0.045, top: 0.874, right: 0.55, bottom: 0.89 } },
  ],
};

const individualProfiles: SafeZoneProfile[] = [
  tiktokOrganic,
  tiktokAd,
  instagramReels,
  youtubeShorts,
];

// Dynamically computed mathematical intersection of all four platform safe rectangles.
const commonLeft = Math.max(...individualProfiles.map((p) => p.safeRect.left));
const commonTop = Math.max(...individualProfiles.map((p) => p.safeRect.top));
const commonRight = Math.min(...individualProfiles.map((p) => p.safeRect.right));
const commonBottom = Math.min(...individualProfiles.map((p) => p.safeRect.bottom));
const commonRightTop = Math.min(...individualProfiles.map((p) => p.rightColumnTop));

const commonAll: SafeZoneProfile = {
  mode: PlatformMode.COMMON_ALL,
  safeRect: {
    left: commonLeft,
    top: commonTop,
    right: commonRight,
    bottom: commonBottom,
  },
  topDangerBottom: commonTop,
  bottomDangerTop: commonBottom,
  rightDangerLeft: commonRight,
  rightColumnTop: commonRightTop,
  rightColumnBottom: commonBottom,
  leftMarginRight: commonLeft,
  hasSponsoredCta: true,
  chromeElements: tiktokAd.chromeElements,
};

export const SAFE_ZONE_PROFILES: Record<PlatformMode, SafeZoneProfile> = {
  [PlatformMode.TIKTOK_ORGANIC]: tiktokOrganic,
  [PlatformMode.TIKTOK_AD]: tiktokAd,
  [PlatformMode.INSTAGRAM_REELS]: instagramReels,
  [PlatformMode.YOUTUBE_SHORTS]: youtubeShorts,
  [PlatformMode.COMMON_ALL]: commonAll,
};

export function getProfileForMode(mode: PlatformMode): SafeZoneProfile {
  return SAFE_ZONE_PROFILES[mode];
}
