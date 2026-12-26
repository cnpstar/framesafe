import { detectDefaultLocale, type AppLocale } from '../i18n/strings';
import {
  BUILT_IN_PLATFORM_MODES,
  DEFAULT_LIVE_UI_SKIN,
  OverlayVisualMode,
  PlatformMode,
  clampSafeRect,
  type CustomFramePreset,
  type DeviceVariant,
  type ExportResolution,
  type LiveUiSkinData,
  type ReframeBackdropMode,
  type SafeZoneProfile,
  type UiSkinMode,
} from '../model/safeZoneProfiles';
import { DEFAULT_REMOTE_REGISTRY_URL } from './profileSyncEngine';

export { DEFAULT_REMOTE_REGISTRY_URL };

export type StudioViewMode = 'single' | 'matrix';

const STORAGE_KEY_V3 = 'framesafe_studio_prefs_v3';
const STORAGE_KEY_V1 = 'framesafe_studio_prefs_v1';

const VALID_DEVICE_VARIANTS = new Set<DeviceVariant>([
  'STANDARD_9_16',
  'IPHONE_19_5_9',
  'ANDROID_20_9',
  'EXPANDED_CAPTION',
  'CLEAN_MODE',
]);

const VALID_UI_SKIN_MODES = new Set<UiSkinMode>(['wireframe', 'realistic']);

const VALID_REFRAME_MODES = new Set<ReframeBackdropMode>(['none', 'blur', 'obsidian', 'custom']);

const VALID_EXPORT_RESOLUTIONS = new Set<ExportResolution>(['hd_1080', 'uhd_4k']);

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export interface StudioPreferences {
  activePlatform: PlatformMode;
  activeCustomFrameId: string | null;
  customFrames: CustomFramePreset[];
  platformOverrides: Partial<Record<PlatformMode, SafeZoneProfile>>;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  showRuleOfThirds: boolean;
  showSplit5050: boolean;
  showDeviceCrop: boolean;
  showDangerHeatmap: boolean;
  showWipeSlider: boolean;
  wipeFraction: number;
  fillViewport: boolean;
  viewMode: StudioViewMode;
  autoSyncEnabled: boolean;
  remoteRegistryUrl: string;
  locale: AppLocale;
  deviceVariant: DeviceVariant;
  isRtlLayout: boolean;
  uiSkinMode: UiSkinMode;
  liveSkinData: LiveUiSkinData;
  reframeMode: ReframeBackdropMode;
  reframeColor: string;
  exportResolution: ExportResolution;
}

function getDefaultLocaleSafe(): AppLocale {
  try {
    return detectDefaultLocale();
  } catch {
    return 'en';
  }
}

