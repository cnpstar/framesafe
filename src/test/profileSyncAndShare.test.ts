import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_REMOTE_REGISTRY_URL,
  checkForProfileUpdates,
  compareRegistries,
  validateRegistryPayload,
} from '../data/profileSyncEngine';
import {
  decodeFrameFromShareHash,
  encodeFrameToShareHash,
  exportFramesToJson,
  importFramesFromJson,
} from '../export/shareCodec';
import {
  BUNDLED_REGISTRY,
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  applyMarginsToProfile,
  getProfileForMode,
  type CustomFramePreset,
  type SafeZoneRegistry,
} from '../model/safeZoneProfiles';

function cloneRegistry(base: SafeZoneRegistry = BUNDLED_REGISTRY): SafeZoneRegistry {
  return JSON.parse(JSON.stringify(base)) as SafeZoneRegistry;
}

describe('profileSyncEngine', () => {
  it('validates bundled v3 registry and rejects malformed payloads', () => {
    const validated = validateRegistryPayload(cloneRegistry());
    expect(validated).not.toBeNull();
    expect(validated?.schemaVersion).toBe(3);
    expect(validated?.profiles).toHaveLength(12);

    expect(validateRegistryPayload(null)).toBeNull();
    expect(validateRegistryPayload({})).toBeNull();

    const oldSchema = cloneRegistry();
    oldSchema.schemaVersion = 2;
    expect(validateRegistryPayload(oldSchema)).toBeNull();

    const emptyProfiles = cloneRegistry();
    emptyProfiles.profiles = [];
    expect(validateRegistryPayload(emptyProfiles)).toBeNull();

    const badMode = cloneRegistry();
    (badMode.profiles[0] as { mode: string }).mode = 'UNKNOWN_APP';
    expect(validateRegistryPayload(badMode)).toBeNull();

    const invertedRect = cloneRegistry();
    invertedRect.profiles[0].safeRect = { left: 0.9, top: 0.2, right: 0.2, bottom: 0.7 };
    expect(validateRegistryPayload(invertedRect)).toBeNull();
  });

  it('computes positive pixel deltas when danger zones grow inward', () => {
    const incoming = cloneRegistry();
    incoming.registryVersion = '2027.01.0';
    const target = incoming.profiles.find((p) => p.mode === PlatformMode.TIKTOK_AD)!;
    target.version = '2027.01.0';
    // Grow top danger by +24px, bottom danger by +38px, left by +11px, right by +22px.
    target.topDangerBottom = target.topDangerBottom + 24 / EXPORT_HEIGHT;
    target.bottomDangerTop = target.bottomDangerTop - 38 / EXPORT_HEIGHT;
    target.leftMarginRight = target.leftMarginRight + 11 / EXPORT_WIDTH;
    target.rightDangerLeft = target.rightDangerLeft - 22 / EXPORT_WIDTH;

    const diffs = compareRegistries(BUNDLED_REGISTRY, incoming);
    const adDiff = diffs.find((d) => d.mode === PlatformMode.TIKTOK_AD)!;
    expect(adDiff.hasChanges).toBe(true);
    expect(adDiff.topDeltaPx).toBe(24);
    expect(adDiff.bottomDeltaPx).toBe(38);
    expect(adDiff.leftDeltaPx).toBe(11);
    expect(adDiff.rightDeltaPx).toBe(22);

    const organicDiff = diffs.find((d) => d.mode === PlatformMode.TIKTOK_ORGANIC)!;
    expect(organicDiff.hasChanges).toBe(false);
    expect(organicDiff.topDeltaPx).toBe(0);
    expect(organicDiff.bottomDeltaPx).toBe(0);
  });

  it('handles update_available, up_to_date, HTTP 500, and network rejection cleanly', async () => {
    const updated = cloneRegistry();
    updated.registryVersion = '2027.01.1';
    updated.profiles[0].topDangerBottom += 10 / EXPORT_HEIGHT;

    const updateFetcher = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => updated,
    } as Response);
    const updateRes = await checkForProfileUpdates(DEFAULT_REMOTE_REGISTRY_URL, BUNDLED_REGISTRY, updateFetcher);
    expect(updateRes.status).toBe('update_available');
    expect(updateRes.remoteVersion).toBe('2027.01.1');
    expect(updateRes.diffs.some((d) => d.hasChanges)).toBe(true);

    const upToDateFetcher = vi.fn<typeof fetch>().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => cloneRegistry(),
    } as Response);
    const sameRes = await checkForProfileUpdates(DEFAULT_REMOTE_REGISTRY_URL, BUNDLED_REGISTRY, upToDateFetcher);
    expect(sameRes.status).toBe('up_to_date');
    expect(sameRes.diffs.every((d) => !d.hasChanges)).toBe(true);

    const http500Fetcher = vi.fn<typeof fetch>().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    } as Response);
    const err500 = await checkForProfileUpdates(DEFAULT_REMOTE_REGISTRY_URL, BUNDLED_REGISTRY, http500Fetcher);
    expect(err500.status).toBe('error');
    expect(err500.errorMessage).toContain('500');

    const networkFailFetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error('Network offline'));
    const netErr = await checkForProfileUpdates(DEFAULT_REMOTE_REGISTRY_URL, BUNDLED_REGISTRY, networkFailFetcher);
    expect(netErr.status).toBe('error');
    expect(netErr.errorMessage).toContain('offline');

    const emptyUrlRes = await checkForProfileUpdates('', BUNDLED_REGISTRY, upToDateFetcher);
    expect(emptyUrlRes.status).toBe('error');
  });
});

