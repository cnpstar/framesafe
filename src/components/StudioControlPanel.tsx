import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AlignCenterVertical,
  ArrowLeftRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ClipboardCheck,
  Code2,
  Columns2,
  Contrast,
  Copy,
  Crop,
  Download,
  Eye,
  FileArchive,
  Flame,
  FolderCheck,
  Grid2x2,
  Grid3x3,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  Plus,
  Redo2,
  RotateCcw,
  ScanLine,
  Sliders,
  Smartphone,
  Sparkles,
  SplitSquareHorizontal,
  Subtitles,
  Type,
  Undo2,
  Video,
  Wand2,
  XCircle,
} from 'lucide-react';
import type { StudioPersonalization } from '../data/personalization';
import type { StudioViewMode } from '../data/studioPreferences';
import type { AppStrings } from '../i18n/strings';
import {
  computeBoxPixelMetrics,
  type BoxCollisionResult,
  type EditorCoordFormat,
  type PlacementBoxKind,
  type PlacementTestBox,
} from '../model/collisionEngine';
import type { ContrastResult } from '../model/contrastAnalyzer';
import type { PrePublishAuditReport } from '../model/prePublishAudit';
import {
  BUILT_IN_PLATFORM_MODES,
  ChromeElementKind,
  DEFAULT_LIVE_UI_SKIN,
  OverlayVisualMode,
  PlatformMode,
  type CustomFramePreset,
  type DeviceVariant,
  type LiveUiSkinData,
  type NormalizedRect,
  type ReframeBackdropMode,
  type SafeZoneProfile,
  type UiSkinMode,
} from '../model/safeZoneProfiles';
import type { TemporalScanReport } from '../model/temporalScanner';
import { FrameCustomizerPanel } from './FrameCustomizerPanel';
import type { SelectedMedia } from './VideoPreviewStage';

export type StudioTab = 'platforms' | 'frame' | 'guides' | 'layout' | 'export';
export type ExportStudioSection =
  | 'template'
  | 'frame'
  | 'audit'
  | 'zip'
  | 'nle'
  | 'video'
  | 'coords';

type PlatformCategory = 'all' | 'core' | 'ads' | 'social';

const PLATFORM_CATEGORY_MODES: Record<Exclude<PlatformCategory, 'all'>, PlatformMode[]> = {
  core: [
    PlatformMode.TIKTOK_ORGANIC,
    PlatformMode.INSTAGRAM_REELS,
    PlatformMode.YOUTUBE_SHORTS,
    PlatformMode.INSTAGRAM_STORIES,
  ],
  ads: [
    PlatformMode.TIKTOK_AD,
    PlatformMode.TIKTOK_SHOP,
    PlatformMode.INSTAGRAM_REELS_AD,
    PlatformMode.YOUTUBE_SHORTS_AD,
  ],
  social: [
    PlatformMode.SNAPCHAT_SPOTLIGHT,
    PlatformMode.FACEBOOK_REELS,
    PlatformMode.LINKEDIN_VERTICAL,
    PlatformMode.X_VERTICAL,
  ],
};

const DEVICE_VARIANT_OPTIONS: DeviceVariant[] = [
  'STANDARD_9_16',
  'IPHONE_19_5_9',
  'ANDROID_20_9',
  'EXPANDED_CAPTION',
  'CLEAN_MODE',
];

const REFRAME_MODE_OPTIONS: ReframeBackdropMode[] = ['none', 'blur', 'obsidian', 'custom'];

export interface StudioControlPanelProps {
  activeTab: StudioTab;
  onSelectTab: (tab: StudioTab) => void;
  selectedMedia: SelectedMedia;
  activePlatform: PlatformMode;
  activeProfile: SafeZoneProfile;
  effectiveProfiles: Record<PlatformMode, SafeZoneProfile>;
  activeCustomFrameId: string | null;
  customFrames: CustomFramePreset[];
  hasPlatformOverride: boolean;
  isFrameEditMode: boolean;
  selectedChromeId: string | null;
  onToggleFrameEditMode: () => void;
  onUpdateSafeRect: (rect: NormalizedRect) => void;
  onUpdateRightColumnTop: (normY: number) => void;
  onSelectChromeElement: (id: string | null) => void;
  onToggleChromeVisibility: (id: string) => void;
  onAddChromeElement: (kind: ChromeElementKind) => void;
  onDeleteChromeElement: (id: string) => void;
  onAutoFitSafeRectToChrome: () => void;
  onResetPlatformOverride: () => void;
  onSaveAsCustomFrame: (name: string) => void;
  onSelectCustomFrame: (id: string) => void;
  onDeleteCustomFrame: (id: string) => void;
  onShareActiveFrame: () => void;
  onExportFramesJson: () => void;
  onImportFramesJson: (file: File) => void;
  onOpenCalibratorModal: () => void;
  onOpenSyncModal?: () => void;
  registryVersion: string;
  hasRegistryUpdate: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  auditReport: PrePublishAuditReport;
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
  fillViewport: boolean;
  viewMode: StudioViewMode;
  personalization: StudioPersonalization;
  placementBoxes: PlacementTestBox[];
  selectedBoxId: string | null;
  collisionResults: Record<string, BoxCollisionResult>;
  multiPlatformMatrix: Record<string, Record<PlatformMode, BoxCollisionResult>>;
  selectedBoxContrast: ContrastResult | null;
  onPlatformSelected: (mode: PlatformMode) => void;
  onToggleUiSimulation: () => void;
  onCycleVisualMode: () => void;
  onToggleFeed45: () => void;
  onToggleGrid34: () => void;
  onToggleCenterAxis: () => void;
  onToggleRuleOfThirds: () => void;
  onToggleSplit5050: () => void;
  onToggleDeviceCrop: () => void;
  onToggleDangerHeatmap: () => void;
  onToggleWipeSlider: () => void;
  onToggleFillViewport: () => void;
  onChangeViewMode: (mode: StudioViewMode) => void;
  onTogglePlacementBox: (kind: PlacementBoxKind) => void;
  onResetPlacementBoxes: () => void;
  onAutoFixSelectedBox: () => void;
  onCopyCoordinates: (format: EditorCoordFormat) => void;
  onToggleBoxBackdrop: (id: string) => void;
  onUpdateBoxText: (id: string, text: string) => void;
  onOpenExportStudio: (section: ExportStudioSection) => void;
  isExporting: boolean;
  // Optional FrameSafe 4.0 props (Wave 3)
  deviceVariant?: DeviceVariant;
  onChangeDeviceVariant?: (v: DeviceVariant) => void;
  isRtlLayout?: boolean;
  onToggleRtlLayout?: () => void;
  uiSkinMode?: UiSkinMode;
  onToggleUiSkinMode?: () => void;
  liveSkinData?: LiveUiSkinData;
  onChangeLiveSkinData?: (next: LiveUiSkinData) => void;
  reframeMode?: ReframeBackdropMode;
  onChangeReframeMode?: (m: ReframeBackdropMode) => void;
  reframeColor?: string;
  onChangeReframeColor?: (hex: string) => void;
  subtitleCueCount?: number;
  subtitleCollisionCount?: number;
  onOpenSubtitleLab?: () => void;
  temporalScanReport?: TemporalScanReport | null;
  isScanningTimeline?: boolean;
  timelineScanProgress?: number;
  onRunTemporalScan?: () => void;
  onFillAuditWithRiskFrames?: () => void;
  onOpenProfileGrid?: () => void;
  onOpenTeleprompter?: () => void;
  onOpenBatchAudit?: () => void;
  strings: AppStrings;
}

