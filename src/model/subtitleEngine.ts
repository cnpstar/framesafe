import {
  evaluateBoxCollision,
  type BoxCollisionResult,
  type CollisionOptions,
  type PlacementTestBox,
} from './collisionEngine';
import {
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  type NormalizedRect,
  type PlatformMode,
  type SafeZoneProfile,
} from './safeZoneProfiles';

export interface SubtitleCue {
  id: string;
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface SubtitleStyleConfig {
  yBottomNorm: number;
  maxWidthNorm: number;
  fontSizePx: number;
  hasBackdrop: boolean;
  textColor: string;
  align: 'center' | 'left';
}

export interface SubtitleCueAudit {
  cue: SubtitleCue;
  rect: NormalizedRect;
  perPlatform: Record<string, BoxCollisionResult>;
  collidingPlatforms: PlatformMode[];
  isSafeEverywhere: boolean;
}

export interface SubtitleScanReport {
  totalCues: number;
  collidingCueCount: number;
  cueAudits: SubtitleCueAudit[];
  worstCue: SubtitleCueAudit | null;
  recommendedYBottomNorm: number;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyleConfig = {
  yBottomNorm: 0.72,
  maxWidthNorm: 0.76,
  fontSizePx: 46,
  hasBackdrop: true,
  textColor: '#FFFFFF',
  align: 'center',
};

export const SAMPLE_SRT_EN = `1
00:00:00,000 --> 00:00:02,800
Stop losing views to hidden
platform UI overlays!

2
00:00:02,800 --> 00:00:06,000
Your hook gets cropped under
the Reels caption and CTA button.

3
00:00:06,000 --> 00:00:09,200
FrameSafe scans every cue across
TikTok, Shorts, and Reels in seconds.

4
00:00:09,200 --> 00:00:12,000
Hit Auto-Lift & export clean captions.
`;

export const SAMPLE_SRT_TR = `1
00:00:00,000 --> 00:00:02,800
İzlenmelerini gizli arayüz
katmanlarına kaptırmayı bırak!

2
00:00:02,800 --> 00:00:06,000
Alt yazıların Reels açıklaması ve
TikTok reklam butonunun altında kalıyor.

3
00:00:06,000 --> 00:00:09,200
FrameSafe her satırı tüm dikey
platformlarda saniyeler içinde tarar.

4
00:00:09,200 --> 00:00:12,000
Otomatik Kaldır'a bas, güvenle paylaş.
`;

const AVG_CHAR_WIDTH_FACTOR = 0.56;
const LINE_HEIGHT_MULTIPLIER = 1.28;
const BACKDROP_VERTICAL_PAD_PX = 28;
const PLAIN_VERTICAL_PAD_PX = 12;
const BACKDROP_HORIZONTAL_PAD_PX = 28;
const PLAIN_HORIZONTAL_PAD_PX = 8;
const MIN_SUBTITLE_WIDTH = 0.14;
const EPS = 0.0005;

const TIMING_LINE_RE =
  /^\s*((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})\s*-->\s*((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})(?:\s+.*)?$/;

function clamp(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(max, Math.max(min, value));
}

function floor3(value: number): number {
  return Math.floor(value * 1000 + 1e-9) / 1000;
}

function parseTimestampSec(token: string): number | null {
  const normalized = token.trim().replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length !== 2 && parts.length !== 3) return null;

  let hours = 0;
  let minutes = 0;
  let seconds = 0;

  if (parts.length === 3) {
    hours = Number(parts[0]);
    minutes = Number(parts[1]);
    seconds = Number(parts[2]);
  } else {
    minutes = Number(parts[0]);
    seconds = Number(parts[1]);
  }

  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds) ||
    hours < 0 ||
    minutes < 0 ||
    minutes >= 60 ||
    seconds < 0 ||
    seconds >= 60
  ) {
    return null;
  }

  return hours * 3600 + minutes * 60 + seconds;
}

