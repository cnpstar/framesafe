import { useEffect, useState, type DragEvent, type RefObject } from 'react';
import { Pause, Play, SkipBack, Volume2, VolumeX } from 'lucide-react';
import type { AppStrings } from '../i18n/strings';
import type { OverlayVisualMode, SafeZoneProfile } from '../model/safeZoneProfiles';
import { SafeZoneCanvasOverlay } from './SafeZoneCanvasOverlay';

const HOOK_MARKER_SEC = 3;

export type SelectedMedia =
  | { kind: 'sample' }
  | { kind: 'image'; url: string; name: string }
  | { kind: 'video'; url: string; name: string };

interface VideoPreviewStageProps {
  selectedMedia: SelectedMedia;
  profile: SafeZoneProfile;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  fillViewport: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  strings: AppStrings;
  onMediaLoadError: (message: string) => void;
  onDropFile: (file: File) => void;
}

function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VideoPreviewStage({
  selectedMedia,
  profile,
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  fillViewport,
  videoRef,
  strings,
  onMediaLoadError,
  onDropFile,
}: VideoPreviewStageProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const videoUrl = selectedMedia.kind === 'video' ? selectedMedia.url : null;

  useEffect(() => {
    setIsPlaying(true);
    setIsMuted(true);
    setCurrentTime(0);
    setDuration(0);
  }, [videoUrl]);

  const handleTogglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {
        onMediaLoadError(strings.errorVideoPlayback);
      });
    } else {
      video.pause();
    }
  };

  const handleJumpToStart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setCurrentTime(0);
  };

  const handleToggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const handleScrub = (fraction: number) => {
    const video = videoRef.current;
    if (!video || duration <= 0) return;
    const targetSec = Math.max(0, Math.min(duration, fraction * duration));
    video.currentTime = targetSec;
    setCurrentTime(targetSec);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = () => {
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

  const showHookMarker = duration >= HOOK_MARKER_SEC;
  const hookPercent = duration > 0 ? Math.min(100, (HOOK_MARKER_SEC / duration) * 100) : 0;
  const currentFraction = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 min-h-0">
      {/* 9:16 Viewport sized dynamically to fit available space without clipping */}
      <div className="relative flex flex-1 w-full min-h-0 items-center justify-center">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative aspect-[9/16] h-full max-h-full max-w-full overflow-hidden rounded-2xl bg-[#0B0C0E] border transition-colors ${
            isDraggingOver ? 'border-[#00E5B0]' : 'border-[#2D323E]'
          }`}
        >
          {selectedMedia.kind === 'sample' && (
            <img
              src="/sample_creator_9x16.jpg"
              alt={strings.cdSamplePreview}
              className="h-full w-full object-cover select-none"
              draggable={false}
            />
          )}

          {selectedMedia.kind === 'image' && (
            <img
              src={selectedMedia.url}
              alt={strings.cdSelectedImage}
              onError={() => onMediaLoadError(strings.errorMediaLoad)}
              className={`h-full w-full select-none ${fillViewport ? 'object-cover' : 'object-contain'}`}
              draggable={false}
            />
          )}

          {selectedMedia.kind === 'video' && (
            <video
              ref={videoRef}
              src={selectedMedia.url}
              loop
              autoPlay
              muted={isMuted}
              playsInline
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (Number.isFinite(v.duration)) {
                  setDuration(v.duration);
                }
              }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (Number.isFinite(v.duration) && v.duration > 0) {
                  setDuration(v.duration);
                }
              }}
              onError={() => onMediaLoadError(strings.errorVideoPlayback)}
              className={`h-full w-full ${fillViewport ? 'object-cover' : 'object-contain'}`}
            />
          )}

          {/* Live Safe Zone Canvas Overlay */}
          <SafeZoneCanvasOverlay
            profile={profile}
            showUiSimulation={showUiSimulation}
            visualMode={visualMode}
            showFeed45Guide={showFeed45Guide}
            showGrid34Guide={showGrid34Guide}
            showCenterAxis={showCenterAxis}
            strings={strings}
          />
        </div>
      </div>

      {/* Video transport bar with 3-second Hook marker + Jump to 00:00 */}
      {selectedMedia.kind === 'video' && (
        <div className="w-full max-w-md rounded-[14px] border border-[#2D323E] bg-[#1A1D23] px-2.5 py-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleJumpToStart}
              aria-label={strings.cdJumpStart}
              title={strings.cdJumpStart}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#F4F6F9] hover:bg-[#22262F] transition-colors cursor-pointer"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlayPause}
              aria-label={isPlaying ? strings.cdPauseVideo : strings.cdPlayVideo}
              title={isPlaying ? strings.cdPauseVideo : strings.cdPlayVideo}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#00E5B0] hover:bg-[#22262F] transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </button>

            <div className="relative flex flex-1 items-center px-1.5 py-2">
              {showHookMarker && (
                <div
                  className="pointer-events-none absolute top-1 bottom-1 w-0.5 rounded-full bg-[#FFB703]"
                  style={{ left: `calc(${hookPercent}% - 1px)` }}
                />
              )}
              <input
                type="range"
                min={0}
                max={1}
                step={0.001}
                value={currentFraction}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                className="studio-scrubber relative z-10 w-full"
              />
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? strings.cdUnmuteVideo : strings.cdMuteVideo}
              title={isMuted ? strings.cdUnmuteVideo : strings.cdMuteVideo}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between px-2 pb-0.5">
            <span className="font-mono text-[11px] font-medium text-[#9BA3B0]">
              {formatTimecode(currentTime)} / {formatTimecode(duration)}
            </span>
            {showHookMarker && (
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FFB703]" />
                <span className="font-mono text-[10px] tracking-wide text-[#FFB703]">
                  {strings.labelHook3s}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
