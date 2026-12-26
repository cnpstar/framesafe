import {
  ChromeElementKind,
  PlatformMode,
  clampSafeRect,
  type CustomFramePreset,
  type NormalizedRect,
  type SafeZoneProfile,
  type UiChromeElement,
} from '../model/safeZoneProfiles';

const SHARE_HASH_PREFIX = '#fs_frame=';
const VALID_PLATFORM_MODES = new Set<string>(Object.values(PlatformMode));
const VALID_CHROME_KINDS = new Set<string>(Object.values(ChromeElementKind));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function parseNormalizedRect(raw: unknown): NormalizedRect | null {
  if (!isRecord(raw)) return null;
  const { left, top, right, bottom } = raw;
  if (
    typeof left !== 'number' ||
    typeof top !== 'number' ||
    typeof right !== 'number' ||
    typeof bottom !== 'number' ||
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(right) ||
    !Number.isFinite(bottom)
  ) {
    return null;
  }
  const l = Math.max(0, Math.min(1, left));
  const t = Math.max(0, Math.min(1, top));
  const r = Math.max(l, Math.min(1, right));
  const b = Math.max(t, Math.min(1, bottom));
  return { left: l, top: t, right: r, bottom: b };
}

function sanitizeChromeElements(raw: unknown): UiChromeElement[] {
  if (!Array.isArray(raw)) return [];
  const result: UiChromeElement[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isRecord(item)) continue;
    if (typeof item.kind !== 'string' || !VALID_CHROME_KINDS.has(item.kind)) continue;
    const rect = parseNormalizedRect(item.rect);
    if (!rect || rect.right <= rect.left || rect.bottom <= rect.top) continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `chrome_${i + 1}`;
    result.push({
      id,
      kind: item.kind as ChromeElementKind,
      label: typeof item.label === 'string' ? item.label : undefined,
      visible: typeof item.visible === 'boolean' ? item.visible : true,
      rect,
    });
  }
  return result;
}

function sanitizeCustomFramePreset(raw: unknown): CustomFramePreset | null {
  if (!isRecord(raw)) return null;
  const parsedSafeRect = parseNormalizedRect(raw.safeRect);
  if (!parsedSafeRect) return null;
  const safeRect = clampSafeRect(parsedSafeRect);
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : '';
  if (!name) return null;

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `custom_${Date.now().toString(36)}`;
  const basePlatform =
    typeof raw.basePlatform === 'string' && VALID_PLATFORM_MODES.has(raw.basePlatform)
      ? (raw.basePlatform as PlatformMode)
      : undefined;
  const rightColumnTop = Math.max(
    safeRect.top,
    Math.min(safeRect.bottom, clamp01(raw.rightColumnTop, Math.max(safeRect.top, safeRect.bottom - 0.3))),
  );
  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt
      : new Date().toISOString();

  return {
    id,
    name,
    basePlatform,
    safeRect,
    rightColumnTop,
    hasSponsoredCta: Boolean(raw.hasSponsoredCta),
    showSplit5050: Boolean(raw.showSplit5050),
    chromeElements: sanitizeChromeElements(raw.chromeElements),
    updatedAt,
  };
}

function sanitizeProfileOverride(mode: PlatformMode, raw: unknown): SafeZoneProfile | null {
  if (!isRecord(raw)) return null;
  const parsedSafeRect = parseNormalizedRect(raw.safeRect);
  if (!parsedSafeRect) return null;
  const safeRect = clampSafeRect(parsedSafeRect);
  const rightColumnTop = Math.max(
    safeRect.top,
    Math.min(safeRect.bottom, clamp01(raw.rightColumnTop, safeRect.top + 0.3)),
  );
  const confidence =
    raw.confidence === 'verified' || raw.confidence === 'estimated' || raw.confidence === 'custom'
      ? raw.confidence
      : 'custom';

  return {
    mode,
    id: typeof raw.id === 'string' ? raw.id : undefined,
    name: typeof raw.name === 'string' ? raw.name : undefined,
    slug: typeof raw.slug === 'string' && raw.slug.trim() ? raw.slug.trim() : mode.toLowerCase(),
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : '2026.12.1',
    verifiedDate:
      typeof raw.verifiedDate === 'string' ? raw.verifiedDate : new Date().toISOString().slice(0, 10),
    confidence,
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    safeRect,
    topDangerBottom: safeRect.top,
    bottomDangerTop: safeRect.bottom,
    rightDangerLeft: safeRect.right,
    rightColumnTop,
    rightColumnBottom: safeRect.bottom,
    leftMarginRight: safeRect.left,
    hasSponsoredCta: Boolean(raw.hasSponsoredCta),
    chromeElements: sanitizeChromeElements(raw.chromeElements),
    isCustomized: true,
    defaultInCommon: typeof raw.defaultInCommon === 'boolean' ? raw.defaultInCommon : undefined,
  };
}

