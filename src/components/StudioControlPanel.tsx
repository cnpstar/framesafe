import {
  AlignCenterVertical,
  Contrast,
  Crop,
  Download,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Smartphone,
} from 'lucide-react';
import type { AppStrings } from '../i18n/strings';
import {
  OverlayVisualMode,
  PLATFORM_MODES,
  PlatformMode,
} from '../model/safeZoneProfiles';
import type { SelectedMedia } from './VideoPreviewStage';

interface StudioControlPanelProps {
  selectedMedia: SelectedMedia;
  activePlatform: PlatformMode;
  showUiSimulation: boolean;
  visualMode: OverlayVisualMode;
  showFeed45Guide: boolean;
  showGrid34Guide: boolean;
  showCenterAxis: boolean;
  fillViewport: boolean;
  isExporting: boolean;
  strings: AppStrings;
  onPlatformSelected: (mode: PlatformMode) => void;
  onToggleUiSimulation: () => void;
  onCycleVisualMode: () => void;
  onToggleFeed45: () => void;
  onToggleGrid34: () => void;
  onToggleCenterAxis: () => void;
  onToggleFillViewport: () => void;
  onExportTransparentPng: () => void;
  onExportMarkedFrame: () => void;
}

export function StudioControlPanel({
  selectedMedia,
  activePlatform,
  showUiSimulation,
  visualMode,
  showFeed45Guide,
  showGrid34Guide,
  showCenterAxis,
  fillViewport,
  isExporting,
  strings,
  onPlatformSelected,
  onToggleUiSimulation,
  onCycleVisualMode,
  onToggleFeed45,
  onToggleGrid34,
  onToggleCenterAxis,
  onToggleFillViewport,
  onExportTransparentPng,
  onExportMarkedFrame,
}: StudioControlPanelProps) {
  return (
    <div className="w-full rounded-t-[20px] rounded-b-2xl border border-[#2D323E] bg-[#14161A] py-3">
      {/* 1. One-tap Platform Safe Zone selector pills */}
      <div className="px-3.5">
        <div className="font-mono text-[11px] font-medium tracking-wide text-[#9BA3B0]">
          {strings.sectionPlatforms}
        </div>
      </div>

      <div className="mt-2 flex gap-2 overflow-x-auto px-3.5 pb-1">
        {PLATFORM_MODES.map((mode) => {
          const selected = activePlatform === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onPlatformSelected(mode)}
              className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                selected
                  ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019]'
                  : 'border-[#2D323E] bg-[#22262F] text-[#F4F6F9] hover:border-[#3E4556]'
              }`}
            >
              <span>{strings.platformShort[mode]}</span>
            </button>
          );
        })}
      </div>

      {/* 2. Quick Guide & Contrast Toggles */}
      <div className="mt-2.5 flex gap-2 overflow-x-auto px-3.5 pb-1">
        <GuideToggleChip
          label={strings.toggleUiChrome}
          icon={<Smartphone className="h-4 w-4" />}
          selected={showUiSimulation}
          accent="mint"
          onClick={onToggleUiSimulation}
        />

        <GuideToggleChip
          label={strings.visualModeLabel[visualMode]}
          icon={<Contrast className="h-4 w-4" />}
          selected={visualMode !== OverlayVisualMode.STANDARD}
          accent="mint"
          onClick={onCycleVisualMode}
        />

        <GuideToggleChip
          label={strings.toggleFeed45}
          icon={<Crop className="h-4 w-4" />}
          selected={showFeed45Guide}
          accent="amber"
          onClick={onToggleFeed45}
        />

        <GuideToggleChip
          label={strings.toggleGrid34}
          icon={<Grid2x2 className="h-4 w-4" />}
          selected={showGrid34Guide}
          accent="amber"
          onClick={onToggleGrid34}
        />

        <GuideToggleChip
          label={strings.toggleCenterAxis}
          icon={<AlignCenterVertical className="h-4 w-4" />}
          selected={showCenterAxis}
          accent="ice"
          onClick={onToggleCenterAxis}
        />

        {selectedMedia.kind !== 'sample' && (
          <GuideToggleChip
            label={fillViewport ? strings.toggleFitFill : strings.toggleFitContain}
            icon={<Maximize2 className="h-4 w-4" />}
            selected={!fillViewport}
            accent="mint"
            onClick={onToggleFillViewport}
          />
        )}
      </div>

      <div className="my-2.5 h-px w-full bg-[#2D323E]" />

      {/* 3. 1080x1920 PNG Export Actions */}
      <div className="grid grid-cols-1 gap-2.5 px-3.5 sm:grid-cols-2">
        <button
          type="button"
          disabled={isExporting}
          onClick={onExportTransparentPng}
          className="flex min-h-[56px] items-center gap-2.5 rounded-[14px] bg-[#00E5B0] px-3 py-2.5 text-left text-[#052019] transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
        >
          {isExporting ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
          ) : (
            <Layers className="h-5 w-5 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold leading-tight">
              {strings.exportTransparentPngTitle}
            </div>
            <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-[#052019]/80">
              <Download className="h-3 w-3 shrink-0" />
              <span className="truncate">{strings.exportTransparentPngSubtitle}</span>
            </div>
          </div>
        </button>

        <button
          type="button"
          disabled={isExporting}
          onClick={onExportMarkedFrame}
          className="flex min-h-[56px] items-center gap-2.5 rounded-[14px] border border-[#2D323E] bg-[#22262F] px-3 py-2.5 text-left text-[#F4F6F9] transition-colors hover:border-[#3E4556] disabled:opacity-60 cursor-pointer"
        >
          {isExporting ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#00E5B0]" />
          ) : (
            <ImageIcon className="h-5 w-5 shrink-0 text-[#F4F6F9]" />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold leading-tight">
              {strings.exportMarkedFrameTitle}
            </div>
            <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-[#9BA3B0]">
              <Download className="h-3 w-3 shrink-0" />
              <span className="truncate">{strings.exportMarkedFrameSubtitle}</span>
            </div>
          </div>
        </button>
      </div>

      {/* TODO: Android AdMob AdaptiveBannerSlot omitted on Web build */}
    </div>
  );
}

interface GuideToggleChipProps {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  accent: 'mint' | 'amber' | 'ice';
  onClick: () => void;
}

function GuideToggleChip({ label, icon, selected, accent, onClick }: GuideToggleChipProps) {
  const selectedStyles =
    accent === 'mint'
      ? 'border-[#00E5B0]/65 bg-[#00E5B0]/18 text-[#00E5B0]'
      : accent === 'amber'
        ? 'border-[#FFB703]/65 bg-[#FFB703]/18 text-[#FFB703]'
        : 'border-[#7DD3FC]/65 bg-[#7DD3FC]/18 text-[#7DD3FC]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer ${
        selected
          ? selectedStyles
          : 'border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:text-[#F4F6F9]'
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
