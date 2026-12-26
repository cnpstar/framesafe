import { describe, expect, it } from 'vitest';
import { DEFAULT_PERSONALIZATION } from '../data/personalization';
import type { ExportStrings } from '../export/pngExport';
import { generateSvgTemplate } from '../export/svgExport';
import { buildZipArchive } from '../export/zipBundleExport';
import {
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  OverlayVisualMode,
  PlatformMode,
  getProfileForMode,
} from '../model/safeZoneProfiles';

const MOCK_STRINGS: ExportStrings = {
  platformFull: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TikTok Organic',
    [PlatformMode.TIKTOK_AD]: 'TikTok Paid Ads',
    [PlatformMode.TIKTOK_SHOP]: 'TikTok Shop',
    [PlatformMode.INSTAGRAM_REELS]: 'Instagram Reels',
    [PlatformMode.INSTAGRAM_REELS_AD]: 'Instagram Reels Ads',
    [PlatformMode.INSTAGRAM_STORIES]: 'Instagram Stories',
    [PlatformMode.YOUTUBE_SHORTS]: 'YouTube Shorts',
    [PlatformMode.YOUTUBE_SHORTS_AD]: 'YouTube Shorts Ads',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'Snapchat Spotlight',
    [PlatformMode.FACEBOOK_REELS]: 'Facebook Reels',
    [PlatformMode.LINKEDIN_VERTICAL]: 'LinkedIn Vertical',
    [PlatformMode.X_VERTICAL]: 'X Vertical',
    [PlatformMode.COMMON_ALL]: 'All Platforms Common Safe Box',
    [PlatformMode.CUSTOM_PRESET]: 'Custom Preset',
  },
  labelSafeZoneBox: (w, h) => `SAFE ${w}x${h}px`,
  labelCommonSafeZone: (w, h) => `COMMON ${w}x${h}px`,
  labelFeed45: '4:5 FEED',
  labelGrid34: '3:4 GRID',
  labelSponsoredCta: 'SPONSORED CTA',
  labelCanvasWatermark: (platformName) => `FRAMESAFE • ${platformName}`,
};

