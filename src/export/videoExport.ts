import {
  getActiveSubtitleCue,
  type SubtitleCue,
  type SubtitleStyleConfig,
} from '../model/subtitleEngine';
import {
  buildExportFileName,
  drawMediaWithReframe,
  drawSafeZoneOverlayOnCanvas,
  drawSubtitleOnCanvas,
  type ExportOverlayConfig,
  type ExportResult,
  type ExportStrings,
} from './pngExport';

const MAX_EXPORT_DURATION_SEC = 90;
const RECORD_FPS = 30;

function pickSupportedVideoMime(): { mimeType: string; ext: 'mp4' | 'webm'; useExplicitMime: boolean } {
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const candidate of candidates) {
      if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
        return { ...candidate, useExplicitMime: true };
      }
    }
  }
  return { mimeType: 'video/webm', ext: 'webm', useExplicitMime: false };
}

function createAbortError(): Error {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('Video export aborted', 'AbortError');
  }
  const err = new Error('Video export aborted');
  err.name = 'AbortError';
  return err;
}

function waitForDetachedVideoReady(video: HTMLVideoElement, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const cleanup = () => {
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
    };

    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        cleanup();
        resolve();
      }
    };

    const onError = () => {
      cleanup();
      reject(new Error('Failed to load detached video source for review export'));
    };

    const onAbort = () => {
      cleanup();
      reject(createAbortError());
    };

    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);
    video.addEventListener('error', onError);
    signal?.addEventListener('abort', onAbort, { once: true });

    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      cleanup();
      resolve();
    }
  });
}

export async function exportBurnedInReviewVideo(opts: {
  videoElement: HTMLVideoElement;
  config: ExportOverlayConfig;
  strings: ExportStrings;
  subtitleCues?: SubtitleCue[];
  subtitleStyle?: SubtitleStyleConfig;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<ExportResult> {
  const { videoElement, config, strings, subtitleCues, subtitleStyle, onProgress, signal } = opts;

  if (signal?.aborted) {
    throw createAbortError();
  }

  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('Burned-in video export requires a browser with MediaRecorder support');
  }

  const canvas = document.createElement('canvas');
  if (typeof canvas.captureStream !== 'function') {
    throw new Error('Burned-in video export requires HTMLCanvasElement.captureStream() support');
  }

  const srcUrl = videoElement.currentSrc || videoElement.src;
  if (!srcUrl) {
    throw new Error('No video source available to export');
  }

  const outW = config.width && config.width >= 1080 ? 1080 : 720;
  const outH = outW === 1080 ? 1920 : 1280;
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for video export');
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const detached = document.createElement('video');
  detached.crossOrigin = 'anonymous';
  detached.muted = true;
  detached.playsInline = true;
  detached.preload = 'auto';
  detached.src = srcUrl;

  let stream: MediaStream | null = null;
  let rafId = 0;
  let safetyTimer: ReturnType<typeof setTimeout> | null = null;
  let recorder: MediaRecorder | null = null;
  let onAbortListener: (() => void) | null = null;

  try {
    await waitForDetachedVideoReady(detached, signal);

    if (signal?.aborted) {
      throw createAbortError();
    }

    const durationSec =
      Number.isFinite(detached.duration) && detached.duration > 0
        ? Math.min(detached.duration, MAX_EXPORT_DURATION_SEC)
        : MAX_EXPORT_DURATION_SEC;

    const baseOverlayConfig: ExportOverlayConfig = {
      ...config,
      width: outW,
      height: outH,
      // Dynamic timed cues are rendered per-frame when subtitleCues/subtitleStyle are provided.
      activeSubtitle: subtitleCues && subtitleStyle ? null : config.activeSubtitle,
    };

    const paintCurrentFrame = () => {
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, outW, outH);

      drawMediaWithReframe(
        ctx,
        detached,
        detached.videoWidth,
        detached.videoHeight,
        outW,
        outH,
        true,
        config.reframeMode ?? 'none',
        config.reframeColor,
        config.profile.safeRect,
      );

      drawSafeZoneOverlayOnCanvas(ctx, outW, outH, baseOverlayConfig, strings, true);

      if (subtitleCues && subtitleStyle && subtitleCues.length > 0) {
        const activeCue = getActiveSubtitleCue(subtitleCues, detached.currentTime);
        if (activeCue && activeCue.text.trim()) {
          drawSubtitleOnCanvas(ctx, outW, outH, activeCue.text, subtitleStyle, false);
        }
      }
    };

    const { mimeType, ext, useExplicitMime } = pickSupportedVideoMime();
    stream = canvas.captureStream(RECORD_FPS);
    const chunks: BlobPart[] = [];

    const recorderOptions: MediaRecorderOptions = useExplicitMime
      ? { mimeType, videoBitsPerSecond: outW >= 1080 ? 6_000_000 : 3_500_000 }
      : { videoBitsPerSecond: outW >= 1080 ? 6_000_000 : 3_500_000 };
    recorder = new MediaRecorder(stream, recorderOptions);

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    let finished = false;
    let abortedError: Error | null = null;

    const blobPromise = new Promise<Blob>((resolve, reject) => {
      if (!recorder) {
        reject(new Error('MediaRecorder initialization failed'));
        return;
      }
      recorder.onerror = () => {
        reject(new Error('MediaRecorder encountered an encoding error'));
      };
      recorder.onstop = () => {
        if (abortedError) {
          reject(abortedError);
          return;
        }
        const finalMime = recorder?.mimeType || mimeType;
        resolve(new Blob(chunks, { type: finalMime }));
      };
    });

    const stopRecording = () => {
      if (finished) return;
      finished = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      detached.pause();
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
    };

    onAbortListener = () => {
      abortedError = createAbortError();
      stopRecording();
    };
    signal?.addEventListener('abort', onAbortListener, { once: true });

    detached.currentTime = 0;
    paintCurrentFrame();
    onProgress?.(0);

    recorder.start(100);
    await detached.play();

    safetyTimer = setTimeout(() => {
      stopRecording();
    }, (MAX_EXPORT_DURATION_SEC + 5) * 1000);

    const onEnded = () => {
      paintCurrentFrame();
      stopRecording();
    };
    detached.addEventListener('ended', onEnded, { once: true });

    const tick = () => {
      if (finished) return;
      if (signal?.aborted) {
        abortedError = createAbortError();
        stopRecording();
        return;
      }

      paintCurrentFrame();
      const elapsed = Math.max(0, Math.min(durationSec, detached.currentTime));
      onProgress?.(Math.min(99, Math.round((elapsed / Math.max(0.1, durationSec)) * 100)));

      if (detached.ended || detached.currentTime >= MAX_EXPORT_DURATION_SEC) {
        stopRecording();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    let blob: Blob;
    try {
      blob = await blobPromise;
    } finally {
      detached.removeEventListener('ended', onEnded);
    }

    onProgress?.(100);
    const resolvedMime = blob.type || mimeType;
    const fileName = buildExportFileName(config.profile.mode, ext, 'review', outW, outH);
    const objectUrl = URL.createObjectURL(blob);

    return {
      fileName,
      blob,
      objectUrl,
      isTransparentTemplate: false,
      mimeType: resolvedMime,
      sizeBytes: blob.size,
      format: 'video',
    };
  } finally {
    if (rafId) {
      cancelAnimationFrame(rafId);
    }
    if (safetyTimer) {
      clearTimeout(safetyTimer);
    }
    if (onAbortListener && signal) {
      signal.removeEventListener('abort', onAbortListener);
    }
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore recorder teardown race.
      }
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    detached.pause();
    detached.removeAttribute('src');
    detached.load();
  }
}
