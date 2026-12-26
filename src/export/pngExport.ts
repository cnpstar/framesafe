import type {
  DangerPattern,
  OverlayBracketStyle,
  OverlayLineThickness,
  StudioPersonalization,
  UnitMode,
} from '../data/personalization';
import type { AppStrings } from '../i18n/strings';
import type { BoxCollisionResult, PlacementTestBox } from '../model/collisionEngine';
import {
  ChromeElementKind,
  DEFAULT_LIVE_UI_SKIN,
  DEVICE_20_9_SIDE_MARGIN,
  DEVICE_CUTOUT_RECT,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  PLATFORM_FILE_SLUGS,
  PlatformMode,
  rectPixelHeight,
  rectPixelWidth,
  type LiveUiSkinData,
  type NormalizedRect,
  type ReframeBackdropMode,
  type SafeZoneProfile,
  type UiSkinMode,
} from '../model/safeZoneProfiles';
import type { SubtitleStyleConfig } from '../model/subtitleEngine';

export type ExportImageFormat = 'png' | 'webp' | 'jpeg';

export type ExportSource =
  | { kind: 'transparent' }
  | { kind: 'sample' }
  | { kind: 'image'; url: string; fillViewport: boolean }
  | { kind: 'video'; videoElement: HTMLVideoElement | null; fillViewport: boolean };

export interface ExportOverlayConfig {
  profile: SafeZoneProfile;
  allTargetProfiles?: SafeZoneProfile[];
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  showRuleOfThirds?: boolean;
  showSplit5050?: boolean;
  showDeviceCrop?: boolean;
  showDangerHeatmap?: boolean;
  placementBoxes?: PlacementTestBox[];
  collisionResults?: Record<string, BoxCollisionResult>;
  personalization?: StudioPersonalization;
  customLabel?: string;
  width?: number;
  height?: number;
  uiSkinMode?: UiSkinMode;
  liveSkinData?: LiveUiSkinData;
  activeSubtitle?: {
    text: string;
    style: SubtitleStyleConfig;
    isColliding?: boolean;
  } | null;
  reframeMode?: ReframeBackdropMode;
  reframeColor?: string;
  isRtlLayout?: boolean;
}

export interface ExportResult {
  fileName: string;
  blob: Blob;
  objectUrl: string;
  isTransparentTemplate: boolean;
  mimeType: string;
  sizeBytes: number;
  format: ExportImageFormat | 'svg' | 'zip' | 'video';
}

export interface ExportRasterOptions {
  format: ExportImageFormat;
  beforeAfterSplit?: boolean;
}

export interface ResolvedOverlayStyle {
  safeAccentColor: string;
  dangerTintColor: string;
  dangerOpacity: number;
  dangerPattern: DangerPattern;
  bracketStyle: OverlayBracketStyle;
  lineThickness: OverlayLineThickness;
  unitMode: UnitMode;
  watermarkEnabled: boolean;
  watermarkText: string;
}

export interface DangerBands {
  topH: number;
  bottomY: number;
  rightX: number;
  rightY: number;
  rightH: number;
  leftW: number;
  leftY: number;
  leftH: number;
  rawRightTopY: number;
  rawRightBottomY: number;
}

export type ExportStrings = Pick<
  AppStrings,
  | 'platformFull'
  | 'labelSafeZoneBox'
  | 'labelCommonSafeZone'
  | 'labelFeed45'
  | 'labelGrid34'
  | 'labelSponsoredCta'
  | 'labelCanvasWatermark'
> &
  Partial<AppStrings>;

export class FrameCaptureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrameCaptureError';
  }
}

const DEFAULT_STYLE: ResolvedOverlayStyle = {
  safeAccentColor: '#00E5B0',
  dangerTintColor: '#FF4D6D',
  dangerOpacity: 0.28,
  dangerPattern: 'solid',
  bracketStyle: 'viewfinder',
  lineThickness: 'standard',
  unitMode: 'px',
  watermarkEnabled: true,
  watermarkText: '',
};

export function hexToRgba(hex: string, alpha: number): string {
  const clampedAlpha = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 1));
  const cleaned = hex.trim().replace(/^#/, '');
  let r = 255;
  let g = 77;
  let b = 109;

  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  }

  const roundedAlpha = Math.round(clampedAlpha * 1000) / 1000;
  return `rgba(${r}, ${g}, ${b}, ${roundedAlpha})`;
}

export function resolveOverlayStyle(personalization?: StudioPersonalization): ResolvedOverlayStyle {
  if (!personalization) return DEFAULT_STYLE;
  return {
    safeAccentColor: personalization.safeAccentColor || DEFAULT_STYLE.safeAccentColor,
    dangerTintColor: personalization.dangerTintColor || DEFAULT_STYLE.dangerTintColor,
    dangerOpacity:
      typeof personalization.dangerOpacity === 'number' && Number.isFinite(personalization.dangerOpacity)
        ? Math.max(0.05, Math.min(0.85, personalization.dangerOpacity))
        : DEFAULT_STYLE.dangerOpacity,
    dangerPattern: personalization.dangerPattern ?? DEFAULT_STYLE.dangerPattern,
    bracketStyle: personalization.bracketStyle ?? DEFAULT_STYLE.bracketStyle,
    lineThickness: personalization.lineThickness ?? DEFAULT_STYLE.lineThickness,
    unitMode: personalization.unitMode ?? DEFAULT_STYLE.unitMode,
    watermarkEnabled: personalization.watermarkEnabled ?? DEFAULT_STYLE.watermarkEnabled,
    watermarkText: typeof personalization.watermarkText === 'string' ? personalization.watermarkText : '',
  };
}

export function resolveLineWidths(
  thickness: OverlayLineThickness,
  isHighContrast: boolean,
): { border: number; bracket: number; guide: number } {
  const hcBoost = isHighContrast ? 1.35 : 1;
  switch (thickness) {
    case 'thin':
      return { border: 2.5 * hcBoost, bracket: 5 * hcBoost, guide: 2 * hcBoost };
    case 'bold':
      return { border: 6 * hcBoost, bracket: 10.5 * hcBoost, guide: 4 * hcBoost };
    case 'standard':
    default:
      return { border: 4 * hcBoost, bracket: 7.5 * hcBoost, guide: 3 * hcBoost };
  }
}

export function computeDangerBands(profile: SafeZoneProfile, w: number, h: number): DangerBands {
  const topH = Math.max(0, profile.topDangerBottom * h);
  const bottomY = Math.min(h, profile.bottomDangerTop * h);
  const rightX = Math.max(0, profile.rightDangerLeft * w);
  const rawRightTopY = Math.max(0, profile.rightColumnTop * h);
  const rawRightBottomY = Math.min(h, profile.rightColumnBottom * h);
  const rightY = Math.max(topH, rawRightTopY);
  const rightH = Math.max(0, Math.min(bottomY, rawRightBottomY) - rightY);
  const leftW = Math.max(0, profile.leftMarginRight * w);
  const leftY = topH;
  const leftH = Math.max(0, bottomY - topH);
  return { topH, bottomY, rightX, rightY, rightH, leftW, leftY, leftH, rawRightTopY, rawRightBottomY };
}

export function resolvePlatformDisplayName(profile: SafeZoneProfile, strings: ExportStrings): string {
  if (profile.mode === PlatformMode.CUSTOM_PRESET && profile.name) {
    return profile.name;
  }
  const localized = (strings.platformFull as Partial<Record<string, string>>)[profile.mode];
  return localized ?? profile.name ?? profile.slug ?? String(profile.mode);
}