function stripSubtitleMarkup(text: string): string {
  return text
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function cleanCueLines(lines: string[]): string {
  const cleaned = lines
    .map((line) => stripSubtitleMarkup(line).replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
  return cleaned.join('\n');
}

export function parseSubtitleFile(raw: string): SubtitleCue[] {
  if (!raw || typeof raw !== 'string') return [];

  const normalized = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const blocks = normalized.split(/\n{2,}/);
  const parsed: Array<{ startSec: number; endSec: number; text: string; order: number }> = [];

  for (let b = 0; b < blocks.length; b++) {
    const rawLines = blocks[b].split('\n').map((line) => line.trimEnd());
    const nonEmptyLines = rawLines.filter((line) => line.trim().length > 0);
    if (nonEmptyLines.length === 0) continue;

    const firstTrimmed = nonEmptyLines[0].trim();
    if (
      /^WEBVTT(?:\s|$)/i.test(firstTrimmed) ||
      /^NOTE(?:\s|$)/i.test(firstTrimmed) ||
      /^STYLE$/i.test(firstTrimmed) ||
      /^REGION$/i.test(firstTrimmed)
    ) {
      // Handle WebVTT files where the first cue follows the WEBVTT header without a blank line.
      const inlineTimingIdx = nonEmptyLines.findIndex((line) => TIMING_LINE_RE.test(line));
      if (!/^WEBVTT(?:\s|$)/i.test(firstTrimmed) || inlineTimingIdx === -1) {
        continue;
      }
      nonEmptyLines.splice(0, inlineTimingIdx);
    }

    const timingIdx = nonEmptyLines.findIndex((line) => TIMING_LINE_RE.test(line));
    if (timingIdx === -1) continue;

    const match = TIMING_LINE_RE.exec(nonEmptyLines[timingIdx]);
    if (!match) continue;

    const startSec = parseTimestampSec(match[1]);
    const endSec = parseTimestampSec(match[2]);
    if (startSec === null || endSec === null || endSec <= startSec) continue;

    const text = cleanCueLines(nonEmptyLines.slice(timingIdx + 1));
    if (!text) continue;

    parsed.push({ startSec, endSec, text, order: b });
  }

  parsed.sort((a, b) => a.startSec - b.startSec || a.endSec - b.endSec || a.order - b.order);

  return parsed.map((item, idx) => ({
    id: `cue-${idx + 1}`,
    index: idx + 1,
    startSec: item.startSec,
    endSec: item.endSec,
    text: item.text,
  }));
}

export function getActiveSubtitleCue(cues: SubtitleCue[], timeSec: number): SubtitleCue | null {
  if (!Number.isFinite(timeSec) || cues.length === 0) return null;
  for (const cue of cues) {
    if (timeSec >= cue.startSec && timeSec < cue.endSec) {
      return cue;
    }
  }
  return null;
}

function estimateWrappedLineCount(text: string, innerWidthPx: number, fontSizePx: number): number {
  const avgCharPx = Math.max(1, fontSizePx * AVG_CHAR_WIDTH_FACTOR);
  const maxCharsPerLine = Math.max(1, Math.floor(innerWidthPx / avgCharPx));
  const paragraphs = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  let totalLines = 0;

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      totalLines += 1;
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLineLen = 0;

    for (const word of words) {
      const wordLen = word.length;
      if (currentLineLen === 0) {
        if (wordLen <= maxCharsPerLine) {
          currentLineLen = wordLen;
        } else {
          const fullLines = Math.floor(wordLen / maxCharsPerLine);
          const remainder = wordLen % maxCharsPerLine;
          totalLines += remainder === 0 ? fullLines : fullLines + 1;
          currentLineLen = 0;
        }
      } else if (currentLineLen + 1 + wordLen <= maxCharsPerLine) {
        currentLineLen += 1 + wordLen;
      } else {
        totalLines += 1;
        if (wordLen <= maxCharsPerLine) {
          currentLineLen = wordLen;
        } else {
          const fullLines = Math.floor(wordLen / maxCharsPerLine);
          const remainder = wordLen % maxCharsPerLine;
          totalLines += remainder === 0 ? fullLines - 1 : fullLines;
          currentLineLen = 0;
        }
      }
    }

    if (currentLineLen > 0) {
      totalLines += 1;
    }
  }

  return Math.max(1, totalLines);
}

export function estimateSubtitleRect(cue: SubtitleCue, style: SubtitleStyleConfig): NormalizedRect {
  const fontSizePx = clamp(Number.isFinite(style.fontSizePx) ? style.fontSizePx : 46, 12, 160);
  const widthNorm = clamp(
    Number.isFinite(style.maxWidthNorm) ? style.maxWidthNorm : DEFAULT_SUBTITLE_STYLE.maxWidthNorm,
    MIN_SUBTITLE_WIDTH,
    1,
  );
  const boxWidthPx = widthNorm * EXPORT_WIDTH;
  const padXPx = style.hasBackdrop ? BACKDROP_HORIZONTAL_PAD_PX : PLAIN_HORIZONTAL_PAD_PX;
  const innerWidthPx = Math.max(fontSizePx * 2, boxWidthPx - padXPx);

  const lineCount = estimateWrappedLineCount(cue.text, innerWidthPx, fontSizePx);
  const padYPx = style.hasBackdrop ? BACKDROP_VERTICAL_PAD_PX : PLAIN_VERTICAL_PAD_PX;
  const heightNorm = clamp((lineCount * fontSizePx * LINE_HEIGHT_MULTIPLIER + padYPx) / EXPORT_HEIGHT, 0.02, 1);

  const rawBottom = clamp(
    Number.isFinite(style.yBottomNorm) ? style.yBottomNorm : DEFAULT_SUBTITLE_STYLE.yBottomNorm,
    0,
    1,
  );
  const bottom = clamp(rawBottom, heightNorm, 1);
  const top = clamp(bottom - heightNorm, 0, bottom);

  // Center the cue container horizontally so `align` controls text justification inside the box
  // and safe-zone narrowing applies symmetrically.
  const left = clamp(0.5 - widthNorm / 2, 0, 1 - widthNorm);
  const right = clamp(left + widthNorm, left, 1);

  return { left, top, right, bottom };
}

function computeCombinedSafeBounds(
  profiles: SafeZoneProfile[],
  collisionOpts: CollisionOptions,
): NormalizedRect {
  let allowedLeft = 0;
  let allowedTop = 0;
  let allowedRight = 1;
  let allowedBottom = 1;

  for (const profile of profiles) {
    allowedLeft = Math.max(allowedLeft, profile.safeRect.left, profile.leftMarginRight);
    allowedTop = Math.max(allowedTop, profile.safeRect.top, profile.topDangerBottom);
    allowedRight = Math.min(allowedRight, profile.safeRect.right, profile.rightDangerLeft);
    allowedBottom = Math.min(allowedBottom, profile.safeRect.bottom, profile.bottomDangerTop);
  }

  if (collisionOpts.showFeed45Guide) {
    allowedTop = Math.max(allowedTop, FEED_4_5_RECT.top);
    allowedBottom = Math.min(allowedBottom, FEED_4_5_RECT.bottom);
  }
  if (collisionOpts.showGrid34Guide) {
    allowedTop = Math.max(allowedTop, GRID_3_4_RECT.top);
    allowedBottom = Math.min(allowedBottom, GRID_3_4_RECT.bottom);
  }
  if (collisionOpts.showDeviceCrop) {
    allowedLeft = Math.max(allowedLeft, DEVICE_20_9_SIDE_MARGIN);
    allowedRight = Math.min(allowedRight, 1 - DEVICE_20_9_SIDE_MARGIN);
    allowedTop = Math.max(allowedTop, DEVICE_CUTOUT_RECT.bottom);
  }

  allowedLeft = clamp(allowedLeft, 0, 1);
  allowedTop = clamp(allowedTop, 0, 1);
  allowedRight = clamp(allowedRight, allowedLeft, 1);
  allowedBottom = clamp(allowedBottom, allowedTop, 1);

  return {
    left: allowedLeft,
    top: allowedTop,
    right: allowedRight,
    bottom: allowedBottom,
  };
}

function cueToPlacementBox(
  cue: SubtitleCue,
  rect: NormalizedRect,
  style: SubtitleStyleConfig,
): PlacementTestBox {
  return {
    id: cue.id,
    kind: 'CAPTION_BLOCK',
    rect,
    text: cue.text,
    fontSizeScale: style.fontSizePx / DEFAULT_SUBTITLE_STYLE.fontSizePx,
    hasBackdrop: style.hasBackdrop,
  };
}

function evaluateCuesRaw(
  cues: SubtitleCue[],
  style: SubtitleStyleConfig,
  profiles: SafeZoneProfile[],
  collisionOpts: CollisionOptions,
): {
  cueAudits: SubtitleCueAudit[];
  collidingCueCount: number;
  worstCue: SubtitleCueAudit | null;
} {
  const cueAudits: SubtitleCueAudit[] = [];
  let collidingCueCount = 0;
  let worstCue: SubtitleCueAudit | null = null;
  let worstPlatformHits = 0;
  let worstTotalHits = 0;

  for (const cue of cues) {
    const rect = estimateSubtitleRect(cue, style);
    const box = cueToPlacementBox(cue, rect, style);
    const perPlatform: Record<string, BoxCollisionResult> = {};
    const collidingPlatforms: PlatformMode[] = [];
    let totalHits = 0;

    for (const profile of profiles) {
      const result = evaluateBoxCollision(box, profile, collisionOpts);
      perPlatform[profile.mode] = result;
      if (!result.isSafe) {
        collidingPlatforms.push(profile.mode);
        totalHits += result.collisions.length;
      }
    }

    const isSafeEverywhere = collidingPlatforms.length === 0;
    const audit: SubtitleCueAudit = {
      cue,
      rect,
      perPlatform,
      collidingPlatforms,
      isSafeEverywhere,
    };
    cueAudits.push(audit);

    if (!isSafeEverywhere) {
      collidingCueCount += 1;
      if (
        worstCue === null ||
        collidingPlatforms.length > worstPlatformHits ||
        (collidingPlatforms.length === worstPlatformHits && totalHits > worstTotalHits)
      ) {
        worstCue = audit;
        worstPlatformHits = collidingPlatforms.length;
        worstTotalHits = totalHits;
      }
    }
  }

  return { cueAudits, collidingCueCount, worstCue };
}

export function autoLiftSubtitleStyle(
  cues: SubtitleCue[],
  style: SubtitleStyleConfig,
  profiles: SafeZoneProfile[],
  collisionOpts: CollisionOptions,
): SubtitleStyleConfig {
  if (profiles.length === 0) {
    return { ...style };
  }

  const bounds = computeCombinedSafeBounds(profiles, collisionOpts);
  const currentScan = evaluateCuesRaw(cues, style, profiles, collisionOpts);
  if (cues.length > 0 && currentScan.collidingCueCount === 0) {
    return { ...style };
  }

  const symmetricHalfSpan = Math.min(0.5 - bounds.left, bounds.right - 0.5);
  const maxCenteredWidth =
    symmetricHalfSpan > 0
      ? Math.max(MIN_SUBTITLE_WIDTH, Math.min(1, floor3(symmetricHalfSpan * 2)))
      : Math.max(MIN_SUBTITLE_WIDTH, floor3(bounds.right - bounds.left));

  const nextMaxWidthNorm = Math.min(
    clamp(style.maxWidthNorm, MIN_SUBTITLE_WIDTH, 1),
    maxCenteredWidth,
  );

  const allowedBottom = floor3(bounds.bottom);
  let nextYBottomNorm = Math.min(clamp(style.yBottomNorm, 0, 1), allowedBottom);

  const widthAdjusted: SubtitleStyleConfig = {
    ...style,
    maxWidthNorm: nextMaxWidthNorm,
    yBottomNorm: nextYBottomNorm,
  };

  if (cues.length === 0) {
    return widthAdjusted;
  }

  let maxBoxHeight = 0;
  for (const cue of cues) {
    const r = estimateSubtitleRect(cue, widthAdjusted);
    maxBoxHeight = Math.max(maxBoxHeight, r.bottom - r.top);
  }

  // Ensure the tallest cue does not clip above the top safe bound.
  const minAllowedYBottom = Math.min(allowedBottom, Math.ceil((bounds.top + maxBoxHeight) * 1000) / 1000);
  if (nextYBottomNorm < minAllowedYBottom) {
    nextYBottomNorm = minAllowedYBottom;
  }

  let candidate: SubtitleStyleConfig = {
    ...widthAdjusted,
    yBottomNorm: nextYBottomNorm,
  };

  // Guard against sub-epsilon boundary misses caused by floating-point rounding.
  for (let step = 0; step < 20; step++) {
    const check = evaluateCuesRaw(cues, candidate, profiles, collisionOpts);
    if (check.collidingCueCount === 0) {
      return candidate;
    }

    const collisions = new Set(
      check.cueAudits.flatMap((audit) =>
        Object.values(audit.perPlatform).flatMap((res) => res.collisions),
      ),
    );

    let changed = false;
    if (
      (collisions.has('RIGHT_ACTION_RAIL') || collisions.has('LEFT_MARGIN')) &&
      candidate.maxWidthNorm > MIN_SUBTITLE_WIDTH + EPS
    ) {
      candidate = {
        ...candidate,
        maxWidthNorm: Math.max(MIN_SUBTITLE_WIDTH, floor3(candidate.maxWidthNorm - 0.01)),
      };
      changed = true;
    }
    if (
      (collisions.has('BOTTOM_CTA') || collisions.has('BOTTOM_CAPTION')) &&
      candidate.yBottomNorm > bounds.top + maxBoxHeight + EPS
    ) {
      candidate = {
        ...candidate,
        yBottomNorm: Math.max(bounds.top + maxBoxHeight, floor3(candidate.yBottomNorm - 0.005)),
      };
      changed = true;
    }
    if (
      (collisions.has('TOP_BAR') ||
        collisions.has('FEED_4_5_CROP') ||
        collisions.has('GRID_3_4_CROP') ||
        collisions.has('DEVICE_CUTOUT')) &&
      candidate.yBottomNorm < allowedBottom - EPS
    ) {
      const hasBottomCollision =
        collisions.has('BOTTOM_CTA') || collisions.has('BOTTOM_CAPTION');
      if (!hasBottomCollision) {
        candidate = {
          ...candidate,
          yBottomNorm: Math.min(allowedBottom, floor3(candidate.yBottomNorm + 0.005)),
        };
        changed = true;
      } else if (candidate.fontSizePx > 24) {
        // Last resort if the wrapped block is taller than the entire intersection band.
        candidate = {
          ...candidate,
          fontSizePx: Math.max(24, candidate.fontSizePx - 4),
        };
        changed = true;
      }
    }

    if (!changed) break;
  }

  return candidate;
}

export function scanSubtitlesAcrossPlatforms(
  cues: SubtitleCue[],
  style: SubtitleStyleConfig,
  profiles: SafeZoneProfile[],
  collisionOpts: CollisionOptions,
): SubtitleScanReport {
  const { cueAudits, collidingCueCount, worstCue } = evaluateCuesRaw(
    cues,
    style,
    profiles,
    collisionOpts,
  );
  const lifted = autoLiftSubtitleStyle(cues, style, profiles, collisionOpts);

  return {
    totalCues: cues.length,
    collidingCueCount,
    cueAudits,
    worstCue,
    recommendedYBottomNorm: lifted.yBottomNorm,
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function pad3(value: number): string {
  return String(value).padStart(3, '0');
}

function formatTimestamp(seconds: number, decimalSeparator: ',' | '.'): string {
  const safeSec = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safeSec * 1000);
  const ms = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const sec = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const min = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  return `${pad2(hours)}:${pad2(min)}:${pad2(sec)}${decimalSeparator}${pad3(ms)}`;
}

export function exportSubtitlesAsSrt(cues: SubtitleCue[]): string {
  if (cues.length === 0) return '';
  return (
    cues
      .map(
        (cue, idx) =>
          `${idx + 1}\n${formatTimestamp(cue.startSec, ',')} --> ${formatTimestamp(cue.endSec, ',')}\n${cue.text}`,
      )
      .join('\n\n') + '\n'
  );
}

export function exportSubtitlesAsVtt(cues: SubtitleCue[], style: SubtitleStyleConfig): string {
  const linePct = Math.round(clamp(style.yBottomNorm, 0, 1) * 100);
  const align = style.align === 'left' ? 'left' : 'center';
  const settings = `line:${linePct}% align:${align}`;

  if (cues.length === 0) {
    return 'WEBVTT\n';
  }

  const body = cues
    .map(
      (cue) =>
        `${formatTimestamp(cue.startSec, '.')} --> ${formatTimestamp(cue.endSec, '.')} ${settings}\n${cue.text}`,
    )
    .join('\n\n');

  return `WEBVTT\n\n${body}\n`;
}
