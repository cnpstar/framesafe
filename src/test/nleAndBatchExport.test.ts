import { describe, expect, it } from 'vitest';
import { buildAnonymizedProfileContribution } from '../data/communityContribution';
import { DEFAULT_PERSONALIZATION } from '../data/personalization';
import {
  generateAfterEffectsJsx,
  generateDaVinciFusionMacro,
  generateFigmaDesignTokensJson,
  generatePremiereMarkerXml,
} from '../export/nleExport';
import {
  exportBatchReportCsv,
  exportBatchReportHtml,
  type BatchAuditItem,
} from '../model/batchAuditor';
import type { PlacementTestBox } from '../model/collisionEngine';
import {
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  getProfileForMode,
  rectPixelHeight,
  rectPixelWidth,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';

function countLuaBracesBalanced(source: string): number {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth < 0) return -1;
    }
  }

  return inString ? -1 : depth;
}

const SAMPLE_BOXES: PlacementTestBox[] = [
  {
    id: 'hook-1',
    kind: 'HOOK_TITLE',
    rect: { left: 0.1, top: 0.22, right: 0.78, bottom: 0.34 },
    text: 'Wait "for" it \\ line\nbreak */',
    fontSizeScale: 1,
    hasBackdrop: true,
  },
];

function makeBatchItem(overrides: Partial<BatchAuditItem> = {}): BatchAuditItem {
  return {
    id: 'batch-1',
    fileName: 'reel_hook.mp4',
    kind: 'video',
    width: 1080,
    height: 1920,
    durationSec: 12.345,
    aspectText: '9:16',
    isVertical916: true,
    isLowRes: false,
    contrastRating: 'EXCELLENT',
    spillScore: 14,
    readinessScore: 92,
    grade: 'A+',
    status: 'pass',
    thumbnailDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    file: new File([''], 'reel_hook.mp4', { type: 'video/mp4' }),
    ...overrides,
  };
}

describe('nleExport', () => {
  it('generates After Effects ExtendScript at 4K with undo group, guide box, ref nulls, and escaped strings', () => {
    const profile = getProfileForMode(PlatformMode.TIKTOK_AD);
    const jsx = generateAfterEffectsJsx(profile, SAMPLE_BOXES, {
      width: 2160,
      height: 3840,
      brandName: 'Acme "Studio"\n*/',
      platformLabel: 'TikTok\\Ad',
    });

    expect(jsx).toContain('app.beginUndoGroup("FrameSafe Safe Zones");');
    expect(jsx).toContain('app.endUndoGroup();');
    expect(jsx).toContain('var compWidth = 2160;');
    expect(jsx).toContain('var compHeight = 3840;');
    expect(jsx).toContain('FS_Safe_Zone_Box');
    expect(jsx).toContain('FS_Ref_HOOK_TITLE_0');
    // Ensure newlines and quotes inside user metadata stay escaped inside JS string literals.
    expect(jsx).toContain(JSON.stringify('Acme "Studio"\n*/ - TikTok\\Ad (2160x3840)'));
    expect(jsx).toContain(JSON.stringify('Wait "for" it \\ line\nbreak */ (1469x461px @ [216, 845])'));
    expect(jsx).not.toContain('// Platform: TikTok\\Ad | Brand: Acme "Studio"\n');
  });

  it('generates a balanced DaVinci Fusion MacroOperator with RectangleMask nodes and Y-up coordinate flip', () => {
    const profile = getProfileForMode(PlatformMode.INSTAGRAM_REELS);
    const macro = generateDaVinciFusionMacro(profile, {
      width: EXPORT_WIDTH,
      height: EXPORT_HEIGHT,
      platformLabel: 'Reels "Q4" \\ Test',
    });

    expect(macro).toContain('MacroOperator');
    expect(macro).toContain('RectangleMask');
    expect(countLuaBracesBalanced(macro)).toBe(0);

    const expectedSafeCy =
      Math.round((1 - (profile.safeRect.top + profile.safeRect.bottom) / 2) * 1_000_000) /
      1_000_000;
    const safeCenterMatch = /FS_SafeZoneMask = RectangleMask[\s\S]*?Center = Input \{ Value = \{ ([0-9.]+), ([0-9.]+) \}, \}/.exec(
      macro,
    );
    expect(safeCenterMatch).not.toBeNull();
    expect(Number(safeCenterMatch?.[2])).toBeCloseTo(expectedSafeCy, 5);

    const topCenterMatch = /FS_DangerTopMask = RectangleMask[\s\S]*?Center = Input \{ Value = \{ ([0-9.]+), ([0-9.]+) \}, \}/.exec(
      macro,
    );
    const bottomCenterMatch = /FS_DangerBottomMask = RectangleMask[\s\S]*?Center = Input \{ Value = \{ ([0-9.]+), ([0-9.]+) \}, \}/.exec(
      macro,
    );
    expect(Number(topCenterMatch?.[2])).toBeGreaterThan(0.5);
    expect(Number(bottomCenterMatch?.[2])).toBeLessThan(0.5);
    expect(macro).toContain('Reels \\"Q4\\" \\\\ Test');
  });

  it('generates Premiere Pro XMEML v4 markers with XML escaping and NTSC 29.97 frame math', () => {
    const profile = getProfileForMode(PlatformMode.YOUTUBE_SHORTS);
    const xml = generatePremiereMarkerXml(
      profile,
      [
        {
          timeSec: 1.5,
          name: 'Hook <script>&"1"',
          comment: "Check CTA 'overlap' <now>",
          color: '#00E5B0',
        },
        {
          timeSec: 10,
          name: 'Ten sec',
          comment: 'Mid frame',
        },
      ],
      {
        fps: 29.97,
        width: 1080,
        height: 1920,
        platformLabel: 'YT & Shorts <Pro>',
      },
    );

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<xmeml version="4">');
    expect(xml).toContain('<timebase>30</timebase>');
    expect(xml).toContain('<ntsc>TRUE</ntsc>');
    expect(xml).toContain('<marker>');
    expect(xml).toContain('<in>45</in>');
    expect(xml).toContain('<in>300</in>');
    expect(xml).not.toContain('<script>');
    expect(xml).toContain('&lt;script&gt;&amp;&quot;1&quot;');
    expect(xml).toContain('Check CTA &apos;overlap&apos; &lt;now&gt;');
    expect(xml).toContain('YT &amp; Shorts &lt;Pro&gt;');
  });

  it('generates valid Figma Design Tokens JSON with exact safeZone pixel dimensions', () => {
    const profile = getProfileForMode(PlatformMode.LINKEDIN_VERTICAL);
    const raw = generateFigmaDesignTokensJson(profile, SAMPLE_BOXES, DEFAULT_PERSONALIZATION, {
      width: 2160,
      height: 3840,
    });

    const parsed = JSON.parse(raw) as {
      canvas: { width: number; height: number };
      safeZone: { pixels: { x: number; y: number; width: number; height: number } };
      placementBoxes: Array<{ id: string }>;
    };

    expect(parsed.canvas.width).toBe(2160);
    expect(parsed.canvas.height).toBe(3840);
    expect(parsed.safeZone.pixels).toEqual({
      x: Math.round(profile.safeRect.left * 2160),
      y: Math.round(profile.safeRect.top * 3840),
      width: rectPixelWidth(profile.safeRect, 2160),
      height: rectPixelHeight(profile.safeRect, 3840),
    });
    expect(parsed.placementBoxes).toHaveLength(1);
    expect(parsed.placementBoxes[0].id).toBe('hook-1');
  });
});

