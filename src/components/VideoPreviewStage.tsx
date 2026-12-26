import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  ChevronsLeftRight,
  Eye,
  EyeOff,
  Layers,
  LayoutGrid,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  Smartphone,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { StudioPersonalization } from '../data/personalization';
import type { StudioViewMode } from '../data/studioPreferences';
import type { AppStrings } from '../i18n/strings';
import type { AudioAnalysisResult } from '../model/audioAnalyzer';
import type {
  BoxCollisionResult,
  CollisionOptions,
  PlacementTestBox,
} from '../model/collisionEngine';
import {
  ASPECT_RATIO_9_16,
  type DeviceVariant,
  type LiveUiSkinData,
  type NormalizedRect,
  type OverlayVisualMode,
  type PlatformMode,
  type ReframeBackdropMode,
  type SafeZoneProfile,
  type UiSkinMode,
} from '../model/safeZoneProfiles';
import type { SubtitleStyleConfig } from '../model/subtitleEngine';
import type { TemporalScanReport } from '../model/temporalScanner';
import { MatrixPreviewStage } from './MatrixPreviewStage';
import { PlacementBoxesOverlay } from './PlacementBoxesOverlay';
import { SafeZoneCanvasOverlay } from './SafeZoneCanvasOverlay';

const HOOK_MARKER_SEC = 3;
const FRAME_STEP_SEC = 0.1;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const SPEED_OPTIONS = [0.5, 1.0, 1.5] as const;

export type SelectedMedia =
  | { kind: 'sample' }
  | { kind: 'image'; url: string; name: string; width?: number; height?: number }
  | { kind: 'video'; url: string; name: string; width?: number; height?: number; duration?: number };

export interface VideoPreviewStageProps {
  selectedMedia: SelectedMedia;
  profile: SafeZoneProfile;
  allTargetProfiles: SafeZoneProfile[];
  viewMode: StudioViewMode;
  onChangeViewMode: (mode: StudioViewMode) => void;
  onSelectPlatformFromMatrix: (mode: PlatformMode) => void;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  showRuleOfThirds: boolean;
  showSplit5050: boolean;
  showDeviceCrop: boolean;
  showDangerHeatmap: boolean;
  showWipeSlider: boolean;
  wipeFraction: number;
  onWipeFractionChanged: (fraction: number) => void;
  isBeforeAfterPeekActive: boolean;
  onToggleBeforeAfterPeek: () => void;
  fillViewport: boolean;
  personalization: StudioPersonalization;
  isFrameEditMode: boolean;
  selectedChromeId: string | null;
  onSelectChromeElement: (id: string | null) => void;
  onUpdateSafeRect: (rect: NormalizedRect) => void;
  onUpdateChromeRect: (id: string, rect: NormalizedRect) => void;
  placementBoxes: PlacementTestBox[];
  selectedBoxId: string | null;
  collisionResults: Record<string, BoxCollisionResult>;
  multiPlatformMatrix: Record<string, Record<PlatformMode, BoxCollisionResult>>;
  collisionOptions: CollisionOptions;
  onSelectBox: (id: string) => void;
  onUpdateBoxRect: (id: string, rect: NormalizedRect) => void;
  onUpdateBoxText: (id: string, text: string) => void;
  onAutoFixBox: (id: string) => void;
  videoRef: RefObject<HTMLVideoElement | null>;
  onVideoProgress?: (currentTime: number, duration: number, isPlaying: boolean) => void;
  onHook3sChecked?: () => void;
  uiSkinMode?: UiSkinMode;
  onToggleUiSkinMode?: () => void;
  liveSkinData?: LiveUiSkinData;
  deviceVariant?: DeviceVariant;
  isRtlLayout?: boolean;
  onToggleRtlLayout?: () => void;
  reframeMode?: ReframeBackdropMode;
  reframeColor?: string;
  activeSubtitle?: {
    text: string;
    style: SubtitleStyleConfig;
    isColliding: boolean;
  } | null;
  subtitleCollisionTimesSec?: number[];
  temporalScanReport?: TemporalScanReport | null;
  audioAnalysis?: AudioAnalysisResult | null;
  onSeekVideoTo?: (sec: number) => void;
  strings: AppStrings;
  onMediaLoadError: (message: string) => void;
  onDropFile: (file: File) => void;
}

function formatTimecodeTenths(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalTenths = Math.floor(safe * 10);
  const tenths = totalTenths % 10;
  const totalSecs = Math.floor(totalTenths / 10);
  const secs = totalSecs % 60;
  const mins = Math.floor(totalSecs / 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z * 100) / 100));
}

function hexToRgba(hex: string, alpha: number): string {
  const safeAlpha = Math.max(0, Math.min(1, alpha));
  const cleaned = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `rgba(0, 229, 176, ${safeAlpha})`;
  }
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

