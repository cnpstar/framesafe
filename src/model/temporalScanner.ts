import type { PlacementTestBox } from './collisionEngine';
import { analyzeImageDataRegion } from './contrastAnalyzer';
import type { SafeZoneProfile } from './safeZoneProfiles';

export interface FrameSpillMetrics {
  topSpill: number;
  bottomSpill: number;
  rightSpill: number;
  spillScore: number;
  hotZone: 'top' | 'bottom' | 'right' | 'none';
}

export interface TimelineFrameAudit {
  timeSec: number;
  spill: FrameSpillMetrics;
  minContrast: number | null;
  riskScore: number;
  level: 'safe' | 'warn' | 'risk';
}

export interface TemporalScanReport {
  durationSec: number;
  frames: TimelineFrameAudit[];
  maxRiskScore: number;
  riskFrameCount: number;
  topRiskTimestampsSec: number[];
}

const SAMPLE_WIDTH = 180;
const SAMPLE_HEIGHT = 320;
const SEEK_TIMEOUT_MS = 1500;
const HOT_ZONE_THRESHOLD = 20;

function clamp(value: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(max, Math.max(min, value));
}

function emptySpillMetrics(): FrameSpillMetrics {
  return {
    topSpill: 0,
    bottomSpill: 0,
    rightSpill: 0,
    spillScore: 0,
    hotZone: 'none',
  };
}

function toRelativeSpillScore(bandEnergy: number, centerEnergy: number): number {
  if (bandEnergy <= 0) return 0;
  const raw = (bandEnergy / (centerEnergy + 0.18)) * 40;
  return Math.round(clamp(raw, 0, 100));
}

export function analyzeFrameDangerSpill(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  profile: SafeZoneProfile,
): FrameSpillMetrics {
  if (width < 3 || height < 3 || rgba.length < width * height * 4) {
    return emptySpillMetrics();
  }

  const pixelCount = width * height;
  const luma = new Float32Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const p = i * 4;
    luma[i] = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
  }

  const topEndY = clamp(Math.round(profile.topDangerBottom * height), 0, height);
  const bottomStartY = clamp(Math.round(profile.bottomDangerTop * height), 0, height);
  const rightStartX = clamp(Math.round(profile.rightDangerLeft * width), 0, width);
  const rightColTopY = clamp(Math.round(profile.rightColumnTop * height), 0, height);
  const rightColBottomY = clamp(Math.round(profile.rightColumnBottom * height), rightColTopY, height);

  const safeLeftX = clamp(Math.round(profile.safeRect.left * width), 0, width);
  const safeRightX = clamp(Math.round(profile.safeRect.right * width), safeLeftX, width);
  const safeTopY = clamp(Math.round(profile.safeRect.top * height), 0, height);
  const safeBottomY = clamp(Math.round(profile.safeRect.bottom * height), safeTopY, height);

  let topSum = 0;
  let topCount = 0;
  let bottomSum = 0;
  let bottomCount = 0;
  let rightSum = 0;
  let rightCount = 0;
  let centerSum = 0;
  let centerCount = 0;

  for (let y = 1; y < height - 1; y++) {
    const rowAbove = (y - 1) * width;
    const rowCurr = y * width;
    const rowBelow = (y + 1) * width;

    const inTop = y < topEndY;
    const inBottom = y >= bottomStartY;
    const inRightBandY = y >= rightColTopY && y < rightColBottomY;
    const inCenterY = y >= safeTopY && y < safeBottomY;

    for (let x = 1; x < width - 1; x++) {
      const tl = luma[rowAbove + x - 1];
      const tc = luma[rowAbove + x];
      const tr = luma[rowAbove + x + 1];
      const ml = luma[rowCurr + x - 1];
      const mr = luma[rowCurr + x + 1];
      const bl = luma[rowBelow + x - 1];
      const bc = luma[rowBelow + x];
      const br = luma[rowBelow + x + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.hypot(gx, gy);

      if (inTop) {
        topSum += mag;
        topCount += 1;
      }
      if (inBottom) {
        bottomSum += mag;
        bottomCount += 1;
      }
      if (inRightBandY && x >= rightStartX) {
        rightSum += mag;
        rightCount += 1;
      }
      if (inCenterY && x >= safeLeftX && x < safeRightX) {
        centerSum += mag;
        centerCount += 1;
      }
    }
  }

  const centerEnergy = centerCount > 0 ? centerSum / centerCount : 0;
  const topEnergy = topCount > 0 ? topSum / topCount : 0;
  const bottomEnergy = bottomCount > 0 ? bottomSum / bottomCount : 0;
  const rightEnergy = rightCount > 0 ? rightSum / rightCount : 0;

  const topSpill = toRelativeSpillScore(topEnergy, centerEnergy);
  const bottomSpill = toRelativeSpillScore(bottomEnergy, centerEnergy);
  const rightSpill = toRelativeSpillScore(rightEnergy, centerEnergy);

  const spillScore = Math.max(topSpill, bottomSpill, rightSpill);
  let hotZone: FrameSpillMetrics['hotZone'] = 'none';

  if (spillScore >= HOT_ZONE_THRESHOLD) {
    if (bottomSpill >= topSpill && bottomSpill >= rightSpill) {
      hotZone = 'bottom';
    } else if (topSpill >= rightSpill) {
      hotZone = 'top';
    } else {
      hotZone = 'right';
    }
  }

  return {
    topSpill,
    bottomSpill,
    rightSpill,
    spillScore,
    hotZone,
  };
}

