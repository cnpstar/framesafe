import type { AppStrings } from '../i18n/strings';
import {
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  FEED_4_5_RECT,
  GRID_3_4_RECT,
  OverlayVisualMode,
  PLATFORM_FILE_SLUGS,
  PlatformMode,
  rectPixelHeight,
  rectPixelWidth,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';

export type ExportSource =
  | { kind: 'transparent' }
  | { kind: 'sample' }
  | { kind: 'image'; url: string; fillViewport: boolean }
  | { kind: 'video'; videoElement: HTMLVideoElement | null; fillViewport: boolean };

export interface ExportOverlayConfig {
  profile: SafeZoneProfile;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
}

export interface ExportResult {
  fileName: string;
  blob: Blob;
  objectUrl: string;
  isTransparentTemplate: boolean;
}

export class FrameCaptureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrameCaptureError';
  }
}

function buildStandardFileName(mode: PlatformMode): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `framesafe_${PLATFORM_FILE_SLUGS[mode]}_${EXPORT_WIDTH}x${EXPORT_HEIGHT}_${timestamp}.png`;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new FrameCaptureError('Failed to decode image source'));
    img.src = src;
  });
}

function drawMediaFitOrFill(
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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.min(radius, w / 2, h / 2);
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
): void {
  ctx.save();
  ctx.font = `500 ${textSizePx}px "JetBrains Mono", monospace`;
  const metrics = ctx.measureText(text);
  const padH = 16;
  const padV = 10;
  const textHeight = textSizePx * 1.15;
  const pillW = metrics.width + padH * 2;
  const pillH = textHeight + padV * 2;

  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, x, y, pillW, pillH, 12);
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + padH, y + pillH / 2 + 1);
  ctx.restore();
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
): void {
  if (isHighContrast) {
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 12, 14, 0.75)';
    ctx.lineWidth = 7;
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
  ctx.lineWidth = isHighContrast ? 4 : 3;
  ctx.setLineDash([22, 14]);
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.moveTo(left, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();
  ctx.restore();

  const xPos = labelOnRight ? right - 220 : left + 20;
  drawTagPill(ctx, label, xPos, top + 12, 'rgba(11, 12, 14, 0.84)', '#FFB703', 22);
}

function drawSafeZoneOverlayOnExportCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: ExportOverlayConfig,
  strings: AppStrings,
): void {
  const { profile, visualMode } = config;
  const isOutlineOnly = visualMode === OverlayVisualMode.OUTLINE_ONLY;
  const isHighContrast = visualMode === OverlayVisualMode.HIGH_CONTRAST;

  // 1. Danger zones
  const topH = profile.topDangerBottom * h;
  const bottomY = profile.bottomDangerTop * h;
  const rightX = profile.rightDangerLeft * w;
  const rightTopY = profile.rightColumnTop * h;
  const rightBottomY = profile.rightColumnBottom * h;
  const leftW = profile.leftMarginRight * w;

  if (!isOutlineOnly) {
    ctx.save();
    ctx.fillStyle = isHighContrast ? 'rgba(255, 77, 109, 0.45)' : 'rgba(255, 77, 109, 0.28)';
    ctx.fillRect(0, 0, w, topH);
    ctx.fillRect(0, bottomY, w, h - bottomY);
    ctx.fillRect(rightX, rightTopY, w - rightX, Math.max(0, rightBottomY - rightTopY));
    ctx.fillRect(0, topH, leftW, Math.max(0, bottomY - topH));
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = isHighContrast ? 'rgba(255, 77, 109, 0.92)' : 'rgba(255, 77, 109, 0.69)';
    ctx.lineWidth = isHighContrast ? 4 : 2.5;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(0, topH);
    ctx.lineTo(w, topH);
    ctx.moveTo(0, bottomY);
    ctx.lineTo(w, bottomY);
    ctx.stroke();
    ctx.strokeRect(rightX, rightTopY, w - rightX, Math.max(0, rightBottomY - rightTopY));
    ctx.restore();
  }

  // 2. Optional translucent UI chrome simulation
  if (config.showUiSimulation) {
    const chromeFill = isHighContrast ? 'rgba(244, 246, 249, 0.53)' : 'rgba(244, 246, 249, 0.35)';
    const chromeStroke = isHighContrast ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.57)';
    const ctaFill = isHighContrast ? 'rgba(255, 77, 109, 0.73)' : 'rgba(255, 77, 109, 0.51)';

    for (const elem of profile.chromeElements) {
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
          ctx.lineWidth = 3;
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
          drawRoundedRect(ctx, rx, ry, rw, rh, 20);
          ctx.fillStyle = ctaFill;
          ctx.fill();
          ctx.strokeStyle = chromeStroke;
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '500 26px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(strings.labelSponsoredCta, rx + rw / 2, ry + rh / 2);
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

  // 3. Optional 4:5 Feed crop guide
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
    );
  }

  // 4. Optional 3:4 Profile grid crop guide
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
    );
  }

  // 5. Optional vertical center alignment axis
  if (config.showCenterAxis) {
    const centerX = w / 2;
    if (isHighContrast) {
      ctx.save();
      ctx.strokeStyle = 'rgba(11, 12, 14, 0.75)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(centerX, 0);
      ctx.lineTo(centerX, h);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
    ctx.lineWidth = isHighContrast ? 3.5 : 2.5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, h);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Safe Zone Box border + viewfinder corner brackets
  const sx = profile.safeRect.left * w;
  const sy = profile.safeRect.top * h;
  const sw = (profile.safeRect.right - profile.safeRect.left) * w;
  const sh = (profile.safeRect.bottom - profile.safeRect.top) * h;

  if (isHighContrast) {
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 12, 14, 0.84)';
    ctx.lineWidth = 10;
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.restore();
  }

  ctx.save();
  ctx.strokeStyle = '#00E5B0';
  ctx.lineWidth = isHighContrast ? 5.5 : 4;
  ctx.strokeRect(sx, sy, sw, sh);

  const bracketLen = 44;
  ctx.lineWidth = isHighContrast ? 9 : 7.5;
  ctx.lineCap = 'square';
  const sr = sx + sw;
  const sb = sy + sh;

  ctx.beginPath();
  // Top-left
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + bracketLen, sy);
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, sy + bracketLen);
  // Top-right
  ctx.moveTo(sr - bracketLen, sy);
  ctx.lineTo(sr, sy);
  ctx.moveTo(sr, sy);
  ctx.lineTo(sr, sy + bracketLen);
  // Bottom-left
  ctx.moveTo(sx, sb - bracketLen);
  ctx.lineTo(sx, sb);
  ctx.moveTo(sx, sb);
  ctx.lineTo(sx + bracketLen, sb);
  // Bottom-right
  ctx.moveTo(sr - bracketLen, sb);
  ctx.lineTo(sr, sb);
  ctx.moveTo(sr, sb - bracketLen);
  ctx.lineTo(sr, sb);
  ctx.stroke();
  ctx.restore();

  // Safe box pill label
  const safeW = rectPixelWidth(profile.safeRect);
  const safeH = rectPixelHeight(profile.safeRect);
  const safeLabel =
    profile.mode === PlatformMode.COMMON_ALL
      ? strings.labelCommonSafeZone(safeW, safeH)
      : strings.labelSafeZoneBox(safeW, safeH);

  drawTagPill(ctx, safeLabel, sx + 16, sy + 18, 'rgba(11, 12, 14, 0.84)', '#00E5B0', 24);

  // Top-left technical spec tag
  const platformName = strings.platformFull[profile.mode].toUpperCase();
  const specText = strings.labelCanvasWatermark(platformName);
  drawTagPill(ctx, specText, 24, 24, 'rgba(11, 12, 14, 0.76)', '#F4F6F9', 22);
}