export function formatSafeZoneLabel(
  profile: SafeZoneProfile,
  strings: ExportStrings,
  unitMode: UnitMode,
): string {
  const safeW = rectPixelWidth(profile.safeRect);
  const safeH = rectPixelHeight(profile.safeRect);
  const baseLabel =
    profile.mode === PlatformMode.COMMON_ALL
      ? strings.labelCommonSafeZone(safeW, safeH)
      : strings.labelSafeZoneBox(safeW, safeH);

  if (unitMode === 'px') return baseLabel;

  const wPct = Math.round((profile.safeRect.right - profile.safeRect.left) * 100);
  const hPct = Math.round((profile.safeRect.bottom - profile.safeRect.top) * 100);
  const pxToken = `${safeW}x${safeH}px`;
  const pctToken = `${wPct}%x${hPct}%`;

  if (unitMode === 'pct') {
    return baseLabel.includes(pxToken) ? baseLabel.replace(pxToken, pctToken) : `${baseLabel} • ${pctToken}`;
  }
  return baseLabel.includes(pxToken)
    ? baseLabel.replace(pxToken, `${pxToken} (${pctToken})`)
    : `${baseLabel} (${pctToken})`;
}

export function resolveWatermarkLabel(
  config: ExportOverlayConfig,
  strings: ExportStrings,
  style: ResolvedOverlayStyle,
): string | null {
  if (!style.watermarkEnabled && !config.customLabel) return null;
  if (config.customLabel && config.customLabel.trim().length > 0) {
    return config.customLabel.trim();
  }
  const platformName = resolvePlatformDisplayName(config.profile, strings).toUpperCase();
  const customBrand = style.watermarkText.trim();
  if (customBrand.length > 0) {
    return `${customBrand} • ${platformName}`;
  }
  return strings.labelCanvasWatermark(platformName);
}

export function buildExportFileName(
  mode: PlatformMode,
  ext: string,
  suffix?: string,
  width = EXPORT_WIDTH,
  height = EXPORT_HEIGHT,
): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const slug = PLATFORM_FILE_SLUGS[mode] ?? 'custom';
  const suffixPart = suffix ? `_${suffix}` : '';
  return `framesafe_${slug}_${Math.round(width)}x${Math.round(height)}${suffixPart}_${timestamp}.${ext}`;
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new FrameCaptureError('Failed to decode image source'));
    img.src = src;
  });
}

export function drawMediaFitOrFill(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  fillViewport: boolean,
): void {
  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const scale = fillViewport
    ? Math.max(canvasW / safeSrcW, canvasH / safeSrcH)
    : Math.min(canvasW / safeSrcW, canvasH / safeSrcH);
  const dstW = safeSrcW * scale;
  const dstH = safeSrcH * scale;
  const left = (canvasW - dstW) / 2;
  const top = (canvasH - dstH) / 2;
  ctx.drawImage(media, left, top, dstW, dstH);
}

export function drawMediaWithReframe(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  srcW: number,
  srcH: number,
  canvasW: number,
  canvasH: number,
  fillViewport: boolean,
  reframeMode: ReframeBackdropMode = 'none',
  reframeColor?: string,
  safeRect?: NormalizedRect,
): void {
  if (reframeMode === 'none') {
    drawMediaFitOrFill(ctx, media, srcW, srcH, canvasW, canvasH, fillViewport);
    return;
  }

  const safeSrcW = Math.max(1, srcW);
  const safeSrcH = Math.max(1, srcH);
  const scaleUnit = canvasW / EXPORT_WIDTH;

  if (reframeMode === 'blur') {
    ctx.save();
    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, canvasW, canvasH);
    const blurPx = Math.max(8, Math.round(26 * scaleUnit));
    ctx.filter = `blur(${blurPx}px) brightness(0.55)`;
    const bgScale = Math.max(canvasW / safeSrcW, canvasH / safeSrcH) * 1.12;
    const bgW = safeSrcW * bgScale;
    const bgH = safeSrcH * bgScale;
    ctx.drawImage(media, (canvasW - bgW) / 2, (canvasH - bgH) / 2, bgW, bgH);
    ctx.filter = 'none';
    ctx.restore();
  } else if (reframeMode === 'custom') {
    ctx.fillStyle = reframeColor && reframeColor.trim() ? reframeColor.trim() : '#0B0C0E';
    ctx.fillRect(0, 0, canvasW, canvasH);
  } else {
    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  const target: NormalizedRect = safeRect ?? { left: 0.04, top: 0.08, right: 0.96, bottom: 0.92 };
  const boxX = target.left * canvasW;
  const boxY = target.top * canvasH;
  const boxW = Math.max(1, (target.right - target.left) * canvasW);
  const boxH = Math.max(1, (target.bottom - target.top) * canvasH);

  const fgScale = Math.min(boxW / safeSrcW, boxH / safeSrcH);
  const dstW = safeSrcW * fgScale;
  const dstH = safeSrcH * fgScale;
  const dstX = boxX + (boxW - dstW) / 2;
  const dstY = boxY + (boxH - dstH) / 2;
  const radius = Math.max(8, 22 * scaleUnit);

  ctx.save();
  drawRoundedRect(ctx, dstX, dstY, dstW, dstH, radius);
  ctx.clip();
  ctx.drawImage(media, dstX, dstY, dstW, dstH);
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, dstX, dstY, dstW, dstH, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = Math.max(1, 2 * scaleUnit);
  ctx.stroke();
  ctx.restore();
}

export async function drawMediaSourceToCanvas(
  ctx: CanvasRenderingContext2D,
  source: ExportSource,
  w: number,
  h: number,
  reframeOpts?: {
    reframeMode?: ReframeBackdropMode;
    reframeColor?: string;
    safeRect?: NormalizedRect;
  },
): Promise<void> {
  const mode = reframeOpts?.reframeMode ?? 'none';
  switch (source.kind) {
    case 'transparent': {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    case 'sample': {
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, w, h);
      const sampleImg = await loadHtmlImage('/sample_creator_9x16.jpg');
      drawMediaWithReframe(
        ctx,
        sampleImg,
        sampleImg.naturalWidth,
        sampleImg.naturalHeight,
        w,
        h,
        true,
        mode,
        reframeOpts?.reframeColor,
        reframeOpts?.safeRect,
      );
      return;
    }
    case 'image': {
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, w, h);
      const photoImg = await loadHtmlImage(source.url);
      drawMediaWithReframe(
        ctx,
        photoImg,
        photoImg.naturalWidth,
        photoImg.naturalHeight,
        w,
        h,
        source.fillViewport,
        mode,
        reframeOpts?.reframeColor,
        reframeOpts?.safeRect,
      );
      return;
    }
    case 'video': {
      const video = source.videoElement;
      if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        throw new FrameCaptureError('Video frame is not ready for capture');
      }
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, w, h);
      drawMediaWithReframe(
        ctx,
        video,
        video.videoWidth,
        video.videoHeight,
        w,
        h,
        source.fillViewport,
        mode,
        reframeOpts?.reframeColor,
        reframeOpts?.safeRect,
      );
      return;
    }
  }
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTagPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  textSizePx: number,
  scale: number,
  alignRight = false,
): { width: number; height: number } {
  ctx.save();
  ctx.font = `600 ${textSizePx}px "JetBrains Mono", monospace`;
  const metrics = ctx.measureText(text);
  const padH = Math.max(6, 16 * scale);
  const padV = Math.max(4, 10 * scale);
  const textHeight = textSizePx * 1.15;
  const pillW = metrics.width + padH * 2;
  const pillH = textHeight + padV * 2;
  const drawX = alignRight ? x - pillW : x;

  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, drawX, y, pillW, pillH, Math.max(5, 12 * scale));
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, drawX + padH, y + pillH / 2 + 0.5 * scale);
  ctx.restore();
  return { width: pillW, height: pillH };
}