function waitForVideoEvent(
  video: HTMLVideoElement,
  eventName: 'loadedmetadata' | 'seeked',
  timeoutMs: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeEventListener(eventName, onOk);
      video.removeEventListener('error', onErr);
      resolve(ok);
    };
    const onOk = () => finish(true);
    const onErr = () => finish(false);
    const timer = setTimeout(() => finish(false), timeoutMs);

    video.addEventListener(eventName, onOk, { once: true });
    video.addEventListener('error', onErr, { once: true });
  });
}

function computeSampleTimestamps(durationSec: number, sampleCount: number): number[] {
  const count = Math.max(1, Math.min(60, Math.round(sampleCount)));
  if (count === 1) return [0];

  const maxSeek = Math.max(0, durationSec - Math.min(0.05, durationSec * 0.02));
  const timestamps: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = (maxSeek * i) / (count - 1);
    timestamps.push(Math.round(t * 100) / 100);
  }
  return timestamps;
}

export async function scanVideoTimeline(
  videoSrcUrl: string,
  durationSec: number,
  profile: SafeZoneProfile,
  boxes: PlacementTestBox[],
  fillViewport: boolean,
  sampleCount = 12,
  onProgress?: (pct: number) => void,
): Promise<TemporalScanReport> {
  const safeInputDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;

  if (typeof document === 'undefined' || !videoSrcUrl) {
    return {
      durationSec: safeInputDuration,
      frames: [],
      maxRiskScore: 0,
      riskFrameCount: 0,
      topRiskTimestampsSec: [],
    };
  }

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  if (!videoSrcUrl.startsWith('blob:') && !videoSrcUrl.startsWith('data:')) {
    video.crossOrigin = 'anonymous';
  }

  const frames: TimelineFrameAudit[] = [];

  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_WIDTH;
    canvas.height = SAMPLE_HEIGHT;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        durationSec: safeInputDuration,
        frames: [],
        maxRiskScore: 0,
        riskFrameCount: 0,
        topRiskTimestampsSec: [],
      };
    }

    const metadataPromise = waitForVideoEvent(video, 'loadedmetadata', SEEK_TIMEOUT_MS);
    video.src = videoSrcUrl;
    video.load();
    await metadataPromise;

    const effectiveDuration =
      safeInputDuration > 0
        ? safeInputDuration
        : Number.isFinite(video.duration) && video.duration > 0
          ? video.duration
          : 0;

    if (effectiveDuration <= 0 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return {
        durationSec: effectiveDuration,
        frames: [],
        maxRiskScore: 0,
        riskFrameCount: 0,
        topRiskTimestampsSec: [],
      };
    }

    const timestamps = computeSampleTimestamps(effectiveDuration, sampleCount);

    for (let i = 0; i < timestamps.length; i++) {
      const timeSec = timestamps[i];
      if (Math.abs(video.currentTime - timeSec) >= 0.01 || video.readyState < 2) {
        const seekPromise = waitForVideoEvent(video, 'seeked', SEEK_TIMEOUT_MS);
        try {
          video.currentTime = timeSec;
          await seekPromise;
        } catch {
          // Proceed with best available frame or skip if video is not ready.
        }
      }

      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);

        const scale = fillViewport
          ? Math.max(SAMPLE_WIDTH / video.videoWidth, SAMPLE_HEIGHT / video.videoHeight)
          : Math.min(SAMPLE_WIDTH / video.videoWidth, SAMPLE_HEIGHT / video.videoHeight);

        const drawW = video.videoWidth * scale;
        const drawH = video.videoHeight * scale;
        const drawX = (SAMPLE_WIDTH - drawW) / 2;
        const drawY = (SAMPLE_HEIGHT - drawH) / 2;

        try {
          ctx.drawImage(video, drawX, drawY, drawW, drawH);
          const imageData = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
          const spill = analyzeFrameDangerSpill(
            imageData.data,
            SAMPLE_WIDTH,
            SAMPLE_HEIGHT,
            profile,
          );

          let minContrast: number | null = null;
          for (const box of boxes) {
            const c = analyzeImageDataRegion(
              imageData.data,
              SAMPLE_WIDTH,
              SAMPLE_HEIGHT,
              box.rect,
            ).bestContrast;
            minContrast = minContrast === null ? c : Math.min(minContrast, c);
          }

          const contrastPenalty =
            minContrast === null ? 0 : minContrast < 3.0 ? 55 : minContrast < 4.5 ? 25 : 0;
          const riskScore = Math.round(
            clamp(
              Math.max(spill.spillScore, spill.spillScore * 0.65 + contrastPenalty * 0.7),
              0,
              100,
            ),
          );
          const level: TimelineFrameAudit['level'] =
            riskScore >= 60 ? 'risk' : riskScore >= 30 ? 'warn' : 'safe';

          frames.push({
            timeSec,
            spill,
            minContrast: minContrast === null ? null : Math.round(minContrast * 100) / 100,
            riskScore,
            level,
          });
        } catch {
          // Cross-origin tainted frame or canvas readback error; skip gracefully.
        }
      }

      onProgress?.(Math.round(((i + 1) / timestamps.length) * 100));
    }

    const maxRiskScore = frames.reduce((max, f) => Math.max(max, f.riskScore), 0);
    const riskFrameCount = frames.filter((f) => f.level === 'risk').length;
    const topRiskTimestampsSec = frames
      .filter((f) => f.level !== 'safe')
      .slice()
      .sort((a, b) => b.riskScore - a.riskScore || a.timeSec - b.timeSec)
      .slice(0, 3)
      .map((f) => f.timeSec);

    return {
      durationSec: effectiveDuration,
      frames,
      maxRiskScore,
      riskFrameCount,
      topRiskTimestampsSec,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}
