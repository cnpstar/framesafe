import {
  BUILT_IN_PLATFORM_MODES,
  DEFAULT_COMMON_TARGETS,
  type NormalizedRect,
  type PlatformMode,
} from '../model/safeZoneProfiles';

export type OverlayBracketStyle = 'viewfinder' | 'full' | 'corners' | 'crosshair';
export type OverlayLineThickness = 'thin' | 'standard' | 'bold';
export type DangerPattern = 'solid' | 'hatch';
export type UnitMode = 'px' | 'pct' | 'both';

export interface BrandKit {
  id: string;
  name: string;
  safeAccentColor: string;
  dangerTintColor: string;
  watermarkText: string;
  targetPlatforms: PlatformMode[];
  customFrameId?: string | null;
  defaultLogoBox?: NormalizedRect;
}

export interface StudioPersonalization {
  safeAccentColor: string;
  dangerTintColor: string;
  dangerOpacity: number;
  dangerPattern: DangerPattern;
  bracketStyle: OverlayBracketStyle;
  lineThickness: OverlayLineThickness;
  unitMode: UnitMode;
  watermarkEnabled: boolean;
  watermarkText: string;
  activeTargetPlatforms: PlatformMode[];
  brandKits: BrandKit[];
  activeBrandKitId: string | null;
}

export interface ColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const ACCENT_PRESETS: readonly ColorPreset[] = [
  { id: 'mint', label: 'Mint', hex: '#00E5B0' },
  { id: 'cyan', label: 'Ice Cyan', hex: '#38BDF8' },
  { id: 'lime', label: 'Neon Lime', hex: '#A3E635' },
  { id: 'amber', label: 'Amber', hex: '#FFB703' },
  { id: 'white', label: 'Pure White', hex: '#F8FAFC' },
];

export const DANGER_PRESETS: readonly ColorPreset[] = [
  { id: 'coral', label: 'Coral', hex: '#FF4D6D' },
  { id: 'crimson', label: 'Crimson', hex: '#EF4444' },
  { id: 'amber_alert', label: 'Amber Alert', hex: '#F59E0B' },
  { id: 'hot_orange', label: 'Hot Orange', hex: '#F97316' },
];

export const DEFAULT_PERSONALIZATION: StudioPersonalization = {
  safeAccentColor: '#00E5B0',
  dangerTintColor: '#FF4D6D',
  dangerOpacity: 0.28,
  dangerPattern: 'solid',
  bracketStyle: 'viewfinder',
  lineThickness: 'standard',
  unitMode: 'px',
  watermarkEnabled: false,
  watermarkText: '',
  activeTargetPlatforms: [...DEFAULT_COMMON_TARGETS],
  brandKits: [],
  activeBrandKitId: null,
};

const STORAGE_KEY = 'framesafe_personalization_v1';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_BRACKET_STYLES = new Set<OverlayBracketStyle>([
  'viewfinder',
  'full',
  'corners',
  'crosshair',
]);
const VALID_LINE_THICKNESS = new Set<OverlayLineThickness>(['thin', 'standard', 'bold']);
const VALID_DANGER_PATTERNS = new Set<DangerPattern>(['solid', 'hatch']);
const VALID_UNIT_MODES = new Set<UnitMode>(['px', 'pct', 'both']);
const VALID_TARGET_MODES = new Set<string>(BUILT_IN_PLATFORM_MODES);

function sanitizeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value) ? value : fallback;
}

function sanitizeTargetPlatforms(raw: unknown): PlatformMode[] {
  if (!Array.isArray(raw)) return [...DEFAULT_COMMON_TARGETS];
  const unique: PlatformMode[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_TARGET_MODES.has(item)) {
      const mode = item as PlatformMode;
      if (!unique.includes(mode)) unique.push(mode);
    }
  }
  return unique.length > 0 ? unique : [...DEFAULT_COMMON_TARGETS];
}

function sanitizeLogoBox(raw: unknown): NormalizedRect | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.left === 'number' &&
    typeof r.top === 'number' &&
    typeof r.right === 'number' &&
    typeof r.bottom === 'number' &&
    Number.isFinite(r.left) &&
    Number.isFinite(r.top) &&
    Number.isFinite(r.right) &&
    Number.isFinite(r.bottom) &&
    r.left >= 0 &&
    r.top >= 0 &&
    r.right <= 1 &&
    r.bottom <= 1 &&
    r.left < r.right &&
    r.top < r.bottom
  ) {
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }
  return undefined;
}