function computeCrc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc ^= data[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

describe('svgExport', () => {
  it('generates valid SVG XML honoring custom safe accent, hatch defs, watermark, and XML escaping', () => {
    const profile = getProfileForMode(PlatformMode.TIKTOK_AD);
    const xssPayload = `<script>alert("x") & 'y'</script>`;

    const svg = generateSvgTemplate(
      {
        profile,
        showUiSimulation: true,
        visualMode: OverlayVisualMode.STANDARD,
        showFeed45Guide: true,
        showGrid34Guide: true,
        showCenterAxis: true,
        showRuleOfThirds: true,
        showSplit5050: true,
        showDeviceCrop: true,
        placementBoxes: [
          {
            id: 'hook_1',
            kind: 'HOOK_TITLE',
            rect: { left: 0.12, top: 0.24, right: 0.78, bottom: 0.34 },
            text: xssPayload,
            fontSizeScale: 1,
            hasBackdrop: true,
          },
        ],
        collisionResults: {
          hook_1: { boxId: 'hook_1', collisions: [], isSafe: true },
        },
        personalization: {
          ...DEFAULT_PERSONALIZATION,
          safeAccentColor: '#38BDF8',
          dangerTintColor: '#F97316',
          dangerPattern: 'hatch',
          watermarkEnabled: true,
          watermarkText: `Agency <A&B> "Q4" 'v3'`,
        },
      },
      MOCK_STRINGS,
      EXPORT_WIDTH,
      EXPORT_HEIGHT,
    );

    expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(svg).toContain(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">`);
    expect(svg).toContain('<defs>');
    expect(svg).toContain('id="framesafe-hatch"');
    expect(svg).toContain('url(#framesafe-hatch)');
    expect(svg).toContain('#38BDF8');

    // Confirm raw special characters inside user text are XML-escaped.
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;alert(&quot;x&quot;) &amp; &apos;y&apos;&lt;/script&gt;');
    expect(svg).toContain('Agency &lt;A&amp;B&gt; &quot;Q4&quot; &apos;v3&apos;');
    expect(svg.trim().endsWith('</svg>')).toBe(true);
  });

  it('generates 4K UHD SVG templates with 2160x3840 viewBox and scaled safe-zone dimensions', () => {
    const profile = getProfileForMode(PlatformMode.INSTAGRAM_STORIES);
    const svg = generateSvgTemplate(
      {
        profile,
        showUiSimulation: false,
        visualMode: OverlayVisualMode.STANDARD,
        showFeed45Guide: false,
        showGrid34Guide: false,
        showCenterAxis: false,
        showRuleOfThirds: false,
        showSplit5050: false,
        showDeviceCrop: false,
        placementBoxes: [],
        collisionResults: {},
        personalization: DEFAULT_PERSONALIZATION,
      },
      MOCK_STRINGS,
      EXPORT_WIDTH * 2,
      EXPORT_HEIGHT * 2,
    );

    expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(svg).toContain(
      '<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="3840" viewBox="0 0 2160 3840">',
    );
    expect(svg.trim().endsWith('</svg>')).toBe(true);
  });
});

describe('zipBundleExport', () => {
  it('builds a valid STORE ZIP archive with UTF-8 filenames, CRC-32 checksums, and intact bytes', () => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const entries = [
      {
        name: 'svg/tiktok_ad_1080x1920.svg',
        data: encoder.encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      },
      {
        name: 'rapor/Müşteri-Özel-Şablon.json',
        data: encoder.encode('{"name":"Müşteri — Özel","ok":true}'),
      },
    ];

    const zipBytes = buildZipArchive(entries);
    const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);

    // Local file header signature at byte 0: PK\x03\x04
    expect(view.getUint32(0, true)).toBe(0x04034b50);

    // Parse all local file entries and verify headers, filenames, payloads, and CRC-32.
    let offset = 0;
    const parsedEntries: Array<{ name: string; data: Uint8Array; crc: number; localOffset: number }> = [];
    while (offset + 4 <= zipBytes.length && view.getUint32(offset, true) === 0x04034b50) {
      const localOffset = offset;
      const flags = view.getUint16(offset + 6, true);
      const method = view.getUint16(offset + 8, true);
      const crc = view.getUint32(offset + 14, true);
      const compSize = view.getUint32(offset + 18, true);
      const uncompSize = view.getUint32(offset + 22, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);

      expect(flags & 0x0800).toBe(0x0800); // UTF-8 bit
      expect(method).toBe(0); // STORE
      expect(compSize).toBe(uncompSize);

      const nameStart = offset + 30;
      const name = decoder.decode(zipBytes.subarray(nameStart, nameStart + nameLen));
      const dataStart = nameStart + nameLen + extraLen;
      const data = zipBytes.subarray(dataStart, dataStart + compSize);

      expect(crc).toBe(computeCrc32(data));
      parsedEntries.push({ name, data, crc, localOffset });
      offset = dataStart + compSize;
    }

    expect(parsedEntries).toHaveLength(entries.length);
    for (let i = 0; i < entries.length; i += 1) {
      expect(parsedEntries[i].name).toBe(entries[i].name);
      expect(Array.from(parsedEntries[i].data)).toEqual(Array.from(entries[i].data));
    }

    // Parse Central Directory and End of Central Directory (PK\x05\x06).
    const cdStart = offset;
    for (let i = 0; i < entries.length; i += 1) {
      expect(view.getUint32(offset, true)).toBe(0x02014b50);
      const cdCrc = view.getUint32(offset + 16, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const relLocalOffset = view.getUint32(offset + 42, true);

      expect(cdCrc).toBe(parsedEntries[i].crc);
      expect(relLocalOffset).toBe(parsedEntries[i].localOffset);
      offset += 46 + nameLen + extraLen + commentLen;
    }

    const eocdOffset = offset;
    expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(eocdOffset + 8, true)).toBe(entries.length);
    expect(view.getUint16(eocdOffset + 10, true)).toBe(entries.length);
    expect(view.getUint32(eocdOffset + 12, true)).toBe(eocdOffset - cdStart);
    expect(view.getUint32(eocdOffset + 16, true)).toBe(cdStart);
    expect(eocdOffset + 22).toBe(zipBytes.length);
  });
});
