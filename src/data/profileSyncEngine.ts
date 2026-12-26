import {
  BUILT_IN_PLATFORM_MODES,
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  clampSafeRect,
  type NormalizedRect,
  type ProfileConfidence,
  type SafeZoneProfile,
  type SafeZoneRegistry,
  type UiChromeElement,
} from '../model/safeZoneProfiles';

export const DEFAULT_REMOTE_REGISTRY_URL =
  'https://raw.githubusercontent.com/cnpstar/framesafe/main/public/profiles/safe-zone-registry.json';

const CACHE_STORAGE_KEY = 'framesafe_registry_cache_v3';
const FETCH_TIMEOUT_MS = 5000;

export interface ProfileEdgeDiff {
  mode: PlatformMode;
  oldVersion: string;
  newVersion: string;
  topDeltaPx: number;
  bottomDeltaPx: number;
  leftDeltaPx: number;
  rightDeltaPx: number;
  hasChanges: boolean;
}

export interface SyncCheckResult {
  status: 'up_to_date' | 'update_available' | 'error';
  currentVersion: string;
  remoteVersion?: string;
  remoteRegistry?: SafeZoneRegistry;
  diffs: ProfileEdgeDiff[];
  changelog: string[];
  checkedAt: string;
  errorMessage?: string;
}

const VALID_CONFIDENCES = new Set<ProfileConfidence>(['verified', 'estimated', 'custom']);
const VALID_CHROME_KINDS = new Set<string>(Object.values(ChromeElementKind));
const VALID_BUILT_IN_MODES = new Set<string>(BUILT_IN_PLATFORM_MODES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUnitNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
}

function validateRect(raw: unknown): NormalizedRect | null {
  if (!isRecord(raw)) return null;
  const { left, top, right, bottom } = raw;
  if (!isUnitNumber(left) || !isUnitNumber(top) || !isUnitNumber(right) || !isUnitNumber(bottom)) {
    return null;
  }
  if (left >= right || top >= bottom) return null;
  return { left, top, right, bottom };
}

function validateChromeElement(raw: unknown, index: number, slug: string): UiChromeElement | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.kind !== 'string' || !VALID_CHROME_KINDS.has(raw.kind)) return null;
  const rect = validateRect(raw.rect);
  if (!rect) return null;

  const id = typeof raw.id === 'string' && raw.id.trim().length > 0 ? raw.id : `${slug}_chrome_${index}`;
  const label = typeof raw.label === 'string' ? raw.label : undefined;
  const visible = typeof raw.visible === 'boolean' ? raw.visible : true;

  return {
    id,
    kind: raw.kind as ChromeElementKind,
    label,
    visible,
    rect,
  };
}

function validateProfile(raw: unknown, fallbackVersion: string, fallbackDate: string): SafeZoneProfile | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.mode !== 'string' || !VALID_BUILT_IN_MODES.has(raw.mode)) return null;

  const rawSafeRect = validateRect(raw.safeRect);
  if (!rawSafeRect) return null;
  const safeRect = clampSafeRect(rawSafeRect);

  const mode = raw.mode as PlatformMode;
  const slug = typeof raw.slug === 'string' && raw.slug.trim().length > 0 ? raw.slug : mode.toLowerCase();
  const version =
    typeof raw.version === 'string' && raw.version.trim().length > 0 ? raw.version : fallbackVersion;
  const verifiedDate =
    typeof raw.verifiedDate === 'string' && raw.verifiedDate.trim().length > 0
      ? raw.verifiedDate
      : fallbackDate.slice(0, 10);
  const confidence: ProfileConfidence =
    typeof raw.confidence === 'string' && VALID_CONFIDENCES.has(raw.confidence as ProfileConfidence)
      ? (raw.confidence as ProfileConfidence)
      : 'verified';
  const notes = typeof raw.notes === 'string' ? raw.notes : '';

  const topDangerBottom = isUnitNumber(raw.topDangerBottom) ? raw.topDangerBottom : safeRect.top;
  const bottomDangerTop = isUnitNumber(raw.bottomDangerTop) ? raw.bottomDangerTop : safeRect.bottom;
  const rightDangerLeft = isUnitNumber(raw.rightDangerLeft) ? raw.rightDangerLeft : safeRect.right;
  const leftMarginRight = isUnitNumber(raw.leftMarginRight) ? raw.leftMarginRight : safeRect.left;
  const rightColumnTop = isUnitNumber(raw.rightColumnTop)
    ? Math.max(0, Math.min(1, raw.rightColumnTop))
    : (safeRect.top + safeRect.bottom) / 2;
  const rightColumnBottom = isUnitNumber(raw.rightColumnBottom)
    ? Math.max(0, Math.min(1, raw.rightColumnBottom))
    : safeRect.bottom;
  const hasSponsoredCta = typeof raw.hasSponsoredCta === 'boolean' ? raw.hasSponsoredCta : false;
  const defaultInCommon = typeof raw.defaultInCommon === 'boolean' ? raw.defaultInCommon : undefined;

  if (!Array.isArray(raw.chromeElements)) return null;
  const chromeElements: UiChromeElement[] = [];
  for (let i = 0; i < raw.chromeElements.length; i += 1) {
    const validated = validateChromeElement(raw.chromeElements[i], i, slug);
    if (!validated) return null;
    chromeElements.push(validated);
  }

  return {
    mode,
    id: typeof raw.id === 'string' ? raw.id : undefined,
    name: typeof raw.name === 'string' ? raw.name : undefined,
    slug,
    version,
    verifiedDate,
    confidence,
    notes,
    safeRect,
    topDangerBottom,
    bottomDangerTop,
    rightDangerLeft,
    rightColumnTop,
    rightColumnBottom,
    leftMarginRight,
    hasSponsoredCta,
    chromeElements,
    defaultInCommon,
  };
}