function utf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(payload: string): string | null {
  try {
    const cleaned = payload.trim().replace(/\s+/g, '');
    if (!cleaned || !/^[A-Za-z0-9\-_]+={0,2}$/.test(cleaned)) {
      return null;
    }
    const base64 = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export function encodeFrameToShareHash(preset: CustomFramePreset): string {
  const safeRect = clampSafeRect(preset.safeRect);
  const compact: CustomFramePreset = {
    id: preset.id,
    name: preset.name,
    basePlatform: preset.basePlatform,
    safeRect,
    rightColumnTop: Math.max(safeRect.top, Math.min(safeRect.bottom, preset.rightColumnTop)),
    hasSponsoredCta: Boolean(preset.hasSponsoredCta),
    showSplit5050: Boolean(preset.showSplit5050),
    chromeElements: sanitizeChromeElements(preset.chromeElements),
    updatedAt: preset.updatedAt || new Date().toISOString(),
  };
  const json = JSON.stringify({ v: 3, p: compact });
  return `${SHARE_HASH_PREFIX}${utf8ToBase64Url(json)}`;
}

export function decodeFrameFromShareHash(hashOrString: string): CustomFramePreset | null {
  if (typeof hashOrString !== 'string') return null;
  const trimmed = hashOrString.trim();
  if (!trimmed) return null;

  let payload = trimmed;
  const hashIdx = trimmed.indexOf(SHARE_HASH_PREFIX);
  if (hashIdx >= 0) {
    payload = trimmed.slice(hashIdx + SHARE_HASH_PREFIX.length);
  } else if (trimmed.startsWith('fs_frame=')) {
    payload = trimmed.slice('fs_frame='.length);
  }

  // Strip trailing query/hash delimiters if embedded inside a URL
  payload = payload.split('&')[0].split('#')[0];

  const jsonText = base64UrlToUtf8(payload);
  if (!jsonText) return null;

  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!isRecord(parsed)) return null;
    const candidate = isRecord(parsed.p) ? parsed.p : parsed;
    return sanitizeCustomFramePreset(candidate);
  } catch {
    return null;
  }
}

export function exportFramesToJson(
  presets: CustomFramePreset[],
  overrides?: Partial<Record<PlatformMode, SafeZoneProfile>>,
): string {
  const payload = {
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    presets,
    ...(overrides ? { overrides } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function importFramesFromJson(jsonText: string): {
  presets: CustomFramePreset[];
  overrides?: Partial<Record<PlatformMode, SafeZoneProfile>>;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { presets: [], error: 'Invalid JSON syntax.' };
  }

  if (!isRecord(parsed)) {
    return { presets: [], error: 'JSON root must be an object.' };
  }

  const rawPresets = Array.isArray(parsed.presets) ? parsed.presets : null;
  const rawOverrides = isRecord(parsed.overrides) ? parsed.overrides : null;
  if (!rawPresets && !rawOverrides) {
    return { presets: [], error: 'Missing "presets" array or "overrides" object.' };
  }

  const presets: CustomFramePreset[] = [];
  if (rawPresets) {
    for (const item of rawPresets) {
      const sanitized = sanitizeCustomFramePreset(item);
      if (sanitized) presets.push(sanitized);
    }
  }

  let overrides: Partial<Record<PlatformMode, SafeZoneProfile>> | undefined;
  if (rawOverrides) {
    const next: Partial<Record<PlatformMode, SafeZoneProfile>> = {};
    let count = 0;
    for (const [key, value] of Object.entries(rawOverrides)) {
      if (!VALID_PLATFORM_MODES.has(key)) continue;
      const mode = key as PlatformMode;
      const sanitized = sanitizeProfileOverride(mode, value);
      if (sanitized) {
        next[mode] = sanitized;
        count++;
      }
    }
    if (count > 0) overrides = next;
  }

  if (presets.length === 0 && !overrides) {
    return { presets: [], error: 'No valid custom presets or overrides found in JSON.' };
  }

  return overrides ? { presets, overrides } : { presets };
}
