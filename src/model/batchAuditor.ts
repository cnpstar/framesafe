import { analyzeImageDataRegion, type ReadabilityRating } from './contrastAnalyzer';
import { computePrePublishAudit } from './prePublishAudit';
import type { SafeZoneProfile } from './safeZoneProfiles';
import { analyzeFrameDangerSpill } from './temporalScanner';

export interface BatchAuditItem {
  id: string;
  fileName: string;
  kind: 'image' | 'video';
  width: number;
  height: number;
  durationSec?: number;
  aspectText: string;
  isVertical916: boolean;
  isLowRes: boolean;
  contrastRating: ReadabilityRating;
  spillScore: number;
  readinessScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  status: 'pass' | 'warn' | 'fail';
  thumbnailDataUrl: string;
  file: File;
}

const THUMB_WIDTH = 180;
const THUMB_HEIGHT = 320;
const VIDEO_META_TIMEOUT_MS = 2500;
const IMAGE_LOAD_TIMEOUT_MS = 5000;
const VERTICAL_916_TOLERANCE = 0.04;

function isVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true;
  if (file.type.startsWith('image/')) return false;
  return /\.(mp4|mov|webm|m4v|mkv|ogv)$/i.test(file.name);
}

function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '—';
  const ratio = width / height;
  const known: Array<{ ratio: number; label: string }> = [
    { ratio: 9 / 16, label: '9:16' },
    { ratio: 4 / 5, label: '4:5' },
    { ratio: 3 / 4, label: '3:4' },
    { ratio: 2 / 3, label: '2:3' },
    { ratio: 1, label: '1:1' },
    { ratio: 4 / 3, label: '4:3' },
    { ratio: 16 / 9, label: '16:9' },
  ];

  for (const preset of known) {
    if (Math.abs(ratio - preset.ratio) <= 0.035) {
      return preset.label;
    }
  }
  return `${ratio.toFixed(2)}:1`;
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(result);
    };
    const timer = setTimeout(() => finish(null), IMAGE_LOAD_TIMEOUT_MS);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