function createDiagonalHatchPattern(
  ctx: CanvasRenderingContext2D,
  hexColor: string,
  baseOpacity: number,
  scale: number,
): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  const tile = Math.max(10, Math.round(18 * scale));
  const patternCanvas = document.createElement('canvas');
  patternCanvas.width = tile;
  patternCanvas.height = tile;
  const pCtx = patternCanvas.getContext('2d');
  if (!pCtx) return null;

  pCtx.fillStyle = hexToRgba(hexColor, baseOpacity * 0.42);
  pCtx.fillRect(0, 0, tile, tile);

  pCtx.strokeStyle = hexToRgba(hexColor, Math.min(0.92, baseOpacity * 1.85));
  pCtx.lineWidth = Math.max(1.5, 2.5 * scale);
  pCtx.beginPath();
  pCtx.moveTo(-tile * 0.5, tile * 0.5);
  pCtx.lineTo(tile * 0.5, -tile * 0.5);
  pCtx.moveTo(0, tile);
  pCtx.lineTo(tile, 0);
  pCtx.moveTo(tile * 0.5, tile * 1.5);
  pCtx.lineTo(tile * 1.5, tile * 0.5);
  pCtx.stroke();

  return ctx.createPattern(patternCanvas, 'repeat');
}

function drawCropGuide(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  right: number,
  bottom: number,
  label: string,
  isHighContrast: boolean,
  labelOnRight: boolean,
  scale: number,
  guideWidth: number,
): void {
  if (isHighContrast) {
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 12, 14, 0.78)';
    ctx.lineWidth = guideWidth + 4 * scale;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.moveTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = '#FFB703';
  ctx.lineWidth = guideWidth;
  ctx.setLineDash([22 * scale, 14 * scale]);
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.moveTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();
  ctx.restore();

  const xPos = labelOnRight ? right - 20 * scale : left + 20 * scale;
  drawTagPill(
    ctx,
    label,
    xPos,
    top + 12 * scale,
    'rgba(11, 12, 14, 0.84)',
    '#FFB703',
    Math.max(10, 22 * scale),
    scale,
    labelOnRight,
  );
}

function fillDangerProfile(
  ctx: CanvasRenderingContext2D,
  profile: SafeZoneProfile,
  w: number,
  h: number,
  fillStyle: string | CanvasPattern,
): void {
  const b = computeDangerBands(profile, w, h);
  ctx.fillStyle = fillStyle;
  ctx.fillRect(0, 0, w, b.topH);
  ctx.fillRect(0, b.bottomY, w, Math.max(0, h - b.bottomY));
  if (b.rightH > 0 && w - b.rightX > 0) {
    ctx.fillRect(b.rightX, b.rightY, w - b.rightX, b.rightH);
  }
  if (b.leftW > 0 && b.leftH > 0) {
    ctx.fillRect(0, b.leftY, b.leftW, b.leftH);
  }
}

function strokeDangerOutline(
  ctx: CanvasRenderingContext2D,
  profile: SafeZoneProfile,
  w: number,
  h: number,
  strokeStyle: string,
  lineWidth: number,
  scale: number,
): void {
  const b = computeDangerBands(profile, w, h);
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash([14 * scale, 10 * scale]);
  ctx.beginPath();
  ctx.moveTo(0, b.topH);
  ctx.lineTo(w, b.topH);
  ctx.moveTo(0, b.bottomY);
  ctx.lineTo(w, b.bottomY);
  ctx.stroke();
  if (b.rawRightBottomY > b.rawRightTopY && w - b.rightX > 0) {
    ctx.strokeRect(b.rightX, b.rawRightTopY, w - b.rightX, b.rawRightBottomY - b.rawRightTopY);
  }
  ctx.restore();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawBracketCorners(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  bracketLen: number,
): void {
  const sr = sx + sw;
  const sb = sy + sh;
  const len = Math.min(bracketLen, sw * 0.4, sh * 0.4);
  ctx.beginPath();
  // Top-left
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + len, sy);
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, sy + len);
  // Top-right
  ctx.moveTo(sr - len, sy);
  ctx.lineTo(sr, sy);
  ctx.moveTo(sr, sy);
  ctx.lineTo(sr, sy + len);
  // Bottom-left
  ctx.moveTo(sx, sb - len);
  ctx.lineTo(sx, sb);
  ctx.moveTo(sx, sb);
  ctx.lineTo(sx + len, sb);
  // Bottom-right
  ctx.moveTo(sr - len, sb);
  ctx.lineTo(sr, sb);
  ctx.moveTo(sr, sb - len);
  ctx.lineTo(sr, sb);
  ctx.stroke();
}

function drawCrosshairTicks(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  tickLen: number,
): void {
  const cx = sx + sw / 2;
  const cy = sy + sh / 2;
  const sr = sx + sw;
  const sb = sy + sh;
  ctx.beginPath();
  // Edge mid ticks
  ctx.moveTo(cx, sy - tickLen * 0.5);
  ctx.lineTo(cx, sy + tickLen);
  ctx.moveTo(cx, sb - tickLen);
  ctx.lineTo(cx, sb + tickLen * 0.5);
  ctx.moveTo(sx - tickLen * 0.5, cy);
  ctx.lineTo(sx + tickLen, cy);
  ctx.moveTo(sr - tickLen, cy);
  ctx.lineTo(sr + tickLen * 0.5, cy);
  // Center reticle
  ctx.moveTo(cx - tickLen * 0.9, cy);
  ctx.lineTo(cx + tickLen * 0.9, cy);
  ctx.moveTo(cx, cy - tickLen * 0.9);
  ctx.lineTo(cx, cy + tickLen * 0.9);
  ctx.stroke();
}

function maybeMirrorRect(rect: NormalizedRect, shouldMirror: boolean): NormalizedRect {
  if (!shouldMirror) return rect;
  return {
    left: 1 - rect.right,
    top: rect.top,
    right: 1 - rect.left,
    bottom: rect.bottom,
  };
}