export function VideoPreviewStage({
  selectedMedia,
  profile,
  allTargetProfiles,
  viewMode,
  onChangeViewMode,
  onSelectPlatformFromMatrix,
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  showRuleOfThirds,
  showSplit5050,
  showDeviceCrop,
  showDangerHeatmap,
  showWipeSlider,
  wipeFraction,
  onWipeFractionChanged,
  isBeforeAfterPeekActive,
  onToggleBeforeAfterPeek,
  fillViewport,
  personalization,
  isFrameEditMode,
  selectedChromeId,
  onSelectChromeElement,
  onUpdateSafeRect,
  onUpdateChromeRect,
  placementBoxes,
  selectedBoxId,
  collisionResults,
  multiPlatformMatrix,
  collisionOptions,
  onSelectBox,
  onUpdateBoxRect,
  onUpdateBoxText,
  onAutoFixBox,
  videoRef,
  onVideoProgress,
  onHook3sChecked,
  uiSkinMode,
  onToggleUiSkinMode,
  liveSkinData,
  deviceVariant,
  isRtlLayout,
  onToggleRtlLayout,
  reframeMode = 'none',
  reframeColor,
  activeSubtitle,
  subtitleCollisionTimesSec,
  temporalScanReport,
  audioAnalysis,
  onSeekVideoTo,
  strings,
  onMediaLoadError,
  onDropFile,
}: VideoPreviewStageProps) {
  const stageAreaRef = useRef<HTMLDivElement | null>(null);
  const viewportFrameRef = useRef<HTMLDivElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const panDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    startPanX: number;
    startPanY: number;
    maxPanX: number;
    maxPanY: number;
  } | null>(null);
  const wipeDragRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const [detectedDims, setDetectedDims] = useState<{ w: number; h: number } | null>(null);

  const videoUrl = selectedMedia.kind === 'video' ? selectedMedia.url : null;
  const mediaKey =
    selectedMedia.kind === 'sample' ? 'sample' : `${selectedMedia.kind}:${selectedMedia.url}`;

  // Reset playback state on new video file
  useEffect(() => {
    setIsPlaying(true);
    setIsMuted(true);
    setCurrentTime(0);
    setDuration(selectedMedia.kind === 'video' && selectedMedia.duration ? selectedMedia.duration : 0);
    setPlaybackRate(1.0);
  }, [videoUrl]);

  // Reset detected dims and zoom when media source changes
  useEffect(() => {
    if (selectedMedia.kind === 'sample') {
      setDetectedDims({ w: 1080, h: 1920 });
    } else if (selectedMedia.width && selectedMedia.height) {
      setDetectedDims({ w: selectedMedia.width, h: selectedMedia.height });
    } else {
      setDetectedDims(null);
    }
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [mediaKey]);

  // Reset pan when zooming back to 1x
  useEffect(() => {
    if (zoom <= 1.02) {
      setPan({ x: 0, y: 0 });
    }
  }, [zoom]);

  // Sync playback state back onto <video> when returning from matrix to single view
  useEffect(() => {
    if (viewMode !== 'single' || selectedMedia.kind !== 'video') return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    video.playbackRate = playbackRate;
    if (Math.abs(video.currentTime - currentTime) > 0.25 && Number.isFinite(currentTime)) {
      try {
        video.currentTime = currentTime;
      } catch {
        // Ignore seek before metadata ready
      }
    }
    if (isPlaying && video.paused) {
      video.play().catch(() => {});
    } else if (!isPlaying && !video.paused) {
      video.pause();
    }
    const bgVideo = bgVideoRef.current;
    if (bgVideo) {
      bgVideo.muted = true;
      bgVideo.playbackRate = playbackRate;
      if (Math.abs(bgVideo.currentTime - currentTime) > 0.25 && Number.isFinite(currentTime)) {
        try {
          bgVideo.currentTime = currentTime;
        } catch {
          // Ignore seek before metadata ready
        }
      }
      if (isPlaying && bgVideo.paused) {
        bgVideo.play().catch(() => {});
      } else if (!isPlaying && !bgVideo.paused) {
        bgVideo.pause();
      }
    }
  }, [viewMode]);

  // Keep blurred backdrop video synced whenever playback rate, reframeMode, or play state updates
  useEffect(() => {
    const bgVideo = bgVideoRef.current;
    if (!bgVideo || selectedMedia.kind !== 'video' || viewMode !== 'single' || reframeMode !== 'blur') return;
    bgVideo.muted = true;
    bgVideo.playbackRate = playbackRate;
    const mainVideo = videoRef.current;
    if (mainVideo && Math.abs(bgVideo.currentTime - mainVideo.currentTime) > 0.16) {
      try {
        bgVideo.currentTime = mainVideo.currentTime;
      } catch {
        // Ignore transient seek before metadata ready
      }
    }
    if (isPlaying && bgVideo.paused) {
      bgVideo.play().catch(() => {});
    } else if (!isPlaying && !bgVideo.paused) {
      bgVideo.pause();
    }
  }, [reframeMode, isPlaying, playbackRate, viewMode, selectedMedia.kind]);

  // Lightweight time ticker while playing in 4-Up Matrix mode so transport bar stays live
  useEffect(() => {
    if (viewMode !== 'matrix' || selectedMedia.kind !== 'video' || !isPlaying) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = ((now - last) / 1000) * playbackRate;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (duration > 0 && next >= duration) return next % duration;
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [viewMode, selectedMedia.kind, isPlaying, playbackRate, duration]);

  const onVideoProgressRef = useRef(onVideoProgress);
  onVideoProgressRef.current = onVideoProgress;

  // Report video progress to parent audit/controller
  useEffect(() => {
    if (selectedMedia.kind === 'video') {
      onVideoProgressRef.current?.(currentTime, duration, isPlaying);
    }
  }, [currentTime, duration, isPlaying, selectedMedia.kind]);

  // Native non-passive wheel zoom listener (1x-3x)
  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el || viewMode !== 'single') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      setZoom((prev) => clampZoom(prev * factor));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [viewMode]);

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleZoomStep = (delta: number) => {
    setZoom((prev) => clampZoom(prev + delta));
  };

  const handleTogglePlayPause = () => {
    if (viewMode === 'matrix') {
      setIsPlaying((prev) => !prev);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {
        onMediaLoadError(strings.errorVideoPlayback);
      });
      bgVideoRef.current?.play().catch(() => {});
    } else {
      video.pause();
      bgVideoRef.current?.pause();
    }
  };

  const seekToTime = (targetSec: number) => {
    const maxD = duration > 0 ? duration : Math.max(targetSec, 0);
    const clamped = Math.max(0, Math.min(maxD, targetSec));
    setCurrentTime(clamped);
    const video = videoRef.current;
    if (video) {
      video.currentTime = clamped;
    }
    const bgVideo = bgVideoRef.current;
    if (bgVideo) {
      try {
        bgVideo.currentTime = clamped;
      } catch {
        // Ignore seek before metadata ready
      }
    }
  };

  const handleJumpToStart = () => {
    seekToTime(0);
  };

  const handleStepFrame = (deltaSec: number) => {
    const base = videoRef.current ? videoRef.current.currentTime : currentTime;
    seekToTime(base + deltaSec);
  };

  const handleJumpToHook3s = () => {
    const target = duration > 0 ? Math.min(HOOK_MARKER_SEC, duration) : HOOK_MARKER_SEC;
    seekToTime(target);
    onHook3sChecked?.();
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((rate) => Math.abs(rate - playbackRate) < 0.05);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(nextRate);
    const video = videoRef.current;
    if (video) {
      video.playbackRate = nextRate;
    }
    const bgVideo = bgVideoRef.current;
    if (bgVideo) {
      bgVideo.playbackRate = nextRate;
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const video = videoRef.current;
    if (video) {
      video.muted = nextMuted;
    }
  };

  const handleScrub = (fraction: number) => {
    if (duration <= 0) return;
    seekToTime(fraction * duration);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onDropFile(file);
    }
  };

  const handlePanPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'single' || zoom <= 1.02 || isFrameEditMode) return;
    const el = stageAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxPanX = Math.max(80, ((zoom - 1) * rect.width) / 2);
    const maxPanY = Math.max(120, ((zoom - 1) * rect.height) / 2);

    panDragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      maxPanX,
      maxPanY,
    };
    setIsPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePanPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    if (!drag) return;
    const nextX = Math.max(-drag.maxPanX, Math.min(drag.maxPanX, drag.startPanX + (e.clientX - drag.startClientX)));
    const nextY = Math.max(-drag.maxPanY, Math.min(drag.maxPanY, drag.startPanY + (e.clientY - drag.startClientY)));
    setPan({ x: nextX, y: nextY });
  };

  const handlePanPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!panDragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    panDragRef.current = null;
    setIsPanning(false);
  };

  const updateWipeFromClientX = (clientX: number) => {
    const frame = viewportFrameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = Math.max(0.04, Math.min(0.96, (clientX - rect.left) / rect.width));
    onWipeFractionChanged(fraction);
  };

  const handleWipePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    wipeDragRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateWipeFromClientX(e.clientX);
  };

  const handleWipePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!wipeDragRef.current) return;
    e.stopPropagation();
    updateWipeFromClientX(e.clientX);
  };

  const handleWipePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!wipeDragRef.current) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    wipeDragRef.current = false;
  };

  const s = strings as unknown as Record<string, string | undefined>;
  const safeAccent = personalization.safeAccentColor || '#00E5B0';
  const targetPlatformModes = allTargetProfiles.map((p) => p.mode);

  const wipeActive = showWipeSlider && !isBeforeAfterPeekActive && viewMode === 'single';
  const clampedWipe = Math.max(0.04, Math.min(0.96, wipeFraction));
  const isReframeActive = Boolean(reframeMode && reframeMode !== 'none' && selectedMedia.kind !== 'sample');

  // Media spec check (resolution & 9:16 aspect ratio)
  const specW = detectedDims?.w ?? (selectedMedia.kind !== 'sample' ? selectedMedia.width : undefined);
  const specH = detectedDims?.h ?? (selectedMedia.kind !== 'sample' ? selectedMedia.height : undefined);
  const hasSpec = Boolean(specW && specH && specW > 0 && specH > 0);
  const isNon916 = hasSpec && Math.abs(specW! / specH! - ASPECT_RATIO_9_16) > 0.035;
  const isLowRes = hasSpec && (specW! < 720 || specH! < 1280);
  const hasSpecWarning = isNon916 || isLowRes;
  const specWarningText = isNon916 && isLowRes
    ? 'NON-9:16 · <720p'
    : isNon916
      ? 'NON-9:16'
      : isLowRes
        ? '<720p'
        : '';

  const effectiveDuration =
    duration > 0 ? duration : (audioAnalysis?.durationSec ?? temporalScanReport?.durationSec ?? 0);
  const showHookMarker = effectiveDuration >= HOOK_MARKER_SEC;
  const hookPercent = effectiveDuration > 0 ? Math.min(100, (HOOK_MARKER_SEC / effectiveDuration) * 100) : 0;
  const currentFraction = effectiveDuration > 0 ? Math.max(0, Math.min(1, currentTime / effectiveDuration)) : 0;
  const waveformPeaks = audioAnalysis && audioAnalysis.peaks.length > 0 ? audioAnalysis.peaks : null;
  const riskFrames =
    effectiveDuration > 0
      ? (temporalScanReport?.frames ?? []).filter((f) => f.level !== 'safe')
      : [];
  const subCollisionMarkers =
    effectiveDuration > 0
      ? (subtitleCollisionTimesSec ?? []).filter((t) => Number.isFinite(t) && t >= 0 && t <= effectiveDuration)
      : [];

  const handleMarkerSeek = (sec: number) => {
    seekToTime(sec);
    onSeekVideoTo?.(sec);
  };

  return (
    <div
      className="flex h-full w-full min-h-0 flex-col items-center justify-center gap-2"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Compact studio stage header strip */}
      <div className="flex w-full max-w-[780px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2D323E] bg-[#14161A]/95 px-2 py-1.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Single | 4-Up Matrix view mode toggle */}
          <div className="inline-flex rounded-lg border border-[#2D323E] bg-[#0B0C0E] p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode('single')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-semibold tracking-wide transition-colors cursor-pointer ${
                viewMode === 'single'
                  ? 'bg-[#22262F] text-[#F4F6F9]'
                  : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
              style={viewMode === 'single' ? { color: safeAccent } : undefined}
            >
              <Smartphone className="h-3 w-3" />
              {s.viewSingle ?? 'SINGLE'}
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('matrix')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] font-semibold tracking-wide transition-colors cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-[#22262F] text-[#F4F6F9]'
                  : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
              style={viewMode === 'matrix' ? { color: safeAccent } : undefined}
            >
              <LayoutGrid className="h-3 w-3" />
              {s.viewMatrix ?? '4-UP MATRIX'}
            </button>
          </div>

          {/* Before / After peek pill */}
          {viewMode === 'single' && (
            <button
              type="button"
              onClick={onToggleBeforeAfterPeek}
              title={s.cdBeforeAfterPeek ?? 'Toggle clean Before/After peek'}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold tracking-wide transition-colors cursor-pointer ${
                isBeforeAfterPeekActive
                  ? 'border-[#FFB703]/60 bg-[#FFB703]/15 text-[#FFB703]'
                  : 'border-[#2D323E] bg-[#0B0C0E] text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              {isBeforeAfterPeekActive ? (
                <EyeOff className="h-3 w-3" />
              ) : (
                <Eye className="h-3 w-3" />
              )}
              {isBeforeAfterPeekActive
                ? (s.labelBefore ?? 'BEFORE')
                : (s.labelAfter ?? 'AFTER')}
            </button>
          )}

          {/* Quick UI skin toggle: Real UI / Wire */}
          {onToggleUiSkinMode && (
            <button
              type="button"
              onClick={onToggleUiSkinMode}
              title={
                uiSkinMode === 'realistic'
                  ? (s.cdToggleUiSkinWire ?? 'Switch to wireframe UI overlay')
                  : (s.cdToggleUiSkinReal ?? 'Switch to realistic app UI skin')
              }
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold tracking-wide transition-colors cursor-pointer"
              style={
                uiSkinMode === 'realistic'
                  ? {
                      borderColor: hexToRgba(safeAccent, 0.55),
                      backgroundColor: hexToRgba(safeAccent, 0.14),
                      color: safeAccent,
                    }
                  : {
                      borderColor: '#2D323E',
                      backgroundColor: '#0B0C0E',
                      color: '#9BA3B0',
                    }
              }
            >
              <Layers className="h-3 w-3" />
              {uiSkinMode === 'realistic'
                ? (s.labelRealUi ?? 'Real UI')
                : (s.labelWireUi ?? 'Wire')}
            </button>
          )}

          {/* Quick RTL layout mirror toggle */}
          {onToggleRtlLayout && (
            <button
              type="button"
              onClick={onToggleRtlLayout}
              title={s.cdToggleRtl ?? 'Toggle RTL mirrored layout'}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold tracking-wide transition-colors cursor-pointer ${
                isRtlLayout
                  ? 'border-[#7DD3FC]/60 bg-[#7DD3FC]/14 text-[#7DD3FC]'
                  : 'border-[#2D323E] bg-[#0B0C0E] text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              <ArrowLeftRight className="h-3 w-3" />
              {s.labelRtl ?? 'RTL'}
            </button>
          )}

          {/* Active Frame Edit Mode badge */}
          {viewMode === 'single' && isFrameEditMode && !isBeforeAfterPeekActive && (
            <div className="inline-flex items-center rounded-md border border-[#FFB703]/45 bg-[#FFB703]/12 px-2 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#FFB703]">
              {s.badgeEditFrame ?? 'EDIT FRAME'}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Media Spec Check badge */}
          {hasSpec && selectedMedia.kind !== 'sample' && (
            <div
              title={
                hasSpecWarning
                  ? `Media check: ${specW}×${specH} (${specWarningText})`
                  : `Media spec OK: ${specW}×${specH} (9:16)`
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-medium ${
                hasSpecWarning
                  ? 'border-[#FFB703]/50 bg-[#FFB703]/12 text-[#FFB703]'
                  : 'border-[#2D323E] bg-[#0B0C0E] text-[#9BA3B0]'
              }`}
            >
              {hasSpecWarning && <AlertTriangle className="h-3 w-3 shrink-0" />}
              <span>
                {specW}×{specH}
                {specWarningText ? ` · ${specWarningText}` : ''}
              </span>
            </div>
          )}

          {/* Zoom controls in single view */}
          {viewMode === 'single' && (
            <div className="inline-flex items-center gap-0.5 rounded-lg border border-[#2D323E] bg-[#0B0C0E] p-0.5">
              <button
                type="button"
                onClick={() => handleZoomStep(-0.25)}
                disabled={zoom <= MIN_ZOOM + 0.01}
                aria-label="Zoom out"
                title="Zoom out"
                className="flex h-6 w-6 items-center justify-center rounded text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                title="Reset zoom (1x)"
                className={`inline-flex h-6 min-w-[42px] items-center justify-center gap-0.5 rounded px-1.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                  zoom > 1.02
                    ? 'bg-[#22262F] text-[#F4F6F9]'
                    : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                }`}
                style={zoom > 1.02 ? { color: safeAccent } : undefined}
              >
                {zoom > 1.02 && <RotateCcw className="h-2.5 w-2.5" />}
                {`${zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}x`}
              </button>
              <button
                type="button"
                onClick={() => handleZoomStep(0.25)}
                disabled={zoom >= MAX_ZOOM - 0.01}
                aria-label="Zoom in"
                title="Zoom in"
                className="flex h-6 w-6 items-center justify-center rounded text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main stage area */}
      <div
        ref={stageAreaRef}
        onDoubleClick={viewMode === 'single' ? handleResetZoom : undefined}
        onPointerDown={handlePanPointerDown}
        onPointerMove={handlePanPointerMove}
        onPointerUp={handlePanPointerUp}
        onPointerCancel={handlePanPointerUp}
        className={`relative flex w-full flex-1 min-h-0 items-center justify-center overflow-hidden rounded-2xl ${
          viewMode === 'single' && zoom > 1.02 && !isFrameEditMode
            ? isPanning
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : ''
        }`}
      >
        {viewMode === 'matrix' ? (
          <MatrixPreviewStage
            selectedMedia={selectedMedia}
            targetProfiles={allTargetProfiles}
            activePlatform={profile.mode}
            showUiSimulation={showUiSimulation}
            visualMode={visualMode}
            showFeed45Guide={showFeed45Guide}
            showGrid34Guide={showGrid34Guide}
            showCenterAxis={showCenterAxis}
            showRuleOfThirds={showRuleOfThirds}
            showSplit5050={showSplit5050}
            showDeviceCrop={showDeviceCrop}
            fillViewport={fillViewport}
            personalization={personalization}
            placementBoxes={placementBoxes}
            multiPlatformMatrix={multiPlatformMatrix}
            isPlaying={isPlaying}
            isMuted={isMuted}
            currentTime={currentTime}
            playbackRate={playbackRate}
            onSelectPlatformAndFocus={onSelectPlatformFromMatrix}
            uiSkinMode={uiSkinMode}
            liveSkinData={liveSkinData}
            deviceVariant={deviceVariant}
            isRtlLayout={isRtlLayout}
            activeSubtitle={activeSubtitle}
            strings={strings}
          />
        ) : (
          <div
            ref={viewportFrameRef}
            className="relative aspect-[9/16] h-full max-h-full max-w-full overflow-hidden rounded-2xl border bg-[#0B0C0E] shadow-2xl"
            style={{
              borderColor: isDraggingOver ? safeAccent : isFrameEditMode ? '#FFB703' : '#2D323E',
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: 'center center',
              transition: isPanning ? 'none' : 'transform 120ms ease-out, border-color 150ms ease',
            }}
          >
            {/* Optional Safe Auto-Reframe full-bleed backdrop */}
            {isReframeActive && (
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{
                  backgroundColor:
                    reframeMode === 'custom'
                      ? (reframeColor?.trim() || '#0B0C0E')
                      : '#0B0C0E',
                }}
              >
                {reframeMode === 'blur' && selectedMedia.kind === 'image' && (
                  <img
                    src={selectedMedia.url}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full scale-115 select-none object-cover opacity-90"
                    style={{ filter: 'blur(22px) brightness(0.55)' }}
                    draggable={false}
                  />
                )}
                {reframeMode === 'blur' && selectedMedia.kind === 'video' && (
                  <video
                    ref={bgVideoRef}
                    src={selectedMedia.url}
                    loop
                    autoPlay={isPlaying}
                    muted
                    playsInline
                    aria-hidden="true"
                    onLoadedMetadata={(e) => {
                      const bg = e.currentTarget;
                      bg.muted = true;
                      bg.playbackRate = playbackRate;
                      const main = videoRef.current;
                      if (main && Number.isFinite(main.currentTime)) {
                        try {
                          bg.currentTime = main.currentTime;
                        } catch {
                          // Ignore seek before metadata ready
                        }
                      }
                      if (!isPlaying) bg.pause();
                    }}
                    className="h-full w-full scale-115 object-cover opacity-90"
                    style={{ filter: 'blur(22px) brightness(0.55)' }}
                  />
                )}
              </div>
            )}

            {/* Base Media */}
            {selectedMedia.kind === 'sample' && (
              <img
                src="/sample_creator_9x16.jpg"
                alt={strings.cdSamplePreview}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                    setDetectedDims({ w: img.naturalWidth, h: img.naturalHeight });
                  }
                }}
                className="h-full w-full select-none object-cover"
                draggable={false}
              />
            )}

            {selectedMedia.kind === 'image' && (
              <div
                className={
                  isReframeActive
                    ? 'absolute flex items-center justify-center p-0.5'
                    : 'h-full w-full'
                }
                style={
                  isReframeActive
                    ? {
                        left: `${profile.safeRect.left * 100}%`,
                        top: `${profile.safeRect.top * 100}%`,
                        width: `${Math.max(10, (profile.safeRect.right - profile.safeRect.left) * 100)}%`,
                        height: `${Math.max(10, (profile.safeRect.bottom - profile.safeRect.top) * 100)}%`,
                      }
                    : undefined
                }
              >
                <img
                  src={selectedMedia.url}
                  alt={strings.cdSelectedImage}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                      setDetectedDims({ w: img.naturalWidth, h: img.naturalHeight });
                    }
                  }}
                  onError={() => onMediaLoadError(strings.errorMediaLoad)}
                  className={
                    isReframeActive
                      ? 'max-h-full max-w-full h-auto w-auto select-none rounded-xl border border-white/15 shadow-2xl'
                      : `h-full w-full select-none ${fillViewport ? 'object-cover' : 'object-contain'}`
                  }
                  draggable={false}
                />
              </div>
            )}

            {selectedMedia.kind === 'video' && (
              <div
                className={
                  isReframeActive
                    ? 'absolute flex items-center justify-center p-0.5'
                    : 'h-full w-full'
                }
                style={
                  isReframeActive
                    ? {
                        left: `${profile.safeRect.left * 100}%`,
                        top: `${profile.safeRect.top * 100}%`,
                        width: `${Math.max(10, (profile.safeRect.right - profile.safeRect.left) * 100)}%`,
                        height: `${Math.max(10, (profile.safeRect.bottom - profile.safeRect.top) * 100)}%`,
                      }
                    : undefined
                }
              >
                <video
                  ref={videoRef}
                  src={selectedMedia.url}
                  loop
                  autoPlay
                  muted={isMuted}
                  playsInline
                  onPlay={() => {
                    setIsPlaying(true);
                    bgVideoRef.current?.play().catch(() => {});
                  }}
                  onPause={() => {
                    setIsPlaying(false);
                    bgVideoRef.current?.pause();
                  }}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    v.playbackRate = playbackRate;
                    if (Number.isFinite(v.duration) && v.duration > 0) {
                      setDuration(v.duration);
                    }
                    if (v.videoWidth > 0 && v.videoHeight > 0) {
                      setDetectedDims({ w: v.videoWidth, h: v.videoHeight });
                    }
                  }}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    setCurrentTime(v.currentTime);
                    if (Number.isFinite(v.duration) && v.duration > 0) {
                      setDuration(v.duration);
                    }
                    const bg = bgVideoRef.current;
                    if (bg && Math.abs(bg.currentTime - v.currentTime) > 0.25) {
                      try {
                        bg.currentTime = v.currentTime;
                      } catch {
                        // Ignore seek before metadata ready
                      }
                    }
                  }}
                  onError={() => onMediaLoadError(strings.errorVideoPlayback)}
                  className={
                    isReframeActive
                      ? 'max-h-full max-w-full h-auto w-auto rounded-xl border border-white/15 shadow-2xl'
                      : `h-full w-full ${fillViewport ? 'object-cover' : 'object-contain'}`
                  }
                />
              </div>
            )}

            {/* Safe Zone Canvas Overlay */}
            {!isBeforeAfterPeekActive && (
              <SafeZoneCanvasOverlay
                profile={profile}
                allTargetProfiles={allTargetProfiles}
                showUiSimulation={showUiSimulation}
                visualMode={visualMode}
                showFeed45Guide={showFeed45Guide}
                showGrid34Guide={showGrid34Guide}
                showCenterAxis={showCenterAxis}
                showRuleOfThirds={showRuleOfThirds}
                showSplit5050={showSplit5050}
                showDeviceCrop={showDeviceCrop}
                showDangerHeatmap={showDangerHeatmap}
                wipeRightClipFraction={wipeActive ? clampedWipe : null}
                personalization={personalization}
                isFrameEditMode={isFrameEditMode}
                selectedChromeId={selectedChromeId}
                onSelectChromeElement={onSelectChromeElement}
                onUpdateSafeRect={onUpdateSafeRect}
                onUpdateChromeRect={onUpdateChromeRect}
                uiSkinMode={uiSkinMode}
                liveSkinData={liveSkinData}
                deviceVariant={deviceVariant}
                isRtlLayout={isRtlLayout}
                activeSubtitle={activeSubtitle}
                strings={strings}
              />
            )}

            {/* Placement Test Boxes Overlay (clipped cleanly when Wipe Slider active) */}
            {!isBeforeAfterPeekActive && (
              <div
                className="pointer-events-none absolute inset-0 z-10"
                style={
                  wipeActive
                    ? { clipPath: `inset(0 ${(1 - clampedWipe) * 100}% 0 0)` }
                    : undefined
                }
              >
                <PlacementBoxesOverlay
                  boxes={placementBoxes}
                  selectedBoxId={selectedBoxId}
                  collisionResults={collisionResults}
                  multiPlatformMatrix={multiPlatformMatrix}
                  targetPlatforms={targetPlatformModes}
                  profile={profile}
                  collisionOptions={collisionOptions}
                  personalization={personalization}
                  onSelectBox={onSelectBox}
                  onUpdateBoxRect={onUpdateBoxRect}
                  onUpdateBoxText={onUpdateBoxText}
                  onAutoFixBox={onAutoFixBox}
                  strings={strings}
                />
              </div>
            )}

            {/* Raw Before Peek indicator */}
            {isBeforeAfterPeekActive && (
              <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 rounded-md border border-[#FFB703]/45 bg-[#0B0C0E]/85 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#FFB703] backdrop-blur-sm">
                {`${s.labelBefore ?? 'BEFORE'} • RAW`}
              </div>
            )}

            {/* Draggable A/B Wipe Slider Curtain */}
            {wipeActive && (
              <div className="pointer-events-none absolute inset-0 z-30">
                {/* Curtain divider line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-[#F4F6F9]/90 shadow-[0_0_8px_rgba(0,0,0,0.9)]"
                  style={{ left: `${clampedWipe * 100}%` }}
                />

                {/* Side labels */}
                <div
                  className="absolute bottom-3 rounded border border-[#2D323E] bg-[#0B0C0E]/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider backdrop-blur-sm"
                  style={{
                    right: `calc(${(1 - clampedWipe) * 100}% + 8px)`,
                    color: safeAccent,
                  }}
                >
                  {s.labelAfter ?? 'AFTER'}
                </div>
                <div
                  className="absolute bottom-3 rounded border border-[#2D323E] bg-[#0B0C0E]/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-[#F4F6F9] backdrop-blur-sm"
                  style={{ left: `calc(${clampedWipe * 100}% + 8px)` }}
                >
                  {s.labelBefore ?? 'BEFORE'}
                </div>

                {/* Interactive handle */}
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Before and after wipe divider"
                  aria-valuemin={4}
                  aria-valuemax={96}
                  aria-valuenow={Math.round(clampedWipe * 100)}
                  onPointerDown={handleWipePointerDown}
                  onPointerMove={handleWipePointerMove}
                  onPointerUp={handleWipePointerUp}
                  onPointerCancel={handleWipePointerUp}
                  className="pointer-events-auto absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border border-[#F4F6F9]/80 bg-[#0B0C0E]/92 text-[#F4F6F9] shadow-[0_2px_12px_rgba(0,0,0,0.7)] transition-transform hover:scale-105"
                  style={{ left: `${clampedWipe * 100}%` }}
                >
                  <ChevronsLeftRight className="h-4 w-4" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Drag-and-drop media upload overlay */}
        {isDraggingOver && (
          <div
            className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-[#0B0C0E]/82 backdrop-blur-xs"
            style={{ borderColor: safeAccent }}
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full border bg-[#14161A]"
              style={{ borderColor: safeAccent, color: safeAccent }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="font-sans text-sm font-semibold text-[#F4F6F9]">
              {s.dropMediaTitle ?? 'Drop 9:16 photo or video'}
            </p>
            <p className="font-mono text-[10px] text-[#9BA3B0]">
              {s.dropMediaHint ?? '100% local • never leaves your browser'}
            </p>
          </div>
        )}
      </div>

      {/* Pro Video Transport Bar */}
      {selectedMedia.kind === 'video' && (
        <div className="w-full max-w-[600px] rounded-[14px] border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleJumpToStart}
              aria-label={strings.cdJumpStart}
              title={strings.cdJumpStart}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#F4F6F9] transition-colors hover:bg-[#22262F] cursor-pointer"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => handleStepFrame(-FRAME_STEP_SEC)}
              aria-label="Step back 0.1s"
              title="Step back 0.1s"
              className="flex h-8 shrink-0 items-center justify-center rounded-lg px-1.5 font-mono text-[10px] font-semibold text-[#9BA3B0] transition-colors hover:bg-[#22262F] hover:text-[#F4F6F9] cursor-pointer"
            >
              -0.1s
            </button>

            <button
              type="button"
              onClick={handleTogglePlayPause}
              aria-label={isPlaying ? strings.cdPauseVideo : strings.cdPlayVideo}
              title={isPlaying ? strings.cdPauseVideo : strings.cdPlayVideo}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-[#22262F] cursor-pointer"
              style={{ color: safeAccent }}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleStepFrame(FRAME_STEP_SEC)}
              aria-label="Step forward 0.1s"
              title="Step forward 0.1s"
              className="flex h-8 shrink-0 items-center justify-center rounded-lg px-1.5 font-mono text-[10px] font-semibold text-[#9BA3B0] transition-colors hover:bg-[#22262F] hover:text-[#F4F6F9] cursor-pointer"
            >
              +0.1s
            </button>

            {/* Timeline scrubber with optional mini audio waveform, 3.0s hook marker & clickable risk dots */}
            <div className="relative mx-1.5 flex h-8 flex-1 items-center">
              {/* Audio waveform bars behind the scrubber track */}
              {waveformPeaks && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 inset-y-1 z-0 flex items-center gap-[1px] overflow-hidden rounded-sm"
                >
                  {waveformPeaks.map((peak, idx) => {
                    const frac = (idx + 0.5) / waveformPeaks.length;
                    const barSec = frac * effectiveDuration;
                    const isHookBar = effectiveDuration > 0 && barSec <= HOOK_MARKER_SEC;
                    const isPlayed = frac <= currentFraction;
                    const heightPct = Math.max(14, Math.min(100, Math.round(peak * 100)));
                    const barColor = isHookBar
                      ? peak >= 0.45
                        ? (isPlayed ? 'rgba(0, 229, 176, 0.78)' : 'rgba(0, 229, 176, 0.46)')
                        : (isPlayed ? 'rgba(255, 183, 3, 0.85)' : 'rgba(255, 183, 3, 0.48)')
                      : (isPlayed ? hexToRgba(safeAccent, 0.55) : 'rgba(155, 163, 176, 0.28)');
                    return (
                      <span
                        key={idx}
                        className="flex-1 rounded-full transition-colors"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    );
                  })}
                </div>
              )}

              {/* 3.0s hook marker line */}
              {showHookMarker && (
                <div
                  className="pointer-events-none absolute top-0.5 bottom-0.5 z-15 flex -translate-x-1/2 flex-col items-center justify-between"
                  style={{ left: `${hookPercent}%` }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FFB703] shadow-[0_0_4px_rgba(255,183,3,0.9)]" />
                  <span className="w-0.5 flex-1 rounded-full bg-[#FFB703]/85" />
                </div>
              )}

              <input
                type="range"
                min={0}
                max={1}
                step={0.001}
                value={currentFraction}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                className="studio-scrubber relative z-10 w-full"
                aria-label="Video timeline scrubber"
              />

              {/* Clickable temporal scan risk/warn markers along top edge */}
              {riskFrames.map((frame, idx) => {
                const pct = Math.max(0, Math.min(100, (frame.timeSec / effectiveDuration) * 100));
                const isRisk = frame.level === 'risk';
                return (
                  <button
                    key={`tf-${idx}-${frame.timeSec}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkerSeek(frame.timeSec);
                    }}
                    title={`${formatTimecodeTenths(frame.timeSec)} · ${isRisk ? 'RISK' : 'WARN'} (${frame.riskScore})`}
                    aria-label={`Seek to ${formatTimecodeTenths(frame.timeSec)} ${frame.level}`}
                    className={`pointer-events-auto absolute top-0 z-20 h-2 w-2 -translate-x-1/2 rounded-full ring-1 ring-[#0B0C0E] transition-transform hover:scale-125 cursor-pointer ${
                      isRisk ? 'bg-[#FF4D6D]' : 'bg-[#FFB703]'
                    }`}
                    style={{ left: `${pct}%` }}
                  />
                );
              })}

              {/* Clickable subtitle collision markers along bottom edge */}
              {subCollisionMarkers.map((t, idx) => {
                const pct = Math.max(0, Math.min(100, (t / effectiveDuration) * 100));
                return (
                  <button
                    key={`sc-${idx}-${t}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkerSeek(t);
                    }}
                    title={`${formatTimecodeTenths(t)} · ${s.labelSubtitleCollision ?? 'Subtitle hit'}`}
                    aria-label={`Seek to subtitle collision at ${formatTimecodeTenths(t)}`}
                    className="pointer-events-auto absolute bottom-0 z-20 h-2 w-2 -translate-x-1/2 rotate-45 rounded-[1px] bg-[#FF4D6D] ring-1 ring-[#0B0C0E] transition-transform hover:scale-125 cursor-pointer"
                    style={{ left: `${pct}%` }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleCycleSpeed}
              aria-label={`Playback speed ${playbackRate.toFixed(1)}x`}
              title="Cycle playback speed (0.5x / 1.0x / 1.5x)"
              className="flex h-7 min-w-[38px] shrink-0 items-center justify-center rounded-md border border-[#2D323E] bg-[#0B0C0E] px-1.5 font-mono text-[10px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#3F4656] cursor-pointer"
            >
              {`${playbackRate.toFixed(1)}x`}
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? strings.cdUnmuteVideo : strings.cdMuteVideo}
              title={isMuted ? strings.cdUnmuteVideo : strings.cdMuteVideo}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9BA3B0] transition-colors hover:bg-[#22262F] hover:text-[#F4F6F9] cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pb-0.5 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] font-medium tracking-tight text-[#9BA3B0]">
                {`${formatTimecodeTenths(currentTime)} / ${formatTimecodeTenths(duration)}`}
              </span>

              {audioAnalysis?.hasIntroSilence && (
                <button
                  type="button"
                  onClick={() => handleMarkerSeek(0)}
                  title={s.cdJumpIntroSilence ?? 'Intro silence detected — click to jump to 0.0s'}
                  className="inline-flex items-center gap-1 rounded-md border border-[#FF4D6D]/50 bg-[#FF4D6D]/14 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-[#FF4D6D] transition-colors hover:bg-[#FF4D6D]/22 cursor-pointer"
                >
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {`0–${(audioAnalysis.introSilenceMs / 1000).toFixed(1)}s ${s.labelSilence ?? 'SILENCE'}`}
                </button>
              )}

              {audioAnalysis && (
                <span
                  title={`First 3s audio hook energy score: ${audioAnalysis.hookEnergyScore}/100`}
                  className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide"
                  style={
                    audioAnalysis.hookEnergyScore >= 55
                      ? {
                          borderColor: hexToRgba(safeAccent, 0.45),
                          backgroundColor: hexToRgba(safeAccent, 0.12),
                          color: safeAccent,
                        }
                      : audioAnalysis.hookEnergyScore >= 30
                        ? {
                            borderColor: 'rgba(255, 183, 3, 0.45)',
                            backgroundColor: 'rgba(255, 183, 3, 0.12)',
                            color: '#FFB703',
                          }
                        : {
                            borderColor: 'rgba(255, 77, 109, 0.45)',
                            backgroundColor: 'rgba(255, 77, 109, 0.12)',
                            color: '#FF4D6D',
                          }
                  }
                >
                  <Activity className="h-2.5 w-2.5" />
                  {`3s HOOK ${audioAnalysis.hookEnergyScore}`}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {showHookMarker && (
                <button
                  type="button"
                  onClick={handleJumpToHook3s}
                  title="Jump to 3.0s hook check point"
                  className="inline-flex items-center gap-1 rounded-md border border-[#FFB703]/45 bg-[#FFB703]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-[#FFB703] transition-colors hover:bg-[#FFB703]/22 cursor-pointer"
                >
                  <Zap className="h-2.5 w-2.5" />
                  {`3.0s ${strings.labelHook3s}`}
                </button>
              )}
              {!showHookMarker && (
                <button
                  type="button"
                  onClick={handleJumpToHook3s}
                  title="Mark hook point checked"
                  className="inline-flex items-center gap-1 rounded-md border border-[#2D323E] bg-[#0B0C0E] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#9BA3B0] hover:border-[#FFB703]/45 hover:text-[#FFB703] cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FFB703]" />
                  {`3.0s ${strings.labelHook3s}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