export function validateRegistryPayload(raw: unknown): SafeZoneRegistry | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.schemaVersion !== 'number' || !Number.isFinite(raw.schemaVersion) || raw.schemaVersion < 3) {
    return null;
  }
  if (typeof raw.registryVersion !== 'string' || raw.registryVersion.trim().length === 0) {
    return null;
  }
  if (typeof raw.updatedAt !== 'string' || raw.updatedAt.trim().length === 0) {
    return null;
  }
  if (!Array.isArray(raw.profiles) || raw.profiles.length === 0) {
    return null;
  }

  const profiles: SafeZoneProfile[] = [];
  for (const item of raw.profiles) {
    const validated = validateProfile(item, raw.registryVersion, raw.updatedAt);
    if (!validated) return null;
    profiles.push(validated);
  }

  const changelog = Array.isArray(raw.changelog)
    ? raw.changelog.filter((entry): entry is string => typeof entry === 'string')
    : [];

  return {
    schemaVersion: raw.schemaVersion,
    registryVersion: raw.registryVersion,
    updatedAt: raw.updatedAt,
    sourceName:
      typeof raw.sourceName === 'string' && raw.sourceName.trim().length > 0
        ? raw.sourceName
        : 'FrameSafe Registry',
    remoteFeedUrl:
      typeof raw.remoteFeedUrl === 'string' && raw.remoteFeedUrl.trim().length > 0
        ? raw.remoteFeedUrl
        : DEFAULT_REMOTE_REGISTRY_URL,
    changelog,
    profiles,
  };
}

export function compareRegistries(
  current: SafeZoneRegistry,
  incoming: SafeZoneRegistry,
): ProfileEdgeDiff[] {
  const currentByMode = new Map<PlatformMode, SafeZoneProfile>();
  for (const profile of current.profiles) {
    currentByMode.set(profile.mode, profile);
  }

  return incoming.profiles.map((next) => {
    const prev = currentByMode.get(next.mode);
    if (!prev) {
      return {
        mode: next.mode,
        oldVersion: 'none',
        newVersion: next.version,
        topDeltaPx: 0,
        bottomDeltaPx: 0,
        leftDeltaPx: 0,
        rightDeltaPx: 0,
        hasChanges: true,
      };
    }

    // Positive delta means the danger zone grew inward and reduced safe canvas area.
    const topDeltaPx = Math.round((next.topDangerBottom - prev.topDangerBottom) * EXPORT_HEIGHT);
    const bottomDeltaPx = Math.round((prev.bottomDangerTop - next.bottomDangerTop) * EXPORT_HEIGHT);
    const leftDeltaPx = Math.round((next.leftMarginRight - prev.leftMarginRight) * EXPORT_WIDTH);
    const rightDeltaPx = Math.round((prev.rightDangerLeft - next.rightDangerLeft) * EXPORT_WIDTH);
    const hasChanges =
      topDeltaPx !== 0 || bottomDeltaPx !== 0 || leftDeltaPx !== 0 || rightDeltaPx !== 0;

    return {
      mode: next.mode,
      oldVersion: prev.version,
      newVersion: next.version,
      topDeltaPx,
      bottomDeltaPx,
      leftDeltaPx,
      rightDeltaPx,
      hasChanges,
    };
  });
}

export async function checkForProfileUpdates(
  remoteUrl: string,
  current: SafeZoneRegistry,
  fetcher?: typeof fetch,
): Promise<SyncCheckResult> {
  const checkedAt = new Date().toISOString();
  const activeFetcher = fetcher ?? (typeof fetch !== 'undefined' ? fetch : undefined);

  if (!remoteUrl || !remoteUrl.trim()) {
    return {
      status: 'error',
      currentVersion: current.registryVersion,
      diffs: [],
      changelog: [],
      checkedAt,
      errorMessage: 'Remote registry URL is empty.',
    };
  }

  if (!activeFetcher) {
    return {
      status: 'error',
      currentVersion: current.registryVersion,
      diffs: [],
      changelog: [],
      checkedAt,
      errorMessage: 'Fetch API is unavailable in this environment.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await activeFetcher(remoteUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: 'error',
        currentVersion: current.registryVersion,
        diffs: [],
        changelog: [],
        checkedAt,
        errorMessage: `Registry request failed with HTTP ${response.status}.`,
      };
    }

    const rawJson: unknown = await response.json();
    const validated = validateRegistryPayload(rawJson);
    if (!validated) {
      return {
        status: 'error',
        currentVersion: current.registryVersion,
        diffs: [],
        changelog: [],
        checkedAt,
        errorMessage: 'Remote registry payload failed schema validation.',
      };
    }

    const diffs = compareRegistries(current, validated);
    const hasUpdate =
      validated.registryVersion !== current.registryVersion || diffs.some((d) => d.hasChanges);

    return {
      status: hasUpdate ? 'update_available' : 'up_to_date',
      currentVersion: current.registryVersion,
      remoteVersion: validated.registryVersion,
      remoteRegistry: validated,
      diffs,
      changelog: validated.changelog,
      checkedAt,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const message = isAbort
      ? 'Registry update check timed out after 5 seconds.'
      : err instanceof Error
        ? err.message
        : 'Unable to reach remote safe-zone registry.';
    return {
      status: 'error',
      currentVersion: current.registryVersion,
      diffs: [],
      changelog: [],
      checkedAt,
      errorMessage: message,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadCachedRegistry(): SafeZoneRegistry | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    return validateRegistryPayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveCachedRegistry(registry: SafeZoneRegistry): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(registry));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export function clearCachedRegistry(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors cleanly
  }
}