function drawActionVectorIcon(
  ctx: CanvasRenderingContext2D,
  iconIndex: number,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, r * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = r * 0.35;

  if (iconIndex === 0) {
    // Heart
    ctx.beginPath();
    const topY = cy - r * 0.25;
    ctx.moveTo(cx, cy + r * 0.48);
    ctx.bezierCurveTo(cx - r * 0.78, cy + r * 0.04, cx - r * 0.72, topY - r * 0.5, cx, topY);
    ctx.bezierCurveTo(cx + r * 0.72, topY - r * 0.5, cx + r * 0.78, cy + r * 0.04, cx, cy + r * 0.48);
    ctx.closePath();
    ctx.fillStyle = '#FF4D6D';
    ctx.fill();
  } else if (iconIndex === 1) {
    // Comment speech bubble
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.06, r * 0.46, Math.PI * 0.2, Math.PI * 0.8, true);
    ctx.lineTo(cx - r * 0.42, cy + r * 0.44);
    ctx.lineTo(cx - r * 0.08, cy + r * 0.34);
    ctx.closePath();
    ctx.fill();
  } else if (iconIndex === 2) {
    // Bookmark ribbon
    const bw = r * 0.58;
    const bh = r * 0.82;
    ctx.beginPath();
    ctx.moveTo(cx - bw / 2, cy - bh / 2);
    ctx.lineTo(cx + bw / 2, cy - bh / 2);
    ctx.lineTo(cx + bw / 2, cy + bh / 2);
    ctx.lineTo(cx, cy + bh * 0.14);
    ctx.lineTo(cx - bw / 2, cy + bh / 2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Share arrow
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.44, cy + r * 0.36);
    ctx.quadraticCurveTo(cx - r * 0.32, cy - r * 0.16, cx + r * 0.14, cy - r * 0.16);
    ctx.lineTo(cx + r * 0.14, cy - r * 0.42);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.02);
    ctx.lineTo(cx + r * 0.14, cy + r * 0.34);
    ctx.lineTo(cx + r * 0.14, cy + r * 0.12);
    ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.12, cx - r * 0.44, cy + r * 0.36);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawRealisticUiSkinOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: SafeZoneProfile,
  liveSkinData: LiveUiSkinData,
  isRtl = false,
  isHighContrast = false,
): void {
  const scale = w / EXPORT_WIDTH;
  const visibleElements = profile.chromeElements.filter((e) => e.visible !== false);

  // Avoid double-mirroring if caller already passed a profile processed by applyRtlMirror.
  const actionCircles = visibleElements.filter((e) => e.kind === ChromeElementKind.ACTION_CIRCLE);
  const avgActionCx =
    actionCircles.length > 0
      ? actionCircles.reduce((sum, e) => sum + (e.rect.left + e.rect.right) / 2, 0) / actionCircles.length
      : 0.9;
  const shouldMirror = isRtl && avgActionCx >= 0.5;

  // Subtle top & bottom gradient scrims for crisp readability over footage
  ctx.save();
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.18);
  topGrad.addColorStop(0, isHighContrast ? 'rgba(0, 0, 0, 0.62)' : 'rgba(0, 0, 0, 0.38)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.18);

  const bottomStart = Math.max(h * 0.58, profile.bottomDangerTop * h - 180 * scale);
  const botGrad = ctx.createLinearGradient(0, bottomStart, 0, h);
  botGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  botGrad.addColorStop(1, isHighContrast ? 'rgba(0, 0, 0, 0.85)' : 'rgba(0, 0, 0, 0.68)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, bottomStart, w, h - bottomStart);
  ctx.restore();

  // Top tabs / pills
  for (const elem of visibleElements) {
    if (elem.kind === ChromeElementKind.TOP_PILL) {
      const r = maybeMirrorRect(elem.rect, shouldMirror);
      const rx = r.left * w;
      const ry = r.top * h;
      const rw = (r.right - r.left) * w;
      const rh = (r.bottom - r.top) * h;
      ctx.save();
      drawRoundedRect(ctx, rx, ry, rw, rh, rh / 2);
      ctx.fillStyle = 'rgba(11, 12, 14, 0.42)';
      ctx.fill();
      ctx.font = `600 ${Math.max(10, 22 * scale)}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(elem.label || 'For You', rx + rw / 2, ry + rh / 2);
      ctx.restore();
    } else if (elem.kind === ChromeElementKind.TOP_ICON_CIRCLE) {
      const r = maybeMirrorRect(elem.rect, shouldMirror);
      const cx = ((r.left + r.right) / 2) * w;
      const cy = ((r.top + r.bottom) / 2) * h;
      const rad = Math.min((r.right - r.left) * w, (r.bottom - r.top) * h) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(11, 12, 14, 0.42)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.lineWidth = Math.max(1.5, 3 * scale);
      ctx.beginPath();
      ctx.arc(cx - rad * 0.08, cy - rad * 0.08, rad * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + rad * 0.12, cy + rad * 0.12);
      ctx.lineTo(cx + rad * 0.34, cy + rad * 0.34);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Right (or mirrored left) Action Rail icons + metric counts
  const rawHandle = (liveSkinData.handle || '@creator').trim();
  const displayHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
  const avatarInitial = (displayHandle.replace(/^@/, '').trim()[0] || 'C').toUpperCase();
  const counts = [
    liveSkinData.likesText || '124K',
    liveSkinData.commentsText || '2.4K',
    '',
    liveSkinData.sharesText || '9.1K',
  ];

  const sortedActions = [...actionCircles].sort((a, b) => a.rect.top - b.rect.top);
  sortedActions.forEach((elem, idx) => {
    const r = maybeMirrorRect(elem.rect, shouldMirror);
    const cx = ((r.left + r.right) / 2) * w;
    const cy = ((r.top + r.bottom) / 2) * h;
    const rad = Math.min((r.right - r.left) * w, (r.bottom - r.top) * h) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = isHighContrast ? 'rgba(11, 12, 14, 0.65)' : 'rgba(11, 12, 14, 0.34)';
    ctx.fill();
    ctx.restore();

    drawActionVectorIcon(ctx, idx, cx, cy, rad * 0.9);

    const countText = counts[idx] ?? '';
    if (countText) {
      ctx.save();
      ctx.font = `700 ${Math.max(10, 21 * scale)}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 4 * scale;
      ctx.fillText(countText, cx, cy + rad * 0.88);
      ctx.restore();
    }
  });

  // Avatar Circle (rail avatar with + badge OR bottom avatar)
  const avatarElements = visibleElements.filter((e) => e.kind === ChromeElementKind.AVATAR_CIRCLE);
  for (const elem of avatarElements) {
    const r = maybeMirrorRect(elem.rect, shouldMirror);
    const cx = ((r.left + r.right) / 2) * w;
    const cy = ((r.top + r.bottom) / 2) * h;
    const rad = Math.min((r.right - r.left) * w, (r.bottom - r.top) * h) / 2;
    const isInRail = isRtl ? cx < w * 0.3 : cx > w * 0.7;

    ctx.save();
    const grad = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
    grad.addColorStop(0, '#00E5B0');
    grad.addColorStop(1, '#38BDF8');
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, 3 * scale);
    ctx.stroke();

    ctx.font = `800 ${Math.max(10, rad * 0.9)}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = '#0B0C0E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(avatarInitial, cx, cy + 1 * scale);

    if (isInRail) {
      const badgeR = Math.max(6, rad * 0.34);
      const by = cy + rad * 0.92;
      ctx.beginPath();
      ctx.arc(cx, by, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = '#FF4D6D';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(cx - badgeR * 0.45, by);
      ctx.lineTo(cx + badgeR * 0.45, by);
      ctx.moveTo(cx, by - badgeR * 0.45);
      ctx.lineTo(cx, by + badgeR * 0.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Spinning vinyl Audio Disc
  for (const elem of visibleElements) {
    if (elem.kind !== ChromeElementKind.AUDIO_DISC) continue;
    const r = maybeMirrorRect(elem.rect, shouldMirror);
    const cx = ((r.left + r.right) / 2) * w;
    const cy = ((r.top + r.bottom) / 2) * h;
    const rad = Math.min((r.right - r.left) * w, (r.bottom - r.top) * h) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fillStyle = '#181A20';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = Math.max(1.2, 2.5 * scale);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.stroke();

    const innerGrad = ctx.createLinearGradient(cx - rad * 0.4, cy - rad * 0.4, cx + rad * 0.4, cy + rad * 0.4);
    innerGrad.addColorStop(0, '#FF4D6D');
    innerGrad.addColorStop(1, '#FFB703');
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = innerGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = '#0B0C0E';
    ctx.fill();
    ctx.restore();
  }

  // Sponsored CTA button
  const ctaElems = visibleElements.filter((e) => e.kind === ChromeElementKind.CTA_BANNER);
  let ctaTopY = h * 0.94;
  if (ctaElems.length > 0) {
    for (const elem of ctaElems) {
      const r = maybeMirrorRect(elem.rect, shouldMirror);
      const rx = r.left * w;
      const ry = r.top * h;
      const rw = (r.right - r.left) * w;
      const rh = (r.bottom - r.top) * h;
      ctaTopY = Math.min(ctaTopY, ry);

      ctx.save();
      drawRoundedRect(ctx, rx, ry, rw, rh, 18 * scale);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = Math.max(1.2, 2.5 * scale);
      ctx.stroke();

      const label = (liveSkinData.ctaText || elem.label || 'Shop Now').trim();
      const arrow = isRtl ? '‹' : '›';
      ctx.font = `700 ${Math.max(11, 26 * scale)}px "Inter", system-ui, sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isRtl ? `${arrow}  ${label}` : `${label}  ${arrow}`, rx + rw / 2, ry + rh / 2 + 1 * scale);
      ctx.restore();
    }
  } else if (profile.hasSponsoredCta) {
    const rw = Math.min(w * 0.68, 700 * scale);
    const rh = 72 * scale;
    const rx = isRtl ? w - 42 * scale - rw : 42 * scale;
    const ry = Math.min(h - rh - 36 * scale, profile.bottomDangerTop * h + 185 * scale);
    ctaTopY = Math.min(ctaTopY, ry);
    ctx.save();
    drawRoundedRect(ctx, rx, ry, rw, rh, 18 * scale);
    ctx.fillStyle = '#2563EB';
    ctx.fill();
    const label = (liveSkinData.ctaText || 'Shop Now').trim();
    const arrow = isRtl ? '‹' : '›';
    ctx.font = `700 ${Math.max(11, 26 * scale)}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isRtl ? `${arrow}  ${label}` : `${label}  ${arrow}`, rx + rw / 2, ry + rh / 2 + 1 * scale);
    ctx.restore();
  }

  // Bottom Creator Identity block (Avatar + @handle + Follow pill + 2-line caption + Audio label)
  const captionElems = visibleElements.filter((e) => e.kind === ChromeElementKind.CAPTION_LINE);
  const edgePad = 42 * scale;
  const maxBlockW = Math.max(w * 0.42, w - 210 * scale);
  const anchorX = isRtl ? w - edgePad : edgePad;
  const minBlockBottom = captionElems.length > 0
    ? Math.max(...captionElems.map((e) => e.rect.bottom * h))
    : Math.min(ctaTopY - 24 * scale, h * 0.91);
  const blockBottomY = Math.min(ctaTopY - 22 * scale, minBlockBottom);

  const audioY = blockBottomY - 18 * scale;
  const captionFontSize = Math.max(11, 25 * scale);
  const captionLineH = captionFontSize * 1.28;

  // Audio label
  ctx.save();
  ctx.font = `500 ${Math.max(10, 22 * scale)}px "Inter", system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 4 * scale;
  const audioText = `♪  ${(liveSkinData.audioLabel || 'Original Audio').trim()}`;
  ctx.fillText(audioText, anchorX, audioY, maxBlockW);
  ctx.restore();

  // Wrapped 2-line caption
  ctx.save();
  ctx.font = `400 ${captionFontSize}px "Inter", system-ui, sans-serif`;
  const rawLines = wrapTextLines(ctx, (liveSkinData.caption || '').trim(), maxBlockW);
  const captionLines = rawLines.slice(0, 2);
  if (rawLines.length > 2 && captionLines.length === 2) {
    let second = captionLines[1];
    while (second.length > 1 && ctx.measureText(`${second}…`).width > maxBlockW) {
      second = second.slice(0, -1).trimEnd();
    }
    captionLines[1] = `${second}…`;
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.textBaseline = 'bottom';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.68)';
  ctx.shadowBlur = 5 * scale;
  let captionTopY = audioY - 24 * scale;
  for (let i = captionLines.length - 1; i >= 0; i--) {
    ctx.fillText(captionLines[i], anchorX, captionTopY);
    captionTopY -= captionLineH;
  }
  ctx.restore();

  // Creator row: Avatar circle + @handle + Follow pill
  const handleFontSize = Math.max(12, 28 * scale);
  const rowCenterY = captionTopY - 26 * scale;
  const miniAvatarR = avatarElements.length > 0 ? 0 : 22 * scale;
  const rowGap = 14 * scale;

  ctx.save();
  ctx.font = `700 ${handleFontSize}px "Inter", system-ui, sans-serif`;
  const handleW = Math.min(maxBlockW * 0.62, ctx.measureText(displayHandle).width);
  const followText = 'Follow';
  ctx.font = `600 ${Math.max(10, 20 * scale)}px "Inter", system-ui, sans-serif`;
  const followPillW = ctx.measureText(followText).width + 28 * scale;
  const followPillH = 38 * scale;

  let cursorX = anchorX;
  const dir = isRtl ? -1 : 1;

  if (miniAvatarR > 0) {
    const acx = cursorX + dir * miniAvatarR;
    const grad = ctx.createLinearGradient(acx - miniAvatarR, rowCenterY - miniAvatarR, acx + miniAvatarR, rowCenterY + miniAvatarR);
    grad.addColorStop(0, '#00E5B0');
    grad.addColorStop(1, '#38BDF8');
    ctx.beginPath();
    ctx.arc(acx, rowCenterY, miniAvatarR, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.2, 2.2 * scale);
    ctx.stroke();

    ctx.font = `800 ${Math.max(10, miniAvatarR * 0.95)}px "Inter", system-ui, sans-serif`;
    ctx.fillStyle = '#0B0C0E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(avatarInitial, acx, rowCenterY + 1 * scale);

    cursorX += dir * (miniAvatarR * 2 + rowGap);
  }

  ctx.font = `700 ${handleFontSize}px "Inter", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = isRtl ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 5 * scale;
  ctx.fillText(displayHandle, cursorX, rowCenterY, maxBlockW * 0.62);
  ctx.shadowBlur = 0;

  cursorX += dir * (handleW + rowGap);
  const pillX = isRtl ? cursorX - followPillW : cursorX;
  const pillY = rowCenterY - followPillH / 2;
  drawRoundedRect(ctx, pillX, pillY, followPillW, followPillH, 10 * scale);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = Math.max(1, 2 * scale);
  ctx.stroke();

  ctx.font = `600 ${Math.max(10, 20 * scale)}px "Inter", system-ui, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(followText, pillX + followPillW / 2, rowCenterY + 0.5 * scale);
  ctx.restore();
}