function buildDefaultPreferences(): StudioPreferences {
  return {
    activePlatform: PlatformMode.TIKTOK_ORGANIC,
    activeCustomFrameId: null,
    customFrames: [],
    platformOverrides: {},
    showUiSimulation: true,
    visualMode: OverlayVisualMode.STANDARD,
    showFeed45Guide: false,
    showGrid34Guide: false,
    showCenterAxis: false,
    showRuleOfThirds: false,
    showSplit5050: false,
    showDeviceCrop: false,
    showDangerHeatmap: false,
    showWipeSlider: false,
    wipeFraction: 0.5,
    fillViewport: true,
    viewMode: 'single',
    autoSyncEnabled: true,
    remoteRegistryUrl: DEFAULT_REMOTE_REGISTRY_URL,
    locale: getDefaultLocaleSafe(),
    deviceVariant: 'STANDARD_9_16',
    isRtlLayout: false,
    uiSkinMode: 'wireframe',
    liveSkinData: { ...DEFAULT_LIVE_UI_SKIN },
    reframeMode: 'none',
    reframeColor: '#0B0C0E',
    exportResolution: 'hd_1080',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeCustomFrames(raw: unknown): CustomFramePreset[] {
  if (!Array.isArray(raw)) return [];
  const frames: CustomFramePreset[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || !item.id.trim() || typeof item.name !== 'string' || !item.name.trim()) {
      continue;
    }
    if (!isRecord(item.safeRect)) continue;
    const sr = item.safeRect;
    if (
      typeof sr.left !== 'number' ||
      typeof sr.top !== 'number' ||
      typeof sr.right !== 'number' ||
      typeof sr.bottom !== 'number'
    ) {
      continue;
    }
    const safeRect = clampSafeRect({
      left: sr.left,
      top: sr.top,
      right: sr.right,
      bottom: sr.bottom,
    });
    const basePlatform = Object.values(PlatformMode).includes(item.basePlatform as PlatformMode)
      ? (item.basePlatform as PlatformMode)
      : undefined;

    frames.push({
      id: item.id,
      name: item.name,
      basePlatform,
      safeRect,
      rightColumnTop:
        typeof item.rightColumnTop === 'number' && Number.isFinite(item.rightColumnTop)
          ? Math.max(safeRect.top, Math.min(safeRect.bottom, item.rightColumnTop))
          : (safeRect.top + safeRect.bottom) / 2,
      hasSponsoredCta: typeof item.hasSponsoredCta === 'boolean' ? item.hasSponsoredCta : false,
      showSplit5050: typeof item.showSplit5050 === 'boolean' ? item.showSplit5050 : false,
      chromeElements: Array.isArray(item.chromeElements)
        ? (item.chromeElements as CustomFramePreset['chromeElements'])
        : [],
      updatedAt:
        typeof item.updatedAt === 'string' && item.updatedAt.trim().length > 0
          ? item.updatedAt
          : new Date().toISOString(),
    });
  }
  return frames;
}

function sanitizePlatformOverrides(
  raw: unknown,
): Partial<Record<PlatformMode, SafeZoneProfile>> {
  if (!isRecord(raw)) return {};
  const overrides: Partial<Record<PlatformMode, SafeZoneProfile>> = {};
  const allowedModes = new Set<string>([...BUILT_IN_PLATFORM_MODES, PlatformMode.CUSTOM_PRESET]);

  for (const [key, value] of Object.entries(raw)) {
    if (!allowedModes.has(key) || !isRecord(value) || !isRecord(value.safeRect)) continue;
    const sr = value.safeRect;
    if (
      typeof sr.left !== 'number' ||
      typeof sr.top !== 'number' ||
      typeof sr.right !== 'number' ||
      typeof sr.bottom !== 'number'
    ) {
      continue;
    }
    const mode = key as PlatformMode;
    const safeRect = clampSafeRect({
      left: sr.left,
      top: sr.top,
      right: sr.right,
      bottom: sr.bottom,
    });
    const profile = value as unknown as SafeZoneProfile;
    const rightColumnTop =
      typeof profile.rightColumnTop === 'number' && Number.isFinite(profile.rightColumnTop)
        ? Math.max(safeRect.top, Math.min(safeRect.bottom, profile.rightColumnTop))
        : (safeRect.top + safeRect.bottom) / 2;
    overrides[mode] = {
      ...profile,
      mode,
      safeRect,
      topDangerBottom: safeRect.top,
      bottomDangerTop: safeRect.bottom,
      rightDangerLeft: safeRect.right,
      leftMarginRight: safeRect.left,
      rightColumnTop,
      rightColumnBottom: safeRect.bottom,
      chromeElements: Array.isArray(profile.chromeElements) ? profile.chromeElements : [],
      confidence: 'custom',
      isCustomized: true,
    };
  }
  return overrides;
}

function sanitizeLiveSkinData(raw: unknown, fallback: LiveUiSkinData): LiveUiSkinData {
  if (!isRecord(raw)) return { ...fallback };
  return {
    handle: typeof raw.handle === 'string' ? raw.handle.slice(0, 120) : fallback.handle,
    caption: typeof raw.caption === 'string' ? raw.caption.slice(0, 500) : fallback.caption,
    audioLabel:
      typeof raw.audioLabel === 'string' ? raw.audioLabel.slice(0, 160) : fallback.audioLabel,
    ctaText: typeof raw.ctaText === 'string' ? raw.ctaText.slice(0, 80) : fallback.ctaText,
    likesText: typeof raw.likesText === 'string' ? raw.likesText.slice(0, 32) : fallback.likesText,
    commentsText:
      typeof raw.commentsText === 'string' ? raw.commentsText.slice(0, 32) : fallback.commentsText,
    sharesText:
      typeof raw.sharesText === 'string' ? raw.sharesText.slice(0, 32) : fallback.sharesText,
  };
}

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

function parsePreferencesObject(
  parsed: Partial<StudioPreferences>,
  defaults: StudioPreferences,
): StudioPreferences {
  const activePlatform = Object.values(PlatformMode).includes(parsed.activePlatform as PlatformMode)
    ? (parsed.activePlatform as PlatformMode)
    : defaults.activePlatform;

  const visualMode = Object.values(OverlayVisualMode).includes(
    parsed.visualMode as OverlayVisualMode,
  )
    ? (parsed.visualMode as OverlayVisualMode)
    : defaults.visualMode;

  const locale: AppLocale =
    parsed.locale === 'tr' || parsed.locale === 'en' ? parsed.locale : defaults.locale;

  const customFrames = sanitizeCustomFrames(parsed.customFrames);
  const activeCustomFrameId =
    typeof parsed.activeCustomFrameId === 'string' &&
    customFrames.some((frame) => frame.id === parsed.activeCustomFrameId)
      ? parsed.activeCustomFrameId
      : null;

  const viewMode: StudioViewMode =
    parsed.viewMode === 'matrix' || parsed.viewMode === 'single'
      ? parsed.viewMode
      : defaults.viewMode;

  const wipeFraction =
    typeof parsed.wipeFraction === 'number' && Number.isFinite(parsed.wipeFraction)
      ? Math.max(0.05, Math.min(0.95, parsed.wipeFraction))
      : defaults.wipeFraction;

  const remoteRegistryUrl =
    typeof parsed.remoteRegistryUrl === 'string' && parsed.remoteRegistryUrl.trim().length > 0
      ? parsed.remoteRegistryUrl.trim()
      : defaults.remoteRegistryUrl;

  const deviceVariant: DeviceVariant = VALID_DEVICE_VARIANTS.has(
    parsed.deviceVariant as DeviceVariant,
  )
    ? (parsed.deviceVariant as DeviceVariant)
    : defaults.deviceVariant;

  const uiSkinMode: UiSkinMode = VALID_UI_SKIN_MODES.has(parsed.uiSkinMode as UiSkinMode)
    ? (parsed.uiSkinMode as UiSkinMode)
    : defaults.uiSkinMode;

  const reframeMode: ReframeBackdropMode = VALID_REFRAME_MODES.has(
    parsed.reframeMode as ReframeBackdropMode,
  )
    ? (parsed.reframeMode as ReframeBackdropMode)
    : defaults.reframeMode;

  const exportResolution: ExportResolution = VALID_EXPORT_RESOLUTIONS.has(
    parsed.exportResolution as ExportResolution,
  )
    ? (parsed.exportResolution as ExportResolution)
    : defaults.exportResolution;

  return {
    activePlatform,
    activeCustomFrameId,
    customFrames,
    platformOverrides: sanitizePlatformOverrides(parsed.platformOverrides),
    showUiSimulation:
      typeof parsed.showUiSimulation === 'boolean'
        ? parsed.showUiSimulation
        : defaults.showUiSimulation,
    visualMode,
    showFeed45Guide:
      typeof parsed.showFeed45Guide === 'boolean'
        ? parsed.showFeed45Guide
        : defaults.showFeed45Guide,
    showGrid34Guide:
      typeof parsed.showGrid34Guide === 'boolean'
        ? parsed.showGrid34Guide
        : defaults.showGrid34Guide,
    showCenterAxis:
      typeof parsed.showCenterAxis === 'boolean'
        ? parsed.showCenterAxis
        : defaults.showCenterAxis,
    showRuleOfThirds:
      typeof parsed.showRuleOfThirds === 'boolean'
        ? parsed.showRuleOfThirds
        : defaults.showRuleOfThirds,
    showSplit5050:
      typeof parsed.showSplit5050 === 'boolean' ? parsed.showSplit5050 : defaults.showSplit5050,
    showDeviceCrop:
      typeof parsed.showDeviceCrop === 'boolean' ? parsed.showDeviceCrop : defaults.showDeviceCrop,
    showDangerHeatmap:
      typeof parsed.showDangerHeatmap === 'boolean'
        ? parsed.showDangerHeatmap
        : defaults.showDangerHeatmap,
    showWipeSlider:
      typeof parsed.showWipeSlider === 'boolean' ? parsed.showWipeSlider : defaults.showWipeSlider,
    wipeFraction,
    fillViewport:
      typeof parsed.fillViewport === 'boolean' ? parsed.fillViewport : defaults.fillViewport,
    viewMode,
    autoSyncEnabled:
      typeof parsed.autoSyncEnabled === 'boolean'
        ? parsed.autoSyncEnabled
        : defaults.autoSyncEnabled,
    remoteRegistryUrl,
    locale,
    deviceVariant,
    isRtlLayout:
      typeof parsed.isRtlLayout === 'boolean' ? parsed.isRtlLayout : defaults.isRtlLayout,
    uiSkinMode,
    liveSkinData: sanitizeLiveSkinData(parsed.liveSkinData, defaults.liveSkinData),
    reframeMode,
    reframeColor: sanitizeHexColor(parsed.reframeColor, defaults.reframeColor),
    exportResolution,
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadStudioPreferences(): StudioPreferences {
  const defaults = buildDefaultPreferences();
  const storage = getStorage();
  if (!storage) return defaults;

  try {
    const rawV3 = storage.getItem(STORAGE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<StudioPreferences>;
      return parsePreferencesObject(parsed, defaults);
    }

    // Seamless migration from v1 preferences when v3 does not yet exist.
    const rawV1 = storage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<StudioPreferences>;
      const migrated = parsePreferencesObject(legacy, defaults);
      saveStudioPreferences(migrated);
      return migrated;
    }

    return defaults;
  } catch {
    return defaults;
  }
}

export function saveStudioPreferences(prefs: StudioPreferences): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_V3, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}