export async function exportPngTemplate(
  source: ExportSource,
  config: ExportOverlayConfig,
  strings: AppStrings,
): Promise<ExportResult> {
  // Wait for custom fonts to be ready so canvas labels use JetBrains Mono cleanly
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  switch (source.kind) {
    case 'transparent': {
      ctx.clearRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
      break;
    }
    case 'sample': {
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
      const sampleImg = await loadHtmlImage('/sample_creator_9x16.jpg');
      drawMediaFitOrFill(
        ctx,
        sampleImg,
        sampleImg.naturalWidth,
        sampleImg.naturalHeight,
        EXPORT_WIDTH,
        EXPORT_HEIGHT,
        true,
      );
      break;
    }
    case 'image': {
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
      const photoImg = await loadHtmlImage(source.url);
      drawMediaFitOrFill(
        ctx,
        photoImg,
        photoImg.naturalWidth,
        photoImg.naturalHeight,
        EXPORT_WIDTH,
        EXPORT_HEIGHT,
        source.fillViewport,
      );
      break;
    }
    case 'video': {
      const video = source.videoElement;
      if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
        throw new FrameCaptureError('Video frame is not ready for capture');
      }
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);
      drawMediaFitOrFill(
        ctx,
        video,
        video.videoWidth,
        video.videoHeight,
        EXPORT_WIDTH,
        EXPORT_HEIGHT,
        source.fillViewport,
      );
      break;
    }
  }

  drawSafeZoneOverlayOnExportCanvas(ctx, EXPORT_WIDTH, EXPORT_HEIGHT, config, strings);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('PNG encoding failed'));
    }, 'image/png');
  });

  const fileName = buildStandardFileName(config.profile.mode);
  const objectUrl = URL.createObjectURL(blob);

  return {
    fileName,
    blob,
    objectUrl,
    isTransparentTemplate: source.kind === 'transparent',
  };
}

export function triggerPngDownload(result: ExportResult): void {
  const anchor = document.createElement('a');
  anchor.href = result.objectUrl;
  anchor.download = result.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