describe('shareCodec', () => {
  const samplePreset: CustomFramePreset = {
    id: 'musteri_ozel_1',
    name: 'Müşteri Şablonu — Özel',
    basePlatform: PlatformMode.TIKTOK_SHOP,
    safeRect: { left: 0.06, top: 0.14, right: 0.81, bottom: 0.62 },
    rightColumnTop: 0.39,
    hasSponsoredCta: true,
    showSplit5050: true,
    chromeElements: [
      {
        id: 'cta_1',
        kind: ChromeElementKind.CTA_BANNER,
        label: 'Şimdi Satın Al',
        visible: true,
        rect: { left: 0.06, top: 0.66, right: 0.78, bottom: 0.73 },
      },
    ],
    updatedAt: '2026-12-25T20:00:00Z',
  };

  it('round-trips Turkish UTF-8 presets through share hashes and full URLs', () => {
    const hash = encodeFrameToShareHash(samplePreset);
    expect(hash.startsWith('#fs_frame=')).toBe(true);

    const decoded = decodeFrameFromShareHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe('Müşteri Şablonu — Özel');
    expect(decoded?.id).toBe(samplePreset.id);
    expect(decoded?.basePlatform).toBe(PlatformMode.TIKTOK_SHOP);
    expect(decoded?.safeRect).toEqual(samplePreset.safeRect);
    expect(decoded?.hasSponsoredCta).toBe(true);
    expect(decoded?.showSplit5050).toBe(true);
    expect(decoded?.chromeElements[0].label).toBe('Şimdi Satın Al');

    const fromUrl = decodeFrameFromShareHash(`https://framesafe.app/${hash}`);
    expect(fromUrl?.name).toBe('Müşteri Şablonu — Özel');
  });

  it('rejects invalid or corrupted share hashes cleanly', () => {
    expect(decodeFrameFromShareHash('')).toBeNull();
    expect(decodeFrameFromShareHash('#fs_frame=!!!not-base64!!!')).toBeNull();
    expect(decodeFrameFromShareHash('#fs_frame=e30')).toBeNull(); // "{}" missing safeRect/name
    expect(decodeFrameFromShareHash('random-garbage')).toBeNull();
  });

  it('round-trips presets and platform overrides via JSON and flags malformed input', () => {
    const override = applyMarginsToProfile(getProfileForMode(PlatformMode.INSTAGRAM_REELS), {
      top: 0.16,
      bottom: 0.34,
      left: 0.06,
      right: 0.2,
      rightColumnTop: 0.44,
    });
    const json = exportFramesToJson([samplePreset], {
      [PlatformMode.INSTAGRAM_REELS]: override,
    });
    const imported = importFramesFromJson(json);

    expect(imported.error).toBeUndefined();
    expect(imported.presets).toHaveLength(1);
    expect(imported.presets[0].name).toBe('Müşteri Şablonu — Özel');
    expect(imported.overrides?.[PlatformMode.INSTAGRAM_REELS]?.isCustomized).toBe(true);
    expect(imported.overrides?.[PlatformMode.INSTAGRAM_REELS]?.safeRect.top).toBeCloseTo(0.16, 6);

    const badSyntax = importFramesFromJson('{not json');
    expect(badSyntax.error).toBeTruthy();
    expect(badSyntax.presets).toEqual([]);

    const missingRoot = importFramesFromJson('{"hello":"world"}');
    expect(missingRoot.error).toBeTruthy();

    const emptyRoot = importFramesFromJson('{"presets":[]}');
    expect(emptyRoot.error).toBeTruthy();
  });
});