function scoreToneClasses(score: number): string {
  if (score >= 85) return 'border-[#00E5B0]/55 bg-[#00E5B0]/14 text-[#00E5B0]';
  if (score >= 70) return 'border-[#FFB703]/55 bg-[#FFB703]/14 text-[#FFB703]';
  return 'border-[#FF4D6D]/55 bg-[#FF4D6D]/14 text-[#FF4D6D]';
}

export function StudioControlPanel({
  activeTab,
  onSelectTab,
  selectedMedia,
  activePlatform,
  activeProfile,
  effectiveProfiles,
  activeCustomFrameId,
  customFrames,
  hasPlatformOverride,
  isFrameEditMode,
  selectedChromeId,
  onToggleFrameEditMode,
  onUpdateSafeRect,
  onUpdateRightColumnTop,
  onSelectChromeElement,
  onToggleChromeVisibility,
  onAddChromeElement,
  onDeleteChromeElement,
  onAutoFitSafeRectToChrome,
  onResetPlatformOverride,
  onSaveAsCustomFrame,
  onSelectCustomFrame,
  onDeleteCustomFrame,
  onShareActiveFrame,
  onExportFramesJson,
  onImportFramesJson,
  onOpenCalibratorModal,
  onOpenSyncModal,
  registryVersion,
  hasRegistryUpdate,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  auditReport,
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
  fillViewport,
  viewMode,
  personalization,
  placementBoxes,
  selectedBoxId,
  collisionResults,
  multiPlatformMatrix,
  selectedBoxContrast,
  onPlatformSelected,
  onToggleUiSimulation,
  onCycleVisualMode,
  onToggleFeed45,
  onToggleGrid34,
  onToggleCenterAxis,
  onToggleRuleOfThirds,
  onToggleSplit5050,
  onToggleDeviceCrop,
  onToggleDangerHeatmap,
  onToggleWipeSlider,
  onToggleFillViewport,
  onChangeViewMode,
  onTogglePlacementBox,
  onResetPlacementBoxes,
  onAutoFixSelectedBox,
  onCopyCoordinates,
  onToggleBoxBackdrop,
  onUpdateBoxText,
  onOpenExportStudio,
  isExporting,
  deviceVariant = 'STANDARD_9_16',
  onChangeDeviceVariant,
  isRtlLayout = false,
  onToggleRtlLayout,
  uiSkinMode = 'wireframe',
  onToggleUiSkinMode,
  liveSkinData = DEFAULT_LIVE_UI_SKIN,
  onChangeLiveSkinData,
  reframeMode = 'none',
  onChangeReframeMode,
  reframeColor = '#14161A',
  onChangeReframeColor,
  subtitleCueCount = 0,
  subtitleCollisionCount = 0,
  onOpenSubtitleLab,
  temporalScanReport = null,
  isScanningTimeline = false,
  timelineScanProgress = 0,
  onRunTemporalScan,
  onFillAuditWithRiskFrames,
  onOpenProfileGrid,
  onOpenTeleprompter,
  onOpenBatchAudit,
  strings,
}: StudioControlPanelProps) {
  const [coordFormat, setCoordFormat] = useState<EditorCoordFormat>('capcut');
  const [platformCategory, setPlatformCategory] = useState<PlatformCategory>('all');
  const [skinEditorOpen, setSkinEditorOpen] = useState(true);

  const visiblePlatformModes =
    platformCategory === 'all'
      ? BUILT_IN_PLATFORM_MODES
      : PLATFORM_CATEGORY_MODES[platformCategory];

  const selectedBox = selectedBoxId
    ? placementBoxes.find((b) => b.id === selectedBoxId) ?? null
    : null;
  const selectedBoxCollision = selectedBox ? collisionResults[selectedBox.id] : undefined;
  const selectedBoxMetrics = selectedBox
    ? computeBoxPixelMetrics(selectedBox, activeProfile)
    : null;

  const targetCount = personalization.activeTargetPlatforms.length;
  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode }> = [
    { id: 'platforms', label: strings.tabPlatforms, icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: 'frame', label: strings.tabFrameEdit, icon: <Sliders className="h-3.5 w-3.5" /> },
    { id: 'guides', label: strings.tabGuides, icon: <Grid3x3 className="h-3.5 w-3.5" /> },
    { id: 'layout', label: strings.tabLayout, icon: <Type className="h-3.5 w-3.5" /> },
    { id: 'export', label: strings.tabExport, icon: <Download className="h-3.5 w-3.5" /> },
  ];

  const handleRegistryClick = () => {
    if (onOpenSyncModal) {
      onOpenSyncModal();
    } else {
      onOpenCalibratorModal();
    }
  };

  const hasBoxKind = (kind: PlacementBoxKind) => placementBoxes.some((b) => b.kind === kind);

  return (
    <div className="flex w-full flex-col rounded-t-[20px] rounded-b-2xl border border-[#2D323E] bg-[#14161A] overflow-hidden md:h-full md:max-h-[calc(100vh-88px)]">
      {/* Compact Studio Header Row */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#2D323E] px-3 py-2">
        <button
          type="button"
          onClick={() => onSelectTab('export')}
          className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[11px] font-bold transition-opacity hover:opacity-90 cursor-pointer ${scoreToneClasses(
            auditReport.score,
          )}`}
          title={strings.auditChecklistTitle}
        >
          <span>{auditReport.score}/100</span>
          <span className="opacity-65">•</span>
          <span>{auditReport.grade}</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label={strings.actionUndo}
            title={strings.actionUndo}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label={strings.actionRedo}
            title={strings.actionRedo}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRegistryClick}
            className={`relative ml-1 flex items-center gap-1.5 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
              hasRegistryUpdate
                ? 'border-[#FFB703]/60 bg-[#FFB703]/14 text-[#FFB703]'
                : 'border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:border-[#3E4556] hover:text-[#F4F6F9]'
            }`}
          >
            <span>
              {strings.labelRegistryPrefix}
              {registryVersion}
            </span>
            {hasRegistryUpdate && (
              <span className="h-2 w-2 rounded-full bg-[#FFB703] animate-pulse" />
            )}
          </button>
        </div>
      </div>

      {/* 5-Tab Bar */}
      <div className="grid shrink-0 grid-cols-5 border-b border-[#2D323E] bg-[#0F1115] p-1 gap-0.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 px-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#22262F] text-[#00E5B0]'
                  : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              {tab.icon}
              <span className="truncate max-w-full leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div className="max-h-[46vh] overflow-y-auto p-3 md:max-h-none md:flex-1">
        {activeTab === 'platforms' && (
          <div className="space-y-3">
            {/* Category Filter Pills */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#2D323E] bg-[#0F1115] p-1">
              {(
                [
                  { id: 'all', label: strings.platformFilterAll(BUILT_IN_PLATFORM_MODES.length) },
                  { id: 'core', label: strings.platformFilterCore },
                  { id: 'ads', label: strings.platformFilterAds },
                  { id: 'social', label: strings.platformFilterSocial },
                ] as Array<{ id: PlatformCategory; label: string }>
              ).map((cat) => {
                const active = platformCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPlatformCategory(cat.id)}
                    className={`rounded-lg py-1 px-1.5 text-[10px] font-semibold transition-colors cursor-pointer truncate ${
                      active
                        ? 'bg-[#22262F] text-[#00E5B0]'
                        : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Built-in Platforms + Common All */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-2">
              {visiblePlatformModes.map((mode) => {
                const selected = activePlatform === mode;
                const customized = Boolean(effectiveProfiles[mode]?.isCustomized);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onPlatformSelected(mode)}
                    className={`relative flex min-h-[38px] items-center justify-between gap-1 rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019]'
                        : 'border-[#2D323E] bg-[#22262F] text-[#F4F6F9] hover:border-[#3E4556]'
                    }`}
                  >
                    <span className="truncate">{strings.platformShort[mode]}</span>
                    {customized && (
                      <span
                        title={strings.badgeCustomized}
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          selected ? 'bg-[#052019]' : 'bg-[#FFB703]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onPlatformSelected(PlatformMode.COMMON_ALL)}
                className={`col-span-2 flex min-h-[38px] items-center justify-between gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer sm:col-span-3 md:col-span-2 ${
                  activePlatform === PlatformMode.COMMON_ALL
                    ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019]'
                    : 'border-[#00E5B0]/40 bg-[#00E5B0]/10 text-[#00E5B0] hover:bg-[#00E5B0]/18'
                }`}
              >
                <span className="truncate">{strings.labelAllSafeDynamic(targetCount)}</span>
                <Layers className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>

            {/* Device Variant Pill Strip + RTL & Real UI Toggles */}
            <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-2.5 space-y-2">
              <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.deviceVariantTitle}
              </div>
              <div className="flex flex-wrap gap-1">
                {DEVICE_VARIANT_OPTIONS.map((variant) => {
                  const active = deviceVariant === variant;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => onChangeDeviceVariant?.(variant)}
                      className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      {strings.deviceVariantLabels[variant]}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <GuideToggleChip
                  label={strings.toggleRtlLayout}
                  icon={<ArrowLeftRight className="h-3.5 w-3.5" />}
                  selected={isRtlLayout}
                  accent="ice"
                  onClick={() => onToggleRtlLayout?.()}
                />
                <GuideToggleChip
                  label={strings.toggleRealUiSkin}
                  icon={<Eye className="h-3.5 w-3.5" />}
                  selected={uiSkinMode === 'realistic'}
                  accent="mint"
                  onClick={() => onToggleUiSkinMode?.()}
                />
              </div>

              {uiSkinMode === 'realistic' && (
                <div className="border-t border-[#2D323E] pt-2 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setSkinEditorOpen((v) => !v)}
                    className="flex w-full items-center justify-between text-[10px] font-semibold text-[#7DD3FC] cursor-pointer"
                  >
                    <span className="font-mono uppercase tracking-wider">
                      {strings.toggleRealUiSkin}
                    </span>
                    {skinEditorOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {skinEditorOpen && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="space-y-0.5">
                          <span className="font-mono text-[9px] text-[#9BA3B0]">
                            {strings.liveSkinHandleLabel}
                          </span>
                          <input
                            type="text"
                            value={liveSkinData.handle}
                            onChange={(e) =>
                              onChangeLiveSkinData?.({ ...liveSkinData, handle: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1 font-mono text-[10px] text-[#F4F6F9] focus:border-[#00E5B0] focus:outline-none"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="font-mono text-[9px] text-[#9BA3B0]">
                            {strings.liveSkinCtaLabel}
                          </span>
                          <input
                            type="text"
                            value={liveSkinData.ctaText}
                            onChange={(e) =>
                              onChangeLiveSkinData?.({ ...liveSkinData, ctaText: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1 font-mono text-[10px] text-[#F4F6F9] focus:border-[#00E5B0] focus:outline-none"
                          />
                        </label>
                      </div>
                      <label className="block space-y-0.5">
                        <span className="font-mono text-[9px] text-[#9BA3B0]">
                          {strings.liveSkinCaptionLabel}
                        </span>
                        <input
                          type="text"
                          value={liveSkinData.caption}
                          onChange={(e) =>
                            onChangeLiveSkinData?.({ ...liveSkinData, caption: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1 text-[10px] text-[#F4F6F9] focus:border-[#00E5B0] focus:outline-none"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Custom frames quick chips + New Frame shortcut */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5">
                {customFrames.map((frame) => {
                  const selected =
                    activePlatform === PlatformMode.CUSTOM_PRESET &&
                    activeCustomFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => onSelectCustomFrame(frame.id)}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556]'
                      }`}
                    >
                      <Bookmark className="h-3 w-3 shrink-0" />
                      <span className="max-w-[140px] truncate">{frame.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onSelectTab('frame')}
                  className="flex items-center gap-1 rounded-lg border border-dashed border-[#3E4556] bg-[#1A1D23] px-2.5 py-1 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#7DD3FC] transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  <span>{strings.labelNewFrame.replace(/^\+\s*/, '')}</span>
                </button>
              </div>
            </div>

            {/* Heatmap & 4-Up Matrix Toggles */}
            <div className="grid grid-cols-2 gap-1.5">
              <GuideToggleChip
                label={strings.toggleDangerHeatmap}
                icon={<Flame className="h-3.5 w-3.5" />}
                selected={showDangerHeatmap}
                accent="coral"
                onClick={onToggleDangerHeatmap}
              />
              <GuideToggleChip
                label={strings.toggleMatrixView}
                icon={<Grid2x2 className="h-3.5 w-3.5" />}
                selected={viewMode === 'matrix'}
                accent="ice"
                onClick={() => onChangeViewMode(viewMode === 'matrix' ? 'single' : 'matrix')}
              />
            </div>

            {/* Contextual Platform Tip & Meta */}
            <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[12px] font-semibold text-[#F4F6F9]">
                  {activePlatform === PlatformMode.CUSTOM_PRESET && activeProfile.name
                    ? activeProfile.name
                    : strings.platformFull[activePlatform]}
                </span>
                <div className="flex items-center gap-1">
                  {(hasPlatformOverride || activeProfile.isCustomized) && (
                    <span className="rounded bg-[#FFB703]/18 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#FFB703]">
                      {strings.badgeCustomized}
                    </span>
                  )}
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      activeProfile.confidence === 'verified'
                        ? 'bg-[#00E5B0]/15 text-[#00E5B0]'
                        : activeProfile.confidence === 'custom'
                          ? 'bg-[#FFB703]/15 text-[#FFB703]'
                          : 'bg-[#7DD3FC]/15 text-[#7DD3FC]'
                    }`}
                  >
                    {activeProfile.confidence === 'verified'
                      ? strings.badgeVerified
                      : activeProfile.confidence === 'custom'
                        ? strings.badgeCustomized
                        : strings.badgeEstimated}
                  </span>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-[#9BA3B0]">
                {strings.platformTips[activePlatform]}
              </p>
              <div className="font-mono text-[10px] text-[#9BA3B0]/75">
                {strings.labelVerifiedDate(activeProfile.verifiedDate)}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'frame' && (
          <FrameCustomizerPanel
            activePlatform={activePlatform}
            activeProfile={activeProfile}
            activeCustomFrameId={activeCustomFrameId}
            customFrames={customFrames}
            hasPlatformOverride={hasPlatformOverride}
            isFrameEditMode={isFrameEditMode}
            selectedChromeId={selectedChromeId}
            unitMode={personalization.unitMode}
            onToggleFrameEditMode={onToggleFrameEditMode}
            onUpdateSafeRect={onUpdateSafeRect}
            onUpdateRightColumnTop={onUpdateRightColumnTop}
            onSelectChromeElement={onSelectChromeElement}
            onToggleChromeVisibility={onToggleChromeVisibility}
            onAddChromeElement={onAddChromeElement}
            onDeleteChromeElement={onDeleteChromeElement}
            onAutoFitSafeRectToChrome={onAutoFitSafeRectToChrome}
            onResetPlatformOverride={onResetPlatformOverride}
            onSaveAsCustomFrame={onSaveAsCustomFrame}
            onSelectCustomFrame={onSelectCustomFrame}
            onDeleteCustomFrame={onDeleteCustomFrame}
            onShareActiveFrame={onShareActiveFrame}
            onExportFramesJson={onExportFramesJson}
            onImportFramesJson={onImportFramesJson}
            onOpenCalibratorModal={onOpenCalibratorModal}
            strings={strings}
          />
        )}

        {activeTab === 'guides' && (
          <div className="space-y-3">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
              {strings.sectionGuides}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <GuideToggleChip
                label={strings.toggleUiChrome}
                icon={<Smartphone className="h-3.5 w-3.5" />}
                selected={showUiSimulation}
                accent="mint"
                onClick={onToggleUiSimulation}
              />
              <GuideToggleChip
                label={strings.visualModeLabel[visualMode]}
                icon={<Contrast className="h-3.5 w-3.5" />}
                selected={visualMode !== OverlayVisualMode.STANDARD}
                accent="mint"
                onClick={onCycleVisualMode}
              />
              <GuideToggleChip
                label={strings.toggleFeed45}
                icon={<Crop className="h-3.5 w-3.5" />}
                selected={showFeed45Guide}
                accent="amber"
                onClick={onToggleFeed45}
              />
              <GuideToggleChip
                label={strings.toggleGrid34}
                icon={<Grid2x2 className="h-3.5 w-3.5" />}
                selected={showGrid34Guide}
                accent="amber"
                onClick={onToggleGrid34}
              />
              <GuideToggleChip
                label={strings.toggleCenterAxis}
                icon={<AlignCenterVertical className="h-3.5 w-3.5" />}
                selected={showCenterAxis}
                accent="ice"
                onClick={onToggleCenterAxis}
              />
              <GuideToggleChip
                label={strings.toggleRuleOfThirds}
                icon={<Grid3x3 className="h-3.5 w-3.5" />}
                selected={showRuleOfThirds}
                accent="ice"
                onClick={onToggleRuleOfThirds}
              />
              <GuideToggleChip
                label={strings.toggleSplit5050}
                icon={<Columns2 className="h-3.5 w-3.5" />}
                selected={showSplit5050}
                accent="ice"
                onClick={onToggleSplit5050}
              />
              <GuideToggleChip
                label={strings.toggleDeviceCrop}
                icon={<Smartphone className="h-3.5 w-3.5" />}
                selected={showDeviceCrop}
                accent="amber"
                onClick={onToggleDeviceCrop}
              />
              <GuideToggleChip
                label={strings.toggleWipeSlider}
                icon={<SplitSquareHorizontal className="h-3.5 w-3.5" />}
                selected={showWipeSlider}
                accent="mint"
                onClick={onToggleWipeSlider}
              />
              {selectedMedia.kind !== 'sample' && (
                <GuideToggleChip
                  label={fillViewport ? strings.toggleFitFill : strings.toggleFitContain}
                  icon={<Maximize2 className="h-3.5 w-3.5" />}
                  selected={!fillViewport}
                  accent="mint"
                  onClick={onToggleFillViewport}
                />
              )}
            </div>

            {/* Safe Auto-Reframe Selector */}
            <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.reframeTitle}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {REFRAME_MODE_OPTIONS.map((mode) => {
                  const active = reframeMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeReframeMode?.(mode)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#00E5B0]/65 bg-[#00E5B0]/18 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      {strings.reframeModes[mode]}
                    </button>
                  );
                })}
              </div>
              {reframeMode === 'custom' && (
                <div className="flex items-center justify-between gap-2 border-t border-[#2D323E] pt-2">
                  <span className="text-[11px] font-semibold text-[#F4F6F9]">
                    {strings.reframeColorLabel}
                  </span>
                  <label className="flex items-center gap-2 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1 cursor-pointer">
                    <span className="font-mono text-[10px] uppercase text-[#9BA3B0]">
                      {reframeColor}
                    </span>
                    <input
                      type="color"
                      value={reframeColor}
                      onChange={(e) => onChangeReframeColor?.(e.target.value)}
                      aria-label={strings.reframeColorLabel}
                      className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'layout' && (
          <div className="space-y-3">
            {/* Placement Box Toggles */}
            <div className="grid grid-cols-2 gap-1.5">
              <PlacementToggleBtn
                label={strings.layoutAddHook}
                icon={<Sparkles className="h-3.5 w-3.5" />}
                active={hasBoxKind('HOOK_TITLE')}
                onClick={() => onTogglePlacementBox('HOOK_TITLE')}
              />
              <PlacementToggleBtn
                label={strings.layoutAddCaption}
                icon={<MessageSquare className="h-3.5 w-3.5" />}
                active={hasBoxKind('CAPTION_BLOCK')}
                onClick={() => onTogglePlacementBox('CAPTION_BLOCK')}
              />
              <PlacementToggleBtn
                label={strings.layoutAddLogo}
                icon={<ImageIcon className="h-3.5 w-3.5" />}
                active={hasBoxKind('BRAND_LOGO')}
                onClick={() => onTogglePlacementBox('BRAND_LOGO')}
              />
              <PlacementToggleBtn
                label={strings.layoutAddCustomText}
                icon={<Type className="h-3.5 w-3.5" />}
                active={hasBoxKind('CUSTOM_TEXT')}
                onClick={() => onTogglePlacementBox('CUSTOM_TEXT')}
              />
            </div>

            {placementBoxes.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onResetPlacementBoxes}
                  className="flex items-center gap-1 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2 py-1 text-[10px] font-semibold text-[#9BA3B0] hover:text-[#F4F6F9] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{strings.layoutResetBoxes}</span>
                </button>
              </div>
            )}

            {!selectedBox || !selectedBoxMetrics ? (
              <div className="rounded-xl border border-dashed border-[#2D323E] bg-[#1A1D23] p-3.5 text-center text-[11px] text-[#9BA3B0]">
                {strings.layoutSelectBoxHint}
              </div>
            ) : (
              <div className="space-y-3">
                {/* Text & Backdrop & Auto-Fix */}
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2.5">
                  <input
                    type="text"
                    value={selectedBox.text}
                    onChange={(e) => onUpdateBoxText(selectedBox.id, e.target.value)}
                    placeholder={strings.layoutBoxTextPlaceholder}
                    className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[12px] text-[#F4F6F9] placeholder-[#9BA3B0]/60 focus:border-[#00E5B0] focus:outline-none"
                  />

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleBoxBackdrop(selectedBox.id)}
                      className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selectedBox.hasBackdrop
                          ? 'border-[#00E5B0]/60 bg-[#00E5B0]/14 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      <span>{strings.layoutToggleBackdrop}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAutoFixSelectedBox}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#00E5B0] px-2 py-1.5 text-[11px] font-bold text-[#052019] hover:opacity-95 cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>{strings.layoutAutoFixSafe}</span>
                    </button>
                  </div>

                  {/* Pixel HUD */}
                  <div className="space-y-1.5 border-t border-[#2D323E] pt-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                        {strings.layoutPixelHudTitle}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          !selectedBoxCollision || selectedBoxCollision.isSafe
                            ? 'bg-[#00E5B0]/16 text-[#00E5B0]'
                            : 'bg-[#FF4D6D]/16 text-[#FF4D6D]'
                        }`}
                      >
                        {!selectedBoxCollision || selectedBoxCollision.isSafe
                          ? strings.badgeSafe
                          : strings.layoutHitsLabel(selectedBoxCollision.collisions.length)}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      <HudCell label="X" value={`${selectedBoxMetrics.xPx}`} />
                      <HudCell label="Y" value={`${selectedBoxMetrics.yPx}`} />
                      <HudCell label="W" value={`${selectedBoxMetrics.wPx}`} />
                      <HudCell label="H" value={`${selectedBoxMetrics.hPx}`} />
                    </div>
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px]">
                      <HudCell
                        label="T"
                        value={
                          personalization.unitMode === 'pct'
                            ? `${selectedBoxMetrics.marginTopPct}%`
                            : `${selectedBoxMetrics.marginTopPx}`
                        }
                        negative={selectedBoxMetrics.marginTopPx < 0}
                      />
                      <HudCell
                        label="B"
                        value={
                          personalization.unitMode === 'pct'
                            ? `${selectedBoxMetrics.marginBottomPct}%`
                            : `${selectedBoxMetrics.marginBottomPx}`
                        }
                        negative={selectedBoxMetrics.marginBottomPx < 0}
                      />
                      <HudCell
                        label="L"
                        value={
                          personalization.unitMode === 'pct'
                            ? `${selectedBoxMetrics.marginLeftPct}%`
                            : `${selectedBoxMetrics.marginLeftPx}`
                        }
                        negative={selectedBoxMetrics.marginLeftPx < 0}
                      />
                      <HudCell
                        label="R"
                        value={
                          personalization.unitMode === 'pct'
                            ? `${selectedBoxMetrics.marginRightPct}%`
                            : `${selectedBoxMetrics.marginRightPx}`
                        }
                        negative={selectedBoxMetrics.marginRightPx < 0}
                      />
                    </div>
                  </div>

                  {/* Copy Editor Coords */}
                  <div className="flex items-center gap-1.5 border-t border-[#2D323E] pt-2">
                    <select
                      value={coordFormat}
                      onChange={(e) => setCoordFormat(e.target.value as EditorCoordFormat)}
                      className="min-w-0 flex-1 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1.5 font-mono text-[11px] text-[#F4F6F9] focus:border-[#00E5B0] focus:outline-none"
                    >
                      <option value="capcut">{strings.layoutCoordCapcut}</option>
                      <option value="premiere">{strings.layoutCoordPremiere}</option>
                      <option value="after_effects">{strings.layoutCoordAfterEffects}</option>
                      <option value="css">{strings.layoutCoordCss}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onCopyCoordinates(coordFormat)}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-[#3E4556] bg-[#22262F] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#00E5B0] hover:text-[#00E5B0] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{strings.actionCopy}</span>
                    </button>
                  </div>
                </div>

                {/* WCAG 2.1 Contrast Bar */}
                {selectedBoxContrast && (
                  <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                        {strings.layoutWcagTitle}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          selectedBoxContrast.rating === 'EXCELLENT'
                            ? 'bg-[#00E5B0]/15 text-[#00E5B0]'
                            : selectedBoxContrast.rating === 'GOOD_WITH_SHADOW'
                              ? 'bg-[#FFB703]/15 text-[#FFB703]'
                              : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'
                        }`}
                      >
                        {selectedBoxContrast.rating === 'EXCELLENT'
                          ? strings.layoutWcagExcellent
                          : selectedBoxContrast.rating === 'GOOD_WITH_SHADOW'
                            ? strings.layoutWcagGoodShadow
                            : strings.layoutWcagPoor}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#F4F6F9]">
                      W {selectedBoxContrast.whiteContrast.toFixed(1)}:1{' '}
                      <span className="text-[#9BA3B0]">•</span> B{' '}
                      {selectedBoxContrast.blackContrast.toFixed(1)}:1
                    </div>
                    {selectedBoxContrast.isBusyBackground && (
                      <div className="flex items-start gap-1.5 rounded-lg border border-[#FFB703]/40 bg-[#FFB703]/10 px-2 py-1.5 text-[10px] text-[#FFB703]">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{strings.layoutWcagBusyWarning}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-Platform Collision Matrix */}
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2">
                  <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.layoutMultiPlatformMatrix}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {personalization.activeTargetPlatforms.map((mode) => {
                      const res = multiPlatformMatrix[selectedBox.id]?.[mode];
                      const safe = res ? res.isSafe : true;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onPlatformSelected(mode)}
                          className={`flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[10px] font-semibold cursor-pointer ${
                            safe
                              ? 'border-[#00E5B0]/40 bg-[#00E5B0]/10 text-[#00E5B0]'
                              : 'border-[#FF4D6D]/45 bg-[#FF4D6D]/12 text-[#FF4D6D]'
                          }`}
                        >
                          {safe ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          <span>{strings.platformShort[mode]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* .srt Subtitles Lab Button */}
            <button
              type="button"
              onClick={() => onOpenSubtitleLab?.()}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3 py-2.5 text-left hover:border-[#00E5B0]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Subtitles className="h-4 w-4 shrink-0 text-[#00E5B0]" />
                <span className="truncate text-[12px] font-semibold text-[#F4F6F9]">
                  {strings.subtitleLabOpenBtn}
                </span>
              </div>
              <span
                className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                  subtitleCollisionCount > 0
                    ? 'bg-[#FF4D6D]/18 text-[#FF4D6D]'
                    : subtitleCueCount > 0
                      ? 'bg-[#00E5B0]/16 text-[#00E5B0]'
                      : 'bg-[#22262F] text-[#9BA3B0]'
                }`}
              >
                {subtitleCueCount > 0
                  ? strings.subtitleCueSummary(subtitleCueCount, subtitleCollisionCount)
                  : strings.subtitleLabTitle}
              </span>
            </button>

            {/* Timeline Risk Scan Card */}
            <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  <Activity className="h-3.5 w-3.5 text-[#FFB703]" />
                  {strings.temporalScanTitle}
                </span>
                {temporalScanReport && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      temporalScanReport.riskFrameCount > 0
                        ? 'bg-[#FF4D6D]/18 text-[#FF4D6D]'
                        : 'bg-[#00E5B0]/16 text-[#00E5B0]'
                    }`}
                  >
                    {strings.temporalScanSummary(
                      temporalScanReport.riskFrameCount,
                      temporalScanReport.maxRiskScore,
                    )}
                  </span>
                )}
              </div>

              {selectedMedia.kind !== 'video' ? (
                <p className="text-[11px] text-[#9BA3B0]">{strings.temporalScanVideoOnly}</p>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isScanningTimeline}
                    onClick={() => onRunTemporalScan?.()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#3E4556] bg-[#22262F] px-3 py-2 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#FFB703] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {isScanningTimeline ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FFB703]" />
                    ) : (
                      <ScanLine className="h-3.5 w-3.5 text-[#FFB703]" />
                    )}
                    <span>
                      {isScanningTimeline
                        ? strings.temporalScanRunning(Math.round(timelineScanProgress))
                        : strings.temporalScanTitle}
                    </span>
                  </button>

                  {isScanningTimeline && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0F1115]">
                      <div
                        className="h-full rounded-full bg-[#FFB703] transition-all duration-150"
                        style={{
                          width: `${Math.max(3, Math.min(100, Math.round(timelineScanProgress)))}%`,
                        }}
                      />
                    </div>
                  )}

                  {temporalScanReport && temporalScanReport.frames.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onFillAuditWithRiskFrames?.()}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#FFB703]/18 border border-[#FFB703]/55 px-3 py-2 text-[11px] font-semibold text-[#FFB703] hover:bg-[#FFB703]/25 transition-colors cursor-pointer"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{strings.temporalScanFillAudit}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="space-y-3">
            {/* 6-Item Readiness Audit Checklist */}
            <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {strings.auditChecklistTitle}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold ${scoreToneClasses(
                    auditReport.score,
                  )}`}
                >
                  {auditReport.score}/100 ({auditReport.grade})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {auditReport.items.map((item) => (
                  <div
                    key={item.id}
                    title={item.detail}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${
                      item.ok
                        ? 'border-[#00E5B0]/35 bg-[#00E5B0]/10 text-[#00E5B0]'
                        : 'border-[#FF4D6D]/35 bg-[#FF4D6D]/10 text-[#FF4D6D]'
                    }`}
                  >
                    {item.ok ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                    ) : (
                      <XCircle className="h-3 w-3 shrink-0" />
                    )}
                    <span className="truncate">{strings.auditCheckLabels[item.id]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 4 Crisp Export Action Cards */}
            <div className="grid grid-cols-2 gap-2">
              <ExportCard
                title={strings.exportTransparentPngTitle}
                subtitle={strings.exportTransparentPngSubtitle}
                primary
                disabled={isExporting}
                icon={<Layers className="h-4 w-4" />}
                onClick={() => onOpenExportStudio('template')}
              />
              <ExportCard
                title={strings.exportMarkedFrameTitle}
                subtitle={strings.exportMarkedFrameSubtitle}
                disabled={isExporting}
                icon={<ImageIcon className="h-4 w-4 text-[#00E5B0]" />}
                onClick={() => onOpenExportStudio('frame')}
              />
              <ExportCard
                title={strings.exportAuditSheetTitle}
                subtitle={strings.exportAuditSheetSubtitle}
                disabled={isExporting}
                icon={<ClipboardCheck className="h-4 w-4 text-[#FFB703]" />}
                onClick={() => onOpenExportStudio('audit')}
              />
              <ExportCard
                title={strings.exportZipPackTitle}
                subtitle={strings.exportZipPackSubtitle}
                disabled={isExporting}
                icon={<FileArchive className="h-4 w-4 text-[#7DD3FC]" />}
                onClick={() => onOpenExportStudio('zip')}
              />
              <ExportCard
                title={strings.exportNleCardTitle}
                subtitle={strings.exportNleCardSubtitle}
                disabled={isExporting}
                icon={<Clapperboard className="h-4 w-4 text-[#00E5B0]" />}
                onClick={() => onOpenExportStudio('nle')}
              />
              <ExportCard
                title={strings.exportVideoCardTitle}
                subtitle={strings.exportVideoCardSubtitle}
                disabled={isExporting}
                icon={<Video className="h-4 w-4 text-[#FF4D6D]" />}
                onClick={() => onOpenExportStudio('video')}
              />
            </div>

            {/* Compact Coords & JSON Row */}
            <button
              type="button"
              disabled={isExporting}
              onClick={() => onOpenExportStudio('coords')}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3 py-2.5 text-left hover:border-[#3E4556] disabled:opacity-55 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Code2 className="h-4 w-4 shrink-0 text-[#7DD3FC]" />
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-semibold text-[#F4F6F9]">
                    {strings.exportCoordsRowTitle}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                    {strings.exportCoordsRowSubtitle}
                  </div>
                </div>
              </div>
              <Download className="h-3.5 w-3.5 shrink-0 text-[#9BA3B0]" />
            </button>
          </div>
        )}
      </div>

      {/* Pro Tools Quick-Launch Footer Bar */}
      <div className="shrink-0 border-t border-[#2D323E] bg-[#0F1115] px-2.5 py-2">
        <div className="mb-1.5 flex items-center justify-between px-0.5">
          <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
            {strings.proToolsTitle}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenProfileGrid?.()}
            className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2 py-1 text-[10px] font-semibold text-[#F4F6F9] hover:border-[#00E5B0]/60 hover:text-[#00E5B0] transition-colors cursor-pointer"
          >
            <Grid2x2 className="h-3 w-3 shrink-0" />
            <span className="truncate">{strings.proToolProfileGrid}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenTeleprompter?.()}
            className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2 py-1 text-[10px] font-semibold text-[#F4F6F9] hover:border-[#7DD3FC]/60 hover:text-[#7DD3FC] transition-colors cursor-pointer"
          >
            <Mic className="h-3 w-3 shrink-0" />
            <span className="truncate">{strings.proToolTeleprompter}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenBatchAudit?.()}
            className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2 py-1 text-[10px] font-semibold text-[#F4F6F9] hover:border-[#FFB703]/60 hover:text-[#FFB703] transition-colors cursor-pointer"
          >
            <FolderCheck className="h-3 w-3 shrink-0" />
            <span className="truncate">{strings.proToolBatchAudit}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GuideToggleChipProps {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  accent: 'mint' | 'amber' | 'ice' | 'coral';
  onClick: () => void;
}

function GuideToggleChip({ label, icon, selected, accent, onClick }: GuideToggleChipProps) {
  const selectedStyles =
    accent === 'mint'
      ? 'border-[#00E5B0]/65 bg-[#00E5B0]/18 text-[#00E5B0]'
      : accent === 'amber'
        ? 'border-[#FFB703]/65 bg-[#FFB703]/18 text-[#FFB703]'
        : accent === 'coral'
          ? 'border-[#FF4D6D]/65 bg-[#FF4D6D]/18 text-[#FF4D6D]'
          : 'border-[#7DD3FC]/65 bg-[#7DD3FC]/18 text-[#7DD3FC]';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
        selected
          ? selectedStyles
          : 'border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:text-[#F4F6F9]'
      }`}
    >
      <span className="shrink-0">{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function PlacementToggleBtn({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
        active
          ? 'border-[#00E5B0]/65 bg-[#00E5B0]/18 text-[#00E5B0]'
          : 'border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556]'
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function HudCell({
  label,
  value,
  negative = false,
}: {
  label: string;
  value: string;
  negative?: boolean;
}) {
  return (
    <div
      className={`rounded-md border px-1.5 py-1 text-center ${
        negative
          ? 'border-[#FF4D6D]/50 bg-[#FF4D6D]/12 text-[#FF4D6D]'
          : 'border-[#2D323E] bg-[#14161A] text-[#F4F6F9]'
      }`}
    >
      <span className="text-[9px] text-[#9BA3B0]">{label}</span>{' '}
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function ExportCard({
  title,
  subtitle,
  primary = false,
  disabled,
  icon,
  onClick,
}: {
  title: string;
  subtitle: string;
  primary?: boolean;
  disabled: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-[72px] flex-col justify-between rounded-xl border p-2.5 text-left transition-all disabled:opacity-55 cursor-pointer ${
        primary
          ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019] hover:opacity-95'
          : 'border-[#2D323E] bg-[#22262F] text-[#F4F6F9] hover:border-[#3E4556]'
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        {disabled ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
        <Download className="h-3.5 w-3.5 opacity-75" />
      </div>
      <div className="mt-2 min-w-0">
        <div className="truncate text-[12px] font-bold leading-tight">{title}</div>
        <div
          className={`mt-0.5 truncate font-mono text-[9px] ${
            primary ? 'text-[#052019]/80' : 'text-[#9BA3B0]'
          }`}
        >
          {subtitle}
        </div>
      </div>
    </button>
  );
}