function waitVideoEvent(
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

function drawCoverAndInspect(
  source: HTMLImageElement | HTMLVideoElement,
  sourceWidth: number,
  sourceHeight: number,
  profile: SafeZoneProfile,
): {
  thumbnailDataUrl: string;
  contrastRating: ReadabilityRating;
  spillScore: number;
} {
  const canvas = document.createElement('canvas');
  canvas.width = THUMB_WIDTH;
  canvas.height = THUMB_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || sourceWidth <= 0 || sourceHeight <= 0) {
    return {
      thumbnailDataUrl: '',
      contrastRating: 'POOR',
      spillScore: 0,
    };
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

  const scale = Math.max(THUMB_WIDTH / sourceWidth, THUMB_HEIGHT / sourceHeight);
  const drawW = sourceWidth * scale;
  const drawH = sourceHeight * scale;
  const drawX = (THUMB_WIDTH - drawW) / 2;
  const drawY = (THUMB_HEIGHT - drawH) / 2;
  ctx.drawImage(source, drawX, drawY, drawW, drawH);

  let thumbnailDataUrl = '';
  try {
    thumbnailDataUrl = canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    thumbnailDataUrl = '';
  }

  try {
    const imageData = ctx.getImageData(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    const spill = analyzeFrameDangerSpill(imageData.data, THUMB_WIDTH, THUMB_HEIGHT, profile);
    const contrast = analyzeImageDataRegion(
      imageData.data,
      THUMB_WIDTH,
      THUMB_HEIGHT,
      profile.safeRect,
    );
    return {
      thumbnailDataUrl,
      contrastRating: contrast.rating,
      spillScore: spill.spillScore,
    };
  } catch {
    return {
      thumbnailDataUrl,
      contrastRating: 'POOR',
      spillScore: 0,
    };
  }
}

function buildFallbackItem(file: File, id: string, kind: 'image' | 'video'): BatchAuditItem {
  return {
    id,
    fileName: file.name,
    kind,
    width: 0,
    height: 0,
    aspectText: '—',
    isVertical916: false,
    isLowRes: true,
    contrastRating: 'POOR',
    spillScore: 0,
    readinessScore: 0,
    grade: 'D',
    status: 'fail',
    thumbnailDataUrl: '',
    file,
  };
}

async function auditSingleFile(
  file: File,
  index: number,
  profile: SafeZoneProfile,
): Promise<BatchAuditItem> {
  const id = `batch-${index + 1}-${file.size}-${file.lastModified}`;
  const kind: 'image' | 'video' = isVideoFile(file) ? 'video' : 'image';

  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return buildFallbackItem(file, id, kind);
  }

  const objectUrl = URL.createObjectURL(file);
  let video: HTMLVideoElement | null = null;

  try {
    let width = 0;
    let height = 0;
    let durationSec: number | undefined;
    let thumbnailDataUrl = '';
    let contrastRating: ReadabilityRating = 'POOR';
    let spillScore = 0;

    if (kind === 'image') {
      const img = await loadImage(objectUrl);
      if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        return buildFallbackItem(file, id, kind);
      }
      width = img.naturalWidth;
      height = img.naturalHeight;
      const metrics = drawCoverAndInspect(img, width, height, profile);
      thumbnailDataUrl = metrics.thumbnailDataUrl;
      contrastRating = metrics.contrastRating;
      spillScore = metrics.spillScore;
    } else {
      video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      const metaReady = waitVideoEvent(video, 'loadedmetadata', VIDEO_META_TIMEOUT_MS);
      video.src = objectUrl;
      video.load();
      await metaReady;

      if (video.videoWidth <= 0 || video.videoHeight <= 0) {
        return buildFallbackItem(file, id, kind);
      }

      width = video.videoWidth;
      height = video.videoHeight;
      durationSec =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;

      const seekTarget = durationSec ? Math.min(0.5, durationSec * 0.1) : 0;
      if (seekTarget > 0.01 || video.readyState < 2) {
        const seekDone = waitVideoEvent(video, 'seeked', VIDEO_META_TIMEOUT_MS);
        try {
          video.currentTime = seekTarget;
          await seekDone;
        } catch {
          // Fall back to current decoded frame if seeking fails.
        }
      }

      if (video.readyState >= 2) {
        const metrics = drawCoverAndInspect(video, width, height, profile);
        thumbnailDataUrl = metrics.thumbnailDataUrl;
        contrastRating = metrics.contrastRating;
        spillScore = metrics.spillScore;
      }
    }

    const isVertical916 = height > 0 && Math.abs(width / height - 9 / 16) <= VERTICAL_916_TOLERANCE;
    const isLowRes = width < 720 || height < 1280;
    const aspectText = formatAspectRatio(width, height);

    const audit = computePrePublishAudit({
      isVertical916,
      activeCollisionsOk: spillScore < 45,
      crossPlatformSafeOk: spillScore < 28 && !isLowRes,
      hook3sChecked: kind === 'video' ? Boolean(durationSec && durationSec >= 0.5) : true,
      coverGuidesChecked: isVertical916,
      contrastOk: contrastRating !== 'POOR',
      boxCount: 0,
    });

    const status: BatchAuditItem['status'] =
      audit.score >= 80 && !isLowRes ? 'pass' : audit.score >= 55 ? 'warn' : 'fail';

    return {
      id,
      fileName: file.name,
      kind,
      width,
      height,
      durationSec,
      aspectText,
      isVertical916,
      isLowRes,
      contrastRating,
      spillScore,
      readinessScore: audit.score,
      grade: audit.grade,
      status,
      thumbnailDataUrl,
      file,
    };
  } catch {
    return buildFallbackItem(file, id, kind);
  } finally {
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    URL.revokeObjectURL(objectUrl);
  }
}