export function drawSubtitleOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string,
  style: SubtitleStyleConfig,
  isColliding = false,
): void {
  const cleaned = text.trim();
  if (!cleaned) return;

  const scale = w / EXPORT_WIDTH;
  const fontSize = Math.max(12, Math.round((style.fontSizePx || 44) * scale));
  const maxWidthNorm = Math.max(0.2, Math.min(0.96, style.maxWidthNorm || 0.78));
  const maxWidthPx = Math.max(80 * scale, maxWidthNorm * w);
  const padH = 22 * scale;
  const padV = 12 * scale;

  ctx.save();
  ctx.font = `800 ${fontSize}px "Inter", "JetBrains Mono", system-ui, sans-serif`;

  const lines: string[] = [];
  for (const para of cleaned.split(/\r?\n/)) {
    const wrapped = wrapTextLines(ctx, para, Math.max(40 * scale, maxWidthPx - padH * 2));
    lines.push(...wrapped);
  }
  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  let widestLine = 0;
  for (const line of lines) {
    widestLine = Math.max(widestLine, ctx.measureText(line).width);
  }

  const lineHeight = fontSize * 1.28;
  const totalTextH = lines.length * lineHeight;
  const boxW = Math.min(maxWidthPx, widestLine + padH * 2);
  const boxH = totalTextH + padV * 2;
  const bottomY = Math.max(0.05, Math.min(0.98, style.yBottomNorm || 0.68)) * h;
  const boxTop = Math.max(8 * scale, bottomY - boxH);
  const boxLeft =
    style.align === 'left'
      ? (w - maxWidthPx) / 2
      : (w - boxW) / 2;

  if (style.hasBackdrop) {
    drawRoundedRect(ctx, boxLeft, boxTop, boxW, boxH, 14 * scale);
    ctx.fillStyle = 'rgba(11, 12, 14, 0.78)';
    ctx.fill();
  }

  if (isColliding) {
    drawRoundedRect(ctx, boxLeft, boxTop, boxW, boxH, 14 * scale);
    ctx.strokeStyle = '#FF4D6D';
    ctx.lineWidth = Math.max(2, 4 * scale);
    ctx.setLineDash([10 * scale, 6 * scale]);
    ctx.stroke();
    ctx.setLineDash([]);
    drawTagPill(
      ctx,
      'SUBTITLE HIT',
      boxLeft,
      Math.max(4 * scale, boxTop - 30 * scale),
      'rgba(255, 77, 109, 0.92)',
      '#FFFFFF',
      Math.max(8, 15 * scale),
      scale * 0.8,
    );
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = style.align === 'left' ? 'left' : 'center';
  const textX = style.align === 'left' ? boxLeft + padH : boxLeft + boxW / 2;
  let lineY = boxTop + padV + lineHeight / 2;

  for (const line of lines) {
    if (!style.hasBackdrop) {
      ctx.lineWidth = Math.max(2, 5 * scale);
      ctx.strokeStyle = 'rgba(11, 12, 14, 0.92)';
      ctx.lineJoin = 'round';
      ctx.strokeText(line, textX, lineY);
    }
    ctx.fillStyle = style.textColor || '#FFFFFF';
    ctx.fillText(line, textX, lineY);
    lineY += lineHeight;
  }

  ctx.restore();
}

export function drawSafeZoneOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: ExportOverlayConfig,
  strings: ExportStrings,
  drawWatermark = true,
): void {
  const { profile, visualMode } = config;
  const scale = w / EXPORT_WIDTH;
  const isOutlineOnly = visualMode === OverlayVisualMode.OUTLINE_ONLY;
  const isHighContrast = visualMode === OverlayVisualMode.HIGH_CONTRAST;
  const style = resolveOverlayStyle(config.personalization);
  const widths = resolveLineWidths(style.lineThickness, isHighContrast);
  const effectiveDangerOpacity = isHighContrast
    ? Math.min(0.68, style.dangerOpacity + 0.16)
    : style.dangerOpacity;

  // 1. Danger zones or Multi-Platform Danger Heatmap
  const useHeatmap = Boolean(
    config.showDangerHeatmap && config.allTargetProfiles && config.allTargetProfiles.length > 0,
  );

  if (useHeatmap && config.allTargetProfiles) {
    const targets = config.allTargetProfiles;
    if (!isOutlineOnly) {
      const layerAlpha = Math.min(0.32, Math.max(0.08, (effectiveDangerOpacity * 1.45) / targets.length));
      ctx.save();
      const fill = hexToRgba(style.dangerTintColor, layerAlpha);
      for (const target of targets) {
        fillDangerProfile(ctx, target, w, h, fill);
      }
      ctx.restore();
    } else {
      const stroke = hexToRgba(style.dangerTintColor, isHighContrast ? 0.8 : 0.45);
      for (const target of targets) {
        strokeDangerOutline(ctx, target, w, h, stroke, widths.guide * 0.8 * scale, scale);
      }
    }
  } else if (!isOutlineOnly) {
    ctx.save();
    const fill: string | CanvasPattern =
      style.dangerPattern === 'hatch'
        ? (createDiagonalHatchPattern(ctx, style.dangerTintColor, effectiveDangerOpacity, scale) ??
          hexToRgba(style.dangerTintColor, effectiveDangerOpacity))
        : hexToRgba(style.dangerTintColor, effectiveDangerOpacity);
    fillDangerProfile(ctx, profile, w, h, fill);
    ctx.restore();
  } else {
    strokeDangerOutline(
      ctx,
      profile,
      w,
      h,
      hexToRgba(style.dangerTintColor, isHighContrast ? 0.92 : 0.69),
      widths.guide * scale,
      scale,
    );
  }

  // 2. Optional UI chrome simulation (realistic creator skin or translucent wireframe)
  if (config.showUiSimulation) {
    if (config.uiSkinMode === 'realistic') {
      drawRealisticUiSkinOnCanvas(
        ctx,
        w,
        h,
        profile,
        config.liveSkinData ?? DEFAULT_LIVE_UI_SKIN,
        Boolean(config.isRtlLayout),
        isHighContrast,
      );
    } else {
      const chromeFill = isHighContrast ? 'rgba(244, 246, 249, 0.53)' : 'rgba(244, 246, 249, 0.35)';
      const chromeStroke = isHighContrast ? 'rgba(255, 255, 255, 0.84)' : 'rgba(255, 255, 255, 0.57)';
      const ctaFill = hexToRgba(style.dangerTintColor, isHighContrast ? 0.78 : 0.56);

      for (const elem of profile.chromeElements) {
        if (elem.visible === false) continue;
        const rx = elem.rect.left * w;
        const ry = elem.rect.top * h;
        const rw = (elem.rect.right - elem.rect.left) * w;
        const rh = (elem.rect.bottom - elem.rect.top) * h;

        ctx.save();
        switch (elem.kind) {
          case ChromeElementKind.ACTION_CIRCLE:
          case ChromeElementKind.AVATAR_CIRCLE:
          case ChromeElementKind.AUDIO_DISC:
          case ChromeElementKind.TOP_ICON_CIRCLE: {
            const radius = Math.min(rw, rh) / 2;
            const cx = rx + rw / 2;
            const cy = ry + rh / 2;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.fillStyle = chromeFill;
            ctx.fill();
            ctx.strokeStyle = chromeStroke;
            ctx.lineWidth = Math.max(1.2, 3 * scale);
            ctx.stroke();
            if (elem.kind === ChromeElementKind.AUDIO_DISC) {
              ctx.beginPath();
              ctx.arc(cx, cy, radius * 0.32, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(11, 12, 14, 0.65)';
              ctx.fill();
            }
            break;
          }
          case ChromeElementKind.CTA_BANNER: {
            drawRoundedRect(ctx, rx, ry, rw, rh, 20 * scale);
            ctx.fillStyle = ctaFill;
            ctx.fill();
            ctx.strokeStyle = chromeStroke;
            ctx.lineWidth = Math.max(1.2, 3 * scale);
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = `600 ${Math.max(10, 26 * scale)}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const ctaText = elem.label && elem.label.trim() ? elem.label.toUpperCase() : strings.labelSponsoredCta;
            ctx.fillText(ctaText, rx + rw / 2, ry + rh / 2);
            break;
          }
          case ChromeElementKind.TOP_PILL:
          case ChromeElementKind.SUBSCRIBE_PILL:
          case ChromeElementKind.CAPTION_LINE: {
            drawRoundedRect(ctx, rx, ry, rw, rh, rh / 2);
            ctx.fillStyle = chromeFill;
            ctx.fill();
            break;
          }
        }
        ctx.restore();
      }
    }
  }

  // 3. Guides: Rule of Thirds, 50/50 Split, 20:9 Device Crop, 4:5 Feed, 3:4 Grid, Center Axis
  if (config.showRuleOfThirds) {
    ctx.save();
    ctx.strokeStyle = isHighContrast ? 'rgba(244, 246, 249, 0.62)' : 'rgba(244, 246, 249, 0.34)';
    ctx.lineWidth = Math.max(1, widths.guide * 0.6 * scale);
    ctx.setLineDash([12 * scale, 10 * scale]);
    ctx.beginPath();
    ctx.moveTo(w / 3, 0);
    ctx.lineTo(w / 3, h);
    ctx.moveTo((w * 2) / 3, 0);
    ctx.lineTo((w * 2) / 3, h);
    ctx.moveTo(0, h / 3);
    ctx.lineTo(w, h / 3);
    ctx.moveTo(0, (h * 2) / 3);
    ctx.lineTo(w, (h * 2) / 3);
    ctx.stroke();
    ctx.restore();
  }

  if (config.showSplit5050) {
    const midY = h / 2;
    if (isHighContrast) {
      ctx.save();
      ctx.strokeStyle = 'rgba(11, 12, 14, 0.78)';
      ctx.lineWidth = (widths.guide + 4) * scale;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
    ctx.lineWidth = widths.guide * scale;
    ctx.setLineDash([20 * scale, 12 * scale]);
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();
    ctx.restore();
    drawTagPill(
      ctx,
      '50/50 SPLIT',
      w - 20 * scale,
      midY - 52 * scale,
      'rgba(11, 12, 14, 0.84)',
      '#7DD3FC',
      Math.max(9, 20 * scale),
      scale,
      true,
    );
  }

  if (config.showDeviceCrop) {
    const sideW = DEVICE_20_9_SIDE_MARGIN * w;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 12, 14, 0.42)';
    ctx.fillRect(0, 0, sideW, h);
    ctx.fillRect(w - sideW, 0, sideW, h);
    ctx.strokeStyle = 'rgba(244, 246, 249, 0.6)';
    ctx.lineWidth = Math.max(1, 2.5 * scale);
    ctx.setLineDash([14 * scale, 10 * scale]);
    ctx.beginPath();
    ctx.moveTo(sideW, 0);
    ctx.lineTo(sideW, h);
    ctx.moveTo(w - sideW, 0);
    ctx.lineTo(w - sideW, h);
    ctx.stroke();

    const cx = DEVICE_CUTOUT_RECT.left * w;
    const cy = DEVICE_CUTOUT_RECT.top * h;
    const cw = (DEVICE_CUTOUT_RECT.right - DEVICE_CUTOUT_RECT.left) * w;
    const ch = (DEVICE_CUTOUT_RECT.bottom - DEVICE_CUTOUT_RECT.top) * h;
    drawRoundedRect(ctx, cx, cy, cw, ch, ch / 2);
    ctx.fillStyle = 'rgba(11, 12, 14, 0.88)';
    ctx.fill();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(244, 246, 249, 0.52)';
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.stroke();
    ctx.restore();
  }

  if (config.showFeed45Guide) {
    drawCropGuide(
      ctx,
      FEED_4_5_RECT.left * w,
      FEED_4_5_RECT.top * h,
      FEED_4_5_RECT.right * w,
      FEED_4_5_RECT.bottom * h,
      strings.labelFeed45,
      isHighContrast,
      false,
      scale,
      widths.guide * scale,
    );
  }

  if (config.showGrid34Guide) {
    drawCropGuide(
      ctx,
      GRID_3_4_RECT.left * w,
      GRID_3_4_RECT.top * h,
      GRID_3_4_RECT.right * w,
      GRID_3_4_RECT.bottom * h,
      strings.labelGrid34,
      isHighContrast,
      true,
      scale,
      widths.guide * scale,
    );
  }

  if (config.showCenterAxis) {
    const centerX = w / 2;
    if (isHighContrast) {
      ctx.save();
      ctx.strokeStyle = 'rgba(11, 12, 14, 0.78)';
      ctx.lineWidth = (widths.guide + 4) * scale;
      ctx.beginPath();
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, h);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
    ctx.lineWidth = widths.guide * 0.85 * scale;
    ctx.setLineDash([18 * scale, 12 * scale]);
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, h);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Safe Zone Box border honoring accent color, thickness & bracket style
  const sx = profile.safeRect.left * w;
  const sy = profile.safeRect.top * h;
  const sw = (profile.safeRect.right - profile.safeRect.left) * w;
  const sh = (profile.safeRect.bottom - profile.safeRect.top) * h;
  const borderW = widths.border * scale;
  const bracketW = widths.bracket * scale;
  const bracketLen = 44 * scale;

  const drawBox = style.bracketStyle !== 'corners';
  const drawBrackets = style.bracketStyle === 'viewfinder' || style.bracketStyle === 'corners';
  const drawCrosshair = style.bracketStyle === 'crosshair';

  if (isHighContrast) {
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 12, 14, 0.86)';
    ctx.lineCap = 'square';
    if (drawBox) {
      ctx.lineWidth = borderW + 5 * scale;
      ctx.strokeRect(sx, sy, sw, sh);
    }
    if (drawBrackets) {
      ctx.lineWidth = bracketW + 5 * scale;
      drawBracketCorners(ctx, sx, sy, sw, sh, bracketLen);
    }
    if (drawCrosshair) {
      ctx.lineWidth = borderW + 4 * scale;
      drawCrosshairTicks(ctx, sx, sy, sw, sh, 20 * scale);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = style.safeAccentColor;
  ctx.lineCap = 'square';
  if (drawBox) {
    ctx.lineWidth = borderW;
    ctx.strokeRect(sx, sy, sw, sh);
  }
  if (drawBrackets) {
    ctx.lineWidth = bracketW;
    drawBracketCorners(ctx, sx, sy, sw, sh, bracketLen);
  }
  if (drawCrosshair) {
    ctx.lineWidth = Math.max(1.5, borderW * 0.85);
    drawCrosshairTicks(ctx, sx, sy, sw, sh, 20 * scale);
  }
  ctx.restore();

  // 5. Optional Placement Test Boxes
  if (config.placementBoxes && config.placementBoxes.length > 0) {
    for (const box of config.placementBoxes) {
      const bx = box.rect.left * w;
      const by = box.rect.top * h;
      const bw = Math.max(10, (box.rect.right - box.rect.left) * w);
      const bh = Math.max(10, (box.rect.bottom - box.rect.top) * h);
      const result = config.collisionResults?.[box.id];
      const isSafe = result ? result.isSafe : true;
      const boxColor = isSafe ? style.safeAccentColor : style.dangerTintColor;

      ctx.save();
      drawRoundedRect(ctx, bx, by, bw, bh, 12 * scale);
      ctx.fillStyle = box.hasBackdrop
        ? isHighContrast
          ? 'rgba(11, 12, 14, 0.86)'
          : 'rgba(11, 12, 14, 0.72)'
        : hexToRgba(boxColor, 0.14);
      ctx.fill();

      ctx.lineWidth = Math.max(1.5, 3.5 * scale);
      ctx.strokeStyle = boxColor;
      if (!isSafe) {
        ctx.setLineDash([10 * scale, 6 * scale]);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Clip and render real box.text
      ctx.save();
      drawRoundedRect(ctx, bx, by, bw, bh, 12 * scale);
      ctx.clip();
      const pad = 12 * scale;
      const fontSize = Math.max(9, Math.round(30 * Math.max(0.5, box.fontSizeScale || 1) * scale));
      ctx.font = `700 ${fontSize}px "Inter", "JetBrains Mono", system-ui, sans-serif`;
      ctx.fillStyle = '#F4F6F9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = wrapTextLines(ctx, box.text || box.kind, Math.max(20, bw - pad * 2));
      const lineHeight = fontSize * 1.22;
      const totalH = lines.length * lineHeight;
      let lineY = by + bh / 2 - totalH / 2 + lineHeight / 2;
      for (const line of lines) {
        ctx.fillText(line, bx + bw / 2, lineY);
        lineY += lineHeight;
      }
      ctx.restore();

      const badgeText = isSafe ? 'SAFE' : `HIT ${result?.collisions.length ?? 1}`;
      drawTagPill(
        ctx,
        badgeText,
        bx + 8 * scale,
        Math.max(4 * scale, by - 32 * scale),
        'rgba(11, 12, 14, 0.88)',
        boxColor,
        Math.max(8, 16 * scale),
        scale * 0.8,
      );
      ctx.restore();
    }
  }

  // 5b. Optional active timed subtitle preview / burn-in
  if (config.activeSubtitle && config.activeSubtitle.text.trim().length > 0) {
    drawSubtitleOnCanvas(
      ctx,
      w,
      h,
      config.activeSubtitle.text,
      config.activeSubtitle.style,
      Boolean(config.activeSubtitle.isColliding),
    );
  }

  // 6. Safe zone readout pill (honoring unitMode)
  const safeLabel = formatSafeZoneLabel(profile, strings, style.unitMode);
  drawTagPill(
    ctx,
    safeLabel,
    sx + 16 * scale,
    sy + 18 * scale,
    'rgba(11, 12, 14, 0.84)',
    style.safeAccentColor,
    Math.max(10, 24 * scale),
    scale,
  );

  // 7. Optional watermark / brand tag
  if (drawWatermark) {
    const watermarkLabel = resolveWatermarkLabel(config, strings, style);
    if (watermarkLabel) {
      drawTagPill(
        ctx,
        watermarkLabel,
        24 * scale,
        24 * scale,
        'rgba(11, 12, 14, 0.78)',
        '#F4F6F9',
        Math.max(9, 22 * scale),
        scale,
      );
    }
  }
}

function formatToMimeType(format: ExportImageFormat): string {
  switch (format) {
    case 'webp':
      return 'image/webp';
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
    default:
      return 'image/png';
  }
}

function drawBeforeAfterSplitOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: ExportOverlayConfig,
  strings: ExportStrings,
): void {
  const splitX = Math.round(w / 2);
  const scale = w / EXPORT_WIDTH;

  // Draw overlay only on the right half ("AFTER")
  ctx.save();
  ctx.beginPath();
  ctx.rect(splitX, 0, w - splitX, h);
  ctx.clip();
  drawSafeZoneOverlayOnCanvas(ctx, w, h, config, strings, true);
  ctx.restore();

  // Crisp divider line + center handle
  const style = resolveOverlayStyle(config.personalization);
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, 4 * scale);
  ctx.beginPath();
  ctx.moveTo(splitX, 0);
  ctx.lineTo(splitX, h);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(splitX, h / 2, 22 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#0B0C0E';
  ctx.fill();
  ctx.strokeStyle = style.safeAccentColor;
  ctx.lineWidth = Math.max(1.5, 3.5 * scale);
  ctx.stroke();

  drawTagPill(
    ctx,
    'BEFORE',
    28 * scale,
    h - 92 * scale,
    'rgba(11, 12, 14, 0.86)',
    '#F4F6F9',
    Math.max(10, 22 * scale),
    scale,
  );
  drawTagPill(
    ctx,
    'AFTER',
    w - 28 * scale,
    h - 92 * scale,
    'rgba(11, 12, 14, 0.86)',
    style.safeAccentColor,
    Math.max(10, 22 * scale),
    scale,
    true,
  );
  ctx.restore();
}

export async function exportRasterTemplate(
  source: ExportSource,
  config: ExportOverlayConfig,
  strings: ExportStrings,
  opts: ExportRasterOptions,
): Promise<ExportResult> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const targetW = config.width && config.width > 0 ? Math.round(config.width) : EXPORT_WIDTH;
  const targetH = config.height && config.height > 0 ? Math.round(config.height) : EXPORT_HEIGHT;

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  if (opts.format === 'jpeg' && source.kind === 'transparent') {
    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, targetW, targetH);
  }

  await drawMediaSourceToCanvas(ctx, source, targetW, targetH, {
    reframeMode: config.reframeMode,
    reframeColor: config.reframeColor,
    safeRect: config.profile.safeRect,
  });

  if (opts.beforeAfterSplit) {
    drawBeforeAfterSplitOverlay(ctx, targetW, targetH, config, strings);
  } else {
    drawSafeZoneOverlayOnCanvas(ctx, targetW, targetH, config, strings, true);
  }

  const mimeType = formatToMimeType(opts.format);
  const quality = opts.format === 'png' ? undefined : 0.92;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error(`${opts.format.toUpperCase()} encoding failed`));
      },
      mimeType,
      quality,
    );
  });

  const ext = opts.format === 'jpeg' ? 'jpg' : opts.format;
  const fileName = buildExportFileName(
    config.profile.mode,
    ext,
    opts.beforeAfterSplit ? 'split' : undefined,
    targetW,
    targetH,
  );
  const objectUrl = URL.createObjectURL(blob);

  return {
    fileName,
    blob,
    objectUrl,
    isTransparentTemplate: source.kind === 'transparent' && opts.format !== 'jpeg',
    mimeType: blob.type || mimeType,
    sizeBytes: blob.size,
    format: opts.format,
  };
}

export async function exportPngTemplate(
  source: ExportSource,
  config: ExportOverlayConfig,
  strings: ExportStrings,
): Promise<ExportResult> {
  return exportRasterTemplate(source, config, strings, { format: 'png' });
}

export function triggerFileDownload(blobOrUrl: Blob | string, fileName: string): void {
  const isBlob = typeof blobOrUrl !== 'string';
  const href = isBlob ? URL.createObjectURL(blobOrUrl) : blobOrUrl;
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  if (isBlob) {
    setTimeout(() => URL.revokeObjectURL(href), 1500);
  }
}

export function triggerPngDownload(result: ExportResult): void {
  triggerFileDownload(result.objectUrl, result.fileName);
}
