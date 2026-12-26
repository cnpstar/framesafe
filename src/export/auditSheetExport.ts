import { evaluateBoxCollision, type CollisionOptions } from '../model/collisionEngine';
import { EXPORT_HEIGHT, EXPORT_WIDTH, type SafeZoneProfile } from '../model/safeZoneProfiles';
import {
  buildExportFileName,
  drawMediaFitOrFill,
  drawMediaSourceToCanvas,
  drawRoundedRect,
  drawSafeZoneOverlayOnCanvas,
  resolveOverlayStyle,
  resolvePlatformDisplayName,
  type ExportOverlayConfig,
  type ExportResult,
  type ExportSource,
  type ExportStrings,
} from './pngExport';

const SHEET_WIDTH = 1080;
const SHEET_HEIGHT = 2040;
const PANEL_WIDTH = 492;
const PANEL_HEIGHT = 875;
const GUTTER = 24;
const START_X = 36;
const START_Y = 128;
const SEEK_TIMEOUT_MS = 1500;

function formatTimestampBadge(seconds: number): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const tenths = Math.floor((clamped - Math.floor(clamped)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function resolveScoreColor(score: number): string {
  if (score >= 85) return '#00E5B0';
  if (score >= 70) return '#FFB703';
  return '#FF4D6D';
}

function resolveScoreGrade(score: number): string {
  if (score >= 95) return 'A+';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}

function waitForEventWithTimeout(
  target: HTMLVideoElement,
  eventName: string,
  timeoutMs: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      target.removeEventListener(eventName, onOk);
      target.removeEventListener('error', onErr);
      resolve(ok);
    };
    const onOk = () => finish(true);
    const onErr = () => finish(false);
    const timer = setTimeout(() => finish(false), timeoutMs);
    target.addEventListener(eventName, onOk, { once: true });
    target.addEventListener('error', onErr, { once: true });
  });
}

async function seekDetachedVideo(video: HTMLVideoElement, targetSec: number): Promise<boolean> {
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : targetSec;
  const clamped = Math.max(0, Math.min(targetSec, Math.max(0, duration - 0.05)));
  if (Math.abs(video.currentTime - clamped) < 0.02 && video.readyState >= 2) {
    return true;
  }
  const wait = waitForEventWithTimeout(video, 'seeked', SEEK_TIMEOUT_MS);
  try {
    video.currentTime = clamped;
  } catch {
    return false;
  }
  const ok = await wait;
  return ok && video.readyState >= 2;
}

function drawPanelBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  alignRight = false,
): void {
  ctx.save();
  ctx.font = '600 15px "JetBrains Mono", monospace';
  const padH = 11;
  const pillH = 28;
  const pillW = ctx.measureText(text).width + padH * 2;
  const drawX = alignRight ? x - pillW : x;
  ctx.fillStyle = bgColor;
  drawRoundedRect(ctx, drawX, y, pillW, pillH, 7);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, drawX + padH, y + pillH / 2 + 0.5);
  ctx.restore();
}

function countPanelCollisions(profile: SafeZoneProfile, config: ExportOverlayConfig): number {
  const boxes = config.placementBoxes ?? [];
  if (boxes.length === 0) return 0;
  const opts: CollisionOptions = {
    showFeed45Guide: config.showFeed45Guide,
    showGrid34Guide: config.showGrid34Guide,
    showDeviceCrop: Boolean(config.showDeviceCrop),
  };
  let hits = 0;
  for (const box of boxes) {
    const res = evaluateBoxCollision(box, profile, opts);
    if (!res.isSafe) hits += res.collisions.length || 1;
  }
  return hits;
}

function drawTransparentGridBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
): void {
  ctx.fillStyle = '#121418';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1A1E24';
  const cell = 24;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      if ((Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0) {
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }
}

export async function exportAuditContactSheet(
  source: ExportSource,
  config: ExportOverlayConfig,
  allProfiles: SafeZoneProfile[],
  timestampsSec: number[],
  strings: ExportStrings,
  readinessScore?: number,
): Promise<ExportResult> {
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = SHEET_WIDTH;
  canvas.height = SHEET_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  const style = resolveOverlayStyle(config.personalization);

  // Darkroom base canvas
  ctx.fillStyle = '#0B0C0E';
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  // Header
  const brandTitle = (style.watermarkText.trim() || 'FRAMESAFE').toUpperCase();
  const today = new Date().toISOString().slice(0, 10);
  const activeModeName = resolvePlatformDisplayName(config.profile, strings).toUpperCase();
  const isVideoTimeline =
    source.kind === 'video' && Boolean(source.videoElement?.currentSrc || source.videoElement?.src);

  ctx.save();
  ctx.fillStyle = '#F4F6F9';
  ctx.font = '700 32px "Inter", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(brandTitle, START_X, 30);

  ctx.fillStyle = '#9BA3B0';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  const subtitle = isVideoTimeline
    ? `APPROVAL SHEET • ${activeModeName} • 4-FRAME TIMELINE • ${today}`
    : `APPROVAL SHEET • 4-PLATFORM AUDIT • ${today}`;
  ctx.fillText(subtitle, START_X, 74);
  ctx.restore();

  if (typeof readinessScore === 'number' && Number.isFinite(readinessScore)) {
    const score = Math.max(0, Math.min(100, Math.round(readinessScore)));
    const scoreColor = resolveScoreColor(score);
    const grade = resolveScoreGrade(score);
    const pillText = `READINESS ${score}/100 (${grade})`;
    ctx.save();
    ctx.font = '700 20px "JetBrains Mono", monospace';
    const pillW = ctx.measureText(pillText).width + 36;
    const pillH = 52;
    const pillX = SHEET_WIDTH - START_X - pillW;
    const pillY = 38;
    ctx.fillStyle = '#15181E';
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12);
    ctx.fill();
    ctx.strokeStyle = scoreColor;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = scoreColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  // Subtle header divider
  ctx.fillStyle = '#242933';
  ctx.fillRect(START_X, 112, SHEET_WIDTH - START_X * 2, 1.5);

  const panelCoords = [
    { x: START_X, y: START_Y },
    { x: START_X + PANEL_WIDTH + GUTTER, y: START_Y },
    { x: START_X, y: START_Y + PANEL_HEIGHT + GUTTER },
    { x: START_X + PANEL_WIDTH + GUTTER, y: START_Y + PANEL_HEIGHT + GUTTER },
  ];

  if (isVideoTimeline && source.kind === 'video' && source.videoElement) {
    const srcUrl = source.videoElement.currentSrc || source.videoElement.src;
    const detached = document.createElement('video');
    detached.muted = true;
    detached.playsInline = true;
    detached.crossOrigin = 'anonymous';
    detached.preload = 'auto';
    detached.src = srcUrl;

    try {
      if (detached.readyState < 1) {
        await waitForEventWithTimeout(detached, 'loadedmetadata', SEEK_TIMEOUT_MS);
      }
      const dur = Number.isFinite(detached.duration) && detached.duration > 0 ? detached.duration : 10;
      const defaultStamps = [0, dur * 0.25, dur * 0.5, dur * 0.85];
      const stamps = [0, 1, 2, 3].map((i) =>
        typeof timestampsSec[i] === 'number' && Number.isFinite(timestampsSec[i])
          ? timestampsSec[i]
          : defaultStamps[i],
      );

      for (let i = 0; i < 4; i++) {
        const { x, y } = panelCoords[i];
        const ts = stamps[i];
        const seekOk = await seekDetachedVideo(detached, ts);

        ctx.save();
        drawRoundedRect(ctx, x, y, PANEL_WIDTH, PANEL_HEIGHT, 16);
        ctx.clip();
        ctx.translate(x, y);

        ctx.fillStyle = '#0F1115';
        ctx.fillRect(0, 0, PANEL_WIDTH, PANEL_HEIGHT);

        if (seekOk && detached.videoWidth > 0 && detached.videoHeight > 0) {
          drawMediaFitOrFill(
            ctx,
            detached,
            detached.videoWidth,
            detached.videoHeight,
            PANEL_WIDTH,
            PANEL_HEIGHT,
            source.fillViewport,
          );
        } else if (source.videoElement.readyState >= 2 && source.videoElement.videoWidth > 0) {
          drawMediaFitOrFill(
            ctx,
            source.videoElement,
            source.videoElement.videoWidth,
            source.videoElement.videoHeight,
            PANEL_WIDTH,
            PANEL_HEIGHT,
            source.fillViewport,
          );
        }

        drawSafeZoneOverlayOnCanvas(ctx, PANEL_WIDTH, PANEL_HEIGHT, config, strings, false);
        drawPanelBadge(ctx, formatTimestampBadge(ts), 12, 12, 'rgba(11, 12, 14, 0.86)', '#F4F6F9');

        const hits = countPanelCollisions(config.profile, config);
        drawPanelBadge(
          ctx,
          hits === 0 ? 'SAFE' : `${hits} HIT${hits > 1 ? 'S' : ''}`,
          PANEL_WIDTH - 12,
          12,
          'rgba(11, 12, 14, 0.86)',
          hits === 0 ? style.safeAccentColor : style.dangerTintColor,
          true,
        );
        ctx.restore();

        // Crisp panel border
        ctx.save();
        drawRoundedRect(ctx, x, y, PANEL_WIDTH, PANEL_HEIGHT, 16);
        ctx.strokeStyle = '#2A303C';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    } finally {
      detached.pause();
      detached.removeAttribute('src');
      detached.load();
    }
  } else {
    // Pre-render image/sample media once for crisp fast 2x2 reuse
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = PANEL_WIDTH;
    bgCanvas.height = PANEL_HEIGHT;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      if (source.kind === 'transparent') {
        drawTransparentGridBackdrop(bgCtx, PANEL_WIDTH, PANEL_HEIGHT);
      } else {
        await drawMediaSourceToCanvas(bgCtx, source, PANEL_WIDTH, PANEL_HEIGHT);
      }
    }

    const panelProfiles: SafeZoneProfile[] = [];
    const pool = allProfiles.length > 0 ? allProfiles : [config.profile];
    for (let i = 0; i < Math.min(4, pool.length); i++) {
      panelProfiles.push(pool[i]);
    }

    for (let i = 0; i < panelProfiles.length; i++) {
      const profile = panelProfiles[i];
      const { x, y } = panelCoords[i];
      const panelConfig: ExportOverlayConfig = {
        ...config,
        profile,
        showDangerHeatmap: false,
      };

      ctx.save();
      drawRoundedRect(ctx, x, y, PANEL_WIDTH, PANEL_HEIGHT, 16);
      ctx.clip();
      ctx.translate(x, y);

      ctx.drawImage(bgCanvas, 0, 0);
      drawSafeZoneOverlayOnCanvas(ctx, PANEL_WIDTH, PANEL_HEIGHT, panelConfig, strings, false);

      const name = resolvePlatformDisplayName(profile, strings).toUpperCase();
      drawPanelBadge(ctx, name, 12, 12, 'rgba(11, 12, 14, 0.88)', '#F4F6F9');

      const hits = countPanelCollisions(profile, panelConfig);
      drawPanelBadge(
        ctx,
        hits === 0 ? 'SAFE' : `${hits} HIT${hits > 1 ? 'S' : ''}`,
        PANEL_WIDTH - 12,
        12,
        'rgba(11, 12, 14, 0.88)',
        hits === 0 ? style.safeAccentColor : style.dangerTintColor,
        true,
      );
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, x, y, PANEL_WIDTH, PANEL_HEIGHT, 16);
      ctx.strokeStyle = '#2A303C';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Footer
  const footerLineY = START_Y + PANEL_HEIGHT * 2 + GUTTER + 28;
  ctx.fillStyle = '#242933';
  ctx.fillRect(START_X, footerLineY, SHEET_WIDTH - START_X * 2, 1.5);

  ctx.save();
  ctx.fillStyle = '#9BA3B0';
  ctx.font = '500 17px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `REGISTRY v${config.profile.version || '2026.12.1'} • ${EXPORT_WIDTH}×${EXPORT_HEIGHT} SPEC`,
    START_X,
    footerLineY + 42,
  );
  ctx.textAlign = 'right';
  ctx.fillText('100% ON-DEVICE • FRAMESAFE STUDIO', SHEET_WIDTH - START_X, footerLineY + 42);
  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('Audit contact sheet PNG encoding failed'));
    }, 'image/png');
  });

  const fileName = buildExportFileName(config.profile.mode, 'png', 'audit_sheet').replace(
    `${EXPORT_WIDTH}x${EXPORT_HEIGHT}`,
    `${SHEET_WIDTH}x${SHEET_HEIGHT}`,
  );
  const objectUrl = URL.createObjectURL(blob);

  return {
    fileName,
    blob,
    objectUrl,
    isTransparentTemplate: false,
    mimeType: 'image/png',
    sizeBytes: blob.size,
    format: 'png',
  };
}
