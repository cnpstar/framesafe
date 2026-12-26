import { useEffect, useMemo, useRef } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { StudioPersonalization } from '../data/personalization';
import type { AppStrings } from '../i18n/strings';
import type {
  BoxCollisionResult,
  CollisionOptions,
  PlacementTestBox,
} from '../model/collisionEngine';
import type {
  DeviceVariant,
  LiveUiSkinData,
  OverlayVisualMode,
  PlatformMode,
  SafeZoneProfile,
  UiSkinMode,
} from '../model/safeZoneProfiles';
import type { SubtitleStyleConfig } from '../model/subtitleEngine';
import { PlacementBoxesOverlay } from './PlacementBoxesOverlay';
import { SafeZoneCanvasOverlay } from './SafeZoneCanvasOverlay';
import type { SelectedMedia } from './VideoPreviewStage';

export interface MatrixPreviewStageProps {
  selectedMedia: SelectedMedia;
  targetProfiles: SafeZoneProfile[];
  activePlatform: PlatformMode;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  showRuleOfThirds: boolean;
  showSplit5050: boolean;
  showDeviceCrop: boolean;
  fillViewport: boolean;
  personalization: StudioPersonalization;
  placementBoxes: PlacementTestBox[];
  multiPlatformMatrix: Record<string, Record<PlatformMode, BoxCollisionResult>>;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  playbackRate: number;
  onSelectPlatformAndFocus: (mode: PlatformMode) => void;
  uiSkinMode?: UiSkinMode;
  liveSkinData?: LiveUiSkinData;
  deviceVariant?: DeviceVariant;
  isRtlLayout?: boolean;
  activeSubtitle?: {
    text: string;
    style: SubtitleStyleConfig;
    isColliding: boolean;
  } | null;
  strings: AppStrings;
}

const NOOP = () => {};
const NOOP_RECT = () => {};
const NOOP_TEXT = () => {};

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