describe('batchAuditor exports', () => {
  it('formats RFC-4180 CSV with proper quoting and double-quote escaping', () => {
    const items = [
      makeBatchItem({
        fileName: 'Q4, "Hero" Cut.mp4',
        durationSec: 15.2,
      }),
      makeBatchItem({
        id: 'batch-2',
        fileName: 'line1\nline2.png',
        kind: 'image',
        durationSec: undefined,
        status: 'fail',
      }),
    ];

    const csv = exportBatchReportCsv(items);
    const lines = csv.split('\r\n');
    expect(lines[0]).toContain('File Name,Type,Width,Height');
    expect(lines[1]).toContain('"Q4, ""Hero"" Cut.mp4",video,1080,1920,15.20');
    expect(csv).toContain('"line1\nline2.png",image,1080,1920,,');
  });

  it('XSS-escapes script payloads in HTML batch report and blocks unsafe thumbnail URLs', () => {
    const xss = '<script>alert("xss")</script>';
    const html = exportBatchReportHtml(
      [
        makeBatchItem({
          fileName: `${xss}.mp4`,
          thumbnailDataUrl: 'javascript:alert(1)',
        }),
      ],
      `Brand ${xss}`,
      `Platform ${xss}`,
    );

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(html).not.toContain('src="javascript:');
  });
});

describe('communityContribution', () => {
  it('builds anonymized coordinate-only payloads with no media leakage and capped GitHub issue URL', () => {
    const base = getProfileForMode(PlatformMode.TIKTOK_ORGANIC);
    const chrome = Array.from({ length: 40 }, (_, i) => ({
      id: `el_${i}`,
      kind: ChromeElementKind.ACTION_CIRCLE,
      label: `Button blob:https://app.local/${i} data:image/png;base64,AAAA clip_${i}.mp4`,
      visible: true,
      rect: { left: 0.85, top: 0.1 + (i % 10) * 0.05, right: 0.95, bottom: 0.14 + (i % 10) * 0.05 },
    }));

    const modified: SafeZoneProfile = {
      ...base,
      safeRect: { ...base.safeRect, top: base.safeRect.top + 0.02 },
      topDangerBottom: base.topDangerBottom + 0.02,
      chromeElements: chrome,
    };

    const payload = buildAnonymizedProfileContribution(
      modified,
      base,
      'See blob:https://local/video-uuid and data:video/mp4;base64,XYZ /Users/alice/secret_reel.mp4 ' +
        'x'.repeat(800),
    );

    expect(payload.includesMedia).toBe(false);
    expect(payload.jsonSnippet).not.toMatch(/blob:|data:/i);
    expect(payload.summaryMarkdown).not.toMatch(/blob:|data:/i);
    expect(payload.githubIssueUrl).not.toMatch(/blob%3A|data%3A|blob:|data:/i);
    expect(payload.jsonSnippet).not.toContain('secret_reel.mp4');

    const parsedUrl = new URL(payload.githubIssueUrl);
    expect(parsedUrl.origin).toBe('https://github.com');
    expect(parsedUrl.pathname).toBe('/cnpstar/framesafe/issues/new');
    expect(payload.githubIssueUrl.length).toBeLessThan(7500);
  });
});
