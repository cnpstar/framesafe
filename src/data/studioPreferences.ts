import { detectDefaultLocale, type AppLocale } from '../i18n/strings';
import { OverlayVisualMode, PlatformMode } from '../model/safeZoneProfiles';

const STORAGE_KEY = 'framesafe_studio_prefs_v1';

export interface StudioPreferences {
  activePlatform: PlatformMode;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  fillViewport: boolean;
  locale: AppLocale;
}

const DEFAULT_PREFERENCES: StudioPreferences = {
  activePlatform: PlatformMode.TIKTOK_ORGANIC,
  showUiSimulation: true,
  visualMode: OverlayVisualMode.STANDARD,
  showFeed45Guide: false,
  showGrid34Guide: false,
  showCenterAxis: false,
  fillViewport: true,
  locale: detectDefaultLocale(),
};

export function loadStudioPreferences(): StudioPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;

    const activePlatform = Object.values(PlatformMode).includes(parsed.activePlatform as PlatformMode)
      ? (parsed.activePlatform as PlatformMode)
      : DEFAULT_PREFERENCES.activePlatform;

    const visualMode = Object.values(OverlayVisualMode).includes(parsed.visualMode as OverlayVisualMode)
      ? (parsed.visualMode as OverlayVisualMode)
      : DEFAULT_PREFERENCES.visualMode;

    const locale: AppLocale =
      parsed.locale === 'tr' || parsed.locale === 'en' ? parsed.locale : DEFAULT_PREFERENCES.locale;

    return {
      activePlatform,
      showUiSimulation: typeof parsed.showUiSimulation === 'boolean' ? parsed.showUiSimulation : true,
      visualMode,
      showFeed45Guide: typeof parsed.showFeed45Guide === 'boolean' ? parsed.showFeed45Guide : false,
      showGrid34Guide: typeof parsed.showGrid34Guide === 'boolean' ? parsed.showGrid34Guide : false,
      showCenterAxis: typeof parsed.showCenterAxis === 'boolean' ? parsed.showCenterAxis : false,
      fillViewport: typeof parsed.fillViewport === 'boolean' ? parsed.fillViewport : true,
      locale,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveStudioPreferences(prefs: StudioPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors cleanly
  }
}