export async function auditMediaFilesBatch(
  files: File[],
  profile: SafeZoneProfile,
  onItemDone?: (item: BatchAuditItem, completed: number, total: number) => void,
): Promise<BatchAuditItem[]> {
  const results: BatchAuditItem[] = [];
  const total = files.length;

  for (let i = 0; i < total; i++) {
    const item = await auditSingleFile(files[i], i, profile);
    results.push(item);
    onItemDone?.(item, i + 1, total);
  }

  return results;
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBatchReportCsv(items: BatchAuditItem[]): string {
  const header = [
    'File Name',
    'Type',
    'Width',
    'Height',
    'Duration (s)',
    'Aspect',
    'Vertical 9:16',
    'Low Res',
    'Contrast',
    'Spill Score',
    'Readiness Score',
    'Grade',
    'Status',
  ];

  const rows = items.map((item) =>
    [
      item.fileName,
      item.kind,
      item.width,
      item.height,
      item.durationSec === undefined ? '' : item.durationSec.toFixed(2),
      item.aspectText,
      item.isVertical916 ? 'Yes' : 'No',
      item.isLowRes ? 'Yes' : 'No',
      item.contrastRating,
      item.spillScore,
      item.readinessScore,
      item.grade,
      item.status.toUpperCase(),
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeImageDataUrl(url: string): boolean {
  return /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url);
}

export function exportBatchReportHtml(
  items: BatchAuditItem[],
  brandName: string,
  platformLabel: string,
): string {
  const safeBrand = escapeHtml(brandName || 'FrameSafe Studio');
  const safePlatform = escapeHtml(platformLabel || 'Vertical 9:16');
  const passCount = items.filter((item) => item.status === 'pass').length;
  const warnCount = items.filter((item) => item.status === 'warn').length;
  const failCount = items.filter((item) => item.status === 'fail').length;
  const avgScore =
    items.length > 0
      ? Math.round(items.reduce((sum, item) => sum + item.readinessScore, 0) / items.length)
      : 0;
  const generatedAt = escapeHtml(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC');

  const rowsHtml = items
    .map((item) => {
      const safeName = escapeHtml(item.fileName);
      const safeKind = escapeHtml(item.kind.toUpperCase());
      const safeAspect = escapeHtml(item.aspectText);
      const safeContrast = escapeHtml(item.contrastRating.replace(/_/g, ' '));
      const safeGrade = escapeHtml(item.grade);
      const safeStatus = escapeHtml(item.status);
      const durationText =
        item.durationSec !== undefined ? `${item.durationSec.toFixed(1)}s` : 'Still';
      const thumbMarkup = isSafeImageDataUrl(item.thumbnailDataUrl)
        ? `<img src="${item.thumbnailDataUrl}" alt="${safeName}" class="thumb" />`
        : `<div class="thumb thumb-empty">${safeKind}</div>`;
      const flags = [
        item.isVertical916 ? '<span class="chip ok">9:16</span>' : '<span class="chip warn">Crop</span>',
        item.isLowRes ? '<span class="chip fail">Low Res</span>' : '<span class="chip ok">HD+</span>',
      ].join(' ');

      return `<tr>
        <td class="asset-cell">
          ${thumbMarkup}
          <div>
            <div class="file-name">${safeName}</div>
            <div class="meta">${safeKind} · ${item.width}×${item.height} · ${escapeHtml(durationText)} · ${safeAspect}</div>
          </div>
        </td>
        <td>${flags}</td>
        <td>${item.spillScore}/100</td>
        <td>${safeContrast}</td>
        <td><strong>${item.readinessScore}</strong> <span class="grade">${safeGrade}</span></td>
        <td><span class="status status-${safeStatus}">${safeStatus.toUpperCase()}</span></td>
      </tr>`;
    })
    .join('\n');

  const emptyState =
    items.length === 0
      ? '<tr><td colspan="6" class="empty">No assets audited in this batch.</td></tr>'
      : rowsHtml;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeBrand} — Batch QA Report (${safePlatform})</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px;
      background: #0a0b0f;
      color: #e8ecf4;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      line-height: 1.45;
    }
    .wrap { max-width: 1120px; margin: 0 auto; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      padding-bottom: 20px;
      border-bottom: 1px solid #222735;
    }
    h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: -0.02em; }
    .subtitle { margin: 0; color: #96a0b5; font-size: 13px; }
    .timestamp { color: #7e889e; font-size: 12px; white-space: nowrap; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 12px;
      margin: 24px 0;
    }
    .stat {
      background: #12151e;
      border: 1px solid #222735;
      border-radius: 12px;
      padding: 14px 16px;
    }
    .stat-label { color: #8c96ad; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; }
    .stat-value { margin-top: 4px; font-size: 24px; font-weight: 700; }
    .stat-value.pass { color: #34d399; }
    .stat-value.warn { color: #fbbf24; }
    .stat-value.fail { color: #fb7185; }
    .card {
      background: #12151e;
      border: 1px solid #222735;
      border-radius: 14px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 12px 14px; text-align: left; border-bottom: 1px solid #1d2230; vertical-align: middle; }
    th {
      background: #171b27;
      color: #96a0b5;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    tr:last-child td { border-bottom: 0; }
    .asset-cell { display: flex; align-items: center; gap: 12px; }
    .thumb {
      width: 36px;
      height: 64px;
      border-radius: 6px;
      object-fit: cover;
      background: #07080b;
      border: 1px solid #282e3f;
      flex-shrink: 0;
    }
    .thumb-empty {
      display: grid;
      place-items: center;
      font-size: 9px;
      color: #7e889e;
    }
    .file-name { font-weight: 600; color: #f3f6fc; word-break: break-word; }
    .meta { font-size: 12px; color: #8c96ad; margin-top: 2px; }
    .chip, .status, .grade {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
    }
    .chip.ok, .status-pass { background: rgba(52, 211, 153, 0.14); color: #6ee7b7; }
    .chip.warn, .status-warn { background: rgba(251, 191, 36, 0.14); color: #fcd34d; }
    .chip.fail, .status-fail { background: rgba(251, 113, 133, 0.14); color: #fda4af; }
    .grade { background: #1e2433; color: #cbd5e1; margin-left: 4px; }
    .empty { text-align: center; color: #8c96ad; padding: 32px; }
    footer { margin-top: 20px; color: #6f788c; font-size: 12px; text-align: right; }
    @media print {
      body { background: #0a0b0f; padding: 12px; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>${safeBrand} — Batch QA Audit</h1>
        <p class="subtitle">Target Platform: ${safePlatform} · 1080×1920 FrameSafe Safe-Zone Verification</p>
      </div>
      <div class="timestamp">${generatedAt}</div>
    </header>
    <section class="stats">
      <div class="stat"><div class="stat-label">Assets Audited</div><div class="stat-value">${items.length}</div></div>
      <div class="stat"><div class="stat-label">Pass</div><div class="stat-value pass">${passCount}</div></div>
      <div class="stat"><div class="stat-label">Warn</div><div class="stat-value warn">${warnCount}</div></div>
      <div class="stat"><div class="stat-label">Fail</div><div class="stat-value fail">${failCount}</div></div>
      <div class="stat"><div class="stat-label">Avg Readiness</div><div class="stat-value">${avgScore}</div></div>
    </section>
    <section class="card">
      <table>
        <thead>
          <tr>
            <th>Asset</th>
            <th>Framing</th>
            <th>Spill Risk</th>
            <th>Contrast</th>
            <th>Score</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${emptyState}
        </tbody>
      </table>
    </section>
    <footer>Generated locally in-browser by FrameSafe Studio · Zero server uploads</footer>
  </div>
</body>
</html>`;
}