export function MatrixPreviewStage({
  selectedMedia,
  targetProfiles,
  activePlatform,
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  showRuleOfThirds,
  showSplit5050,
  showDeviceCrop,
  fillViewport,
  personalization,
  placementBoxes,
  multiPlatformMatrix,
  isPlaying,
  isMuted,
  currentTime,
  playbackRate,
  onSelectPlatformAndFocus,
  uiSkinMode,
  liveSkinData,
  deviceVariant,
  isRtlLayout,
  activeSubtitle,
  strings,
}: MatrixPreviewStageProps) {
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const tiles = useMemo(() => targetProfiles.slice(0, 4), [targetProfiles]);

  const collisionOptions = useMemo<CollisionOptions>(
    () => ({
      showFeed45Guide,
      showGrid34Guide,
      showDeviceCrop,
    }),
    [showFeed45Guide, showGrid34Guide, showDeviceCrop],
  );

  // Sync play/pause, mute, and playback rate across all matrix video tiles
  useEffect(() => {
    if (selectedMedia.kind !== 'video') return;
    for (const profile of tiles) {
      const key = `${profile.mode}-${profile.slug}`;
      const video = videoRefs.current[key];
      if (!video) continue;
      video.muted = isMuted;
      if (Math.abs(video.playbackRate - playbackRate) > 0.01) {
        video.playbackRate = playbackRate;
      }
      if (isPlaying) {
        if (video.paused) {
          video.play().catch(() => {
            // Autoplay or transient seek pause ignored silently in mini tiles
          });
        }
      } else if (!video.paused) {
        video.pause();
      }
    }
  }, [tiles, selectedMedia.kind, isPlaying, isMuted, playbackRate]);

  // Sync timeline scrubber / frame step across all matrix video tiles
  useEffect(() => {
    if (selectedMedia.kind !== 'video') return;
    for (const profile of tiles) {
      const key = `${profile.mode}-${profile.slug}`;
      const video = videoRefs.current[key];
      if (!video) continue;
      if (Number.isFinite(currentTime) && Math.abs(video.currentTime - currentTime) > 0.16) {
        try {
          video.currentTime = currentTime;
        } catch {
          // Ignore seek before metadata ready
        }
      }
    }
  }, [tiles, selectedMedia.kind, currentTime]);

  const s = strings as unknown as Record<string, string | undefined>;
  const platformShortMap = strings.platformShort as unknown as Record<string, string | undefined>;
  const safeAccent = personalization.safeAccentColor || '#00E5B0';
  const dangerTint = personalization.dangerTintColor || '#FF4D6D';
  const targetModes = useMemo(() => tiles.map((p) => p.mode), [tiles]);

  if (tiles.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-2xl border border-dashed border-[#2D323E] bg-[#14161A]/60 p-6 text-center">
        <p className="font-mono text-xs text-[#9BA3B0]">
          {s.matrixEmptyState ?? 'Select at least one target platform to compare in 4-Up Matrix.'}
        </p>
      </div>
    );
  }

  const gridRowsClass = tiles.length <= 2 ? 'grid-rows-1' : 'grid-rows-2';

  return (
    <div
      className={`grid h-full w-full max-w-[820px] min-h-0 min-w-0 grid-cols-2 ${gridRowsClass} items-center justify-items-center gap-2.5 p-1`}
    >
      {tiles.map((profile) => {
        const tileKey = `${profile.mode}-${profile.slug}`;
        const isActive = activePlatform === profile.mode;

        const perTileCollisions: Record<string, BoxCollisionResult> = {};
        let collidingCount = 0;
        for (const box of placementBoxes) {
          const res = multiPlatformMatrix[box.id]?.[profile.mode];
          if (res) {
            perTileCollisions[box.id] = res;
            if (!res.isSafe) collidingCount += 1;
          }
        }
        const isTileSafe = collidingCount === 0;
        const platformLabel =
          profile.name ?? platformShortMap[profile.mode] ?? profile.slug.replace(/_/g, ' ');

        return (
          <button
            key={tileKey}
            type="button"
            onClick={() => onSelectPlatformAndFocus(profile.mode)}
            title={`${platformLabel} — ${s.matrixFocusHint ?? 'Click to focus in Single view'}`}
            className="group relative aspect-[9/16] h-full max-h-full max-w-full overflow-hidden rounded-xl border bg-[#0B0C0E] text-left transition-all cursor-pointer focus:outline-none"
            style={{
              borderColor: isActive ? safeAccent : isTileSafe ? '#2D323E' : hexToRgba(dangerTint, 0.72),
              boxShadow: isActive ? `0 0 0 1px ${hexToRgba(safeAccent, 0.55)}, 0 8px 24px rgba(0,0,0,0.45)` : undefined,
            }}
          >
            {/* Media layer */}
            {selectedMedia.kind === 'sample' && (
              <img
                src="/sample_creator_9x16.jpg"
                alt={strings.cdSamplePreview}
                className="h-full w-full select-none object-cover"
                draggable={false}
              />
            )}

            {selectedMedia.kind === 'image' && (
              <img
                src={selectedMedia.url}
                alt={strings.cdSelectedImage}
                className={`h-full w-full select-none ${fillViewport ? 'object-cover' : 'object-contain'}`}
                draggable={false}
              />
            )}

            {selectedMedia.kind === 'video' && (
              <video
                ref={(el) => {
                  videoRefs.current[tileKey] = el;
                }}
                src={selectedMedia.url}
                loop
                autoPlay={isPlaying}
                muted={isMuted}
                playsInline
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  v.muted = isMuted;
                  v.playbackRate = playbackRate;
                  if (Number.isFinite(currentTime) && currentTime > 0) {
                    try {
                      v.currentTime = Math.min(currentTime, Number.isFinite(v.duration) ? v.duration : currentTime);
                    } catch {
                      // Ignore transient seek error
                    }
                  }
                  if (!isPlaying) v.pause();
                }}
                className={`h-full w-full ${fillViewport ? 'object-cover' : 'object-contain'}`}
              />
            )}

            {/* Compact safe-zone overlay */}
            <SafeZoneCanvasOverlay
              profile={profile}
              showUiSimulation={showUiSimulation}
              visualMode={visualMode}
              showFeed45Guide={showFeed45Guide}
              showGrid34Guide={showGrid34Guide}
              showCenterAxis={showCenterAxis}
              showRuleOfThirds={showRuleOfThirds}
              showSplit5050={showSplit5050}
              showDeviceCrop={showDeviceCrop}
              personalization={personalization}
              uiSkinMode={uiSkinMode}
              liveSkinData={liveSkinData}
              deviceVariant={deviceVariant}
              isRtlLayout={isRtlLayout}
              activeSubtitle={activeSubtitle}
              strings={strings}
              compact={true}
            />

            {/* Non-interactive mini placement boxes preview */}
            {placementBoxes.length > 0 && (
              <PlacementBoxesOverlay
                boxes={placementBoxes}
                selectedBoxId={null}
                collisionResults={perTileCollisions}
                targetPlatforms={targetModes}
                profile={profile}
                collisionOptions={collisionOptions}
                personalization={personalization}
                onSelectBox={NOOP}
                onUpdateBoxRect={NOOP_RECT}
                onUpdateBoxText={NOOP_TEXT}
                onAutoFixBox={NOOP}
                strings={strings}
                compact={true}
              />
            )}

            {/* Subtle hover ring accent */}
            <div
              className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity group-hover:opacity-100"
              style={{
                boxShadow: `inset 0 0 0 1.5px ${hexToRgba(safeAccent, 0.75)}`,
              }}
            />

            {/* Bottom platform name + SAFE/WARN badge */}
            <div className="pointer-events-none absolute right-1.5 bottom-1.5 left-1.5 flex items-center justify-between gap-1 rounded-md border border-[#2D323E]/80 bg-[#0B0C0E]/86 px-1.5 py-1 backdrop-blur-sm">
              <span className="truncate font-sans text-[10px] font-semibold tracking-tight text-[#F4F6F9]">
                {platformLabel}
              </span>
              <span
                className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: isTileSafe
                    ? hexToRgba(safeAccent, 0.16)
                    : hexToRgba(dangerTint, 0.2),
                  color: isTileSafe ? safeAccent : dangerTint,
                }}
              >
                {isTileSafe ? (
                  <CheckCircle2 className="h-2.5 w-2.5" />
                ) : (
                  <AlertTriangle className="h-2.5 w-2.5" />
                )}
                {isTileSafe
                  ? (s.badgeSafe ?? 'SAFE')
                  : `${s.badgeWarn ?? 'WARN'}${collidingCount > 1 ? ` ${collidingCount}` : ''}`}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