function sanitizeBrandKits(raw: unknown): BrandKit[] {
  if (!Array.isArray(raw)) return [];
  const kits: BrandKit[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    if (typeof item.id !== 'string' || !item.id.trim() || typeof item.name !== 'string' || !item.name.trim()) {
      continue;
    }
    kits.push({
      id: item.id,
      name: item.name,
      safeAccentColor: sanitizeHex(item.safeAccentColor, DEFAULT_PERSONALIZATION.safeAccentColor),
      dangerTintColor: sanitizeHex(item.dangerTintColor, DEFAULT_PERSONALIZATION.dangerTintColor),
      watermarkText: typeof item.watermarkText === 'string' ? item.watermarkText : '',
      targetPlatforms: sanitizeTargetPlatforms(item.targetPlatforms),
      customFrameId:
        typeof item.customFrameId === 'string' || item.customFrameId === null
          ? item.customFrameId
          : undefined,
      defaultLogoBox: sanitizeLogoBox(item.defaultLogoBox),
    });
  }
  return kits;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadPersonalization(): StudioPersonalization {
  const storage = getStorage();
  if (!storage) {
    return {
      ...DEFAULT_PERSONALIZATION,
      activeTargetPlatforms: [...DEFAULT_PERSONALIZATION.activeTargetPlatforms],
      brandKits: [],
    };
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PERSONALIZATION,
        activeTargetPlatforms: [...DEFAULT_PERSONALIZATION.activeTargetPlatforms],
        brandKits: [],
      };
    }

    const parsed = JSON.parse(raw) as Partial<StudioPersonalization>;
    const dangerOpacity =
      typeof parsed.dangerOpacity === 'number' && Number.isFinite(parsed.dangerOpacity)
        ? Math.max(0.1, Math.min(0.7, parsed.dangerOpacity))
        : DEFAULT_PERSONALIZATION.dangerOpacity;
    const dangerPattern: DangerPattern = VALID_DANGER_PATTERNS.has(parsed.dangerPattern as DangerPattern)
      ? (parsed.dangerPattern as DangerPattern)
      : DEFAULT_PERSONALIZATION.dangerPattern;
    const bracketStyle: OverlayBracketStyle = VALID_BRACKET_STYLES.has(
      parsed.bracketStyle as OverlayBracketStyle,
    )
      ? (parsed.bracketStyle as OverlayBracketStyle)
      : DEFAULT_PERSONALIZATION.bracketStyle;
    const lineThickness: OverlayLineThickness = VALID_LINE_THICKNESS.has(
      parsed.lineThickness as OverlayLineThickness,
    )
      ? (parsed.lineThickness as OverlayLineThickness)
      : DEFAULT_PERSONALIZATION.lineThickness;
    const unitMode: UnitMode = VALID_UNIT_MODES.has(parsed.unitMode as UnitMode)
      ? (parsed.unitMode as UnitMode)
      : DEFAULT_PERSONALIZATION.unitMode;
    const brandKits = sanitizeBrandKits(parsed.brandKits);
    const activeBrandKitId =
      typeof parsed.activeBrandKitId === 'string' &&
      brandKits.some((kit) => kit.id === parsed.activeBrandKitId)
        ? parsed.activeBrandKitId
        : null;

    return {
      safeAccentColor: sanitizeHex(parsed.safeAccentColor, DEFAULT_PERSONALIZATION.safeAccentColor),
      dangerTintColor: sanitizeHex(parsed.dangerTintColor, DEFAULT_PERSONALIZATION.dangerTintColor),
      dangerOpacity,
      dangerPattern,
      bracketStyle,
      lineThickness,
      unitMode,
      watermarkEnabled:
        typeof parsed.watermarkEnabled === 'boolean'
          ? parsed.watermarkEnabled
          : DEFAULT_PERSONALIZATION.watermarkEnabled,
      watermarkText:
        typeof parsed.watermarkText === 'string'
          ? parsed.watermarkText
          : DEFAULT_PERSONALIZATION.watermarkText,
      activeTargetPlatforms: sanitizeTargetPlatforms(parsed.activeTargetPlatforms),
      brandKits,
      activeBrandKitId,
    };
  } catch {
    return {
      ...DEFAULT_PERSONALIZATION,
      activeTargetPlatforms: [...DEFAULT_PERSONALIZATION.activeTargetPlatforms],
      brandKits: [],
    };
  }
}

export function savePersonalization(personalization: StudioPersonalization): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(personalization));
  } catch {
    // Ignore storage quota / private mode errors cleanly
  }
}

export function resetPersonalization(): StudioPersonalization {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors cleanly
    }
  }
  return {
    ...DEFAULT_PERSONALIZATION,
    activeTargetPlatforms: [...DEFAULT_PERSONALIZATION.activeTargetPlatforms],
    brandKits: [],
  };
}
