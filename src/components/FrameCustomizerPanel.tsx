import { useRef, useState } from 'react';
import {
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Move,
  Plus,
  RotateCcw,
  Save,
  ScanLine,
  Share2,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import type { UnitMode } from '../data/personalization';
import type { AppStrings } from '../i18n/strings';
import {
  ChromeElementKind,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  clampSafeRect,
  rectPixelHeight,
  rectPixelWidth,
  type CustomFramePreset,
  type NormalizedRect,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';

export interface FrameCustomizerPanelProps {
  activePlatform: PlatformMode;
  activeProfile: SafeZoneProfile;
  activeCustomFrameId: string | null;
  customFrames: CustomFramePreset[];
  hasPlatformOverride: boolean;
  isFrameEditMode: boolean;
  selectedChromeId: string | null;
  unitMode: UnitMode;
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
  strings: AppStrings;
}

const CHROME_KIND_SHORT: Record<ChromeElementKind, string> = {
  [ChromeElementKind.TOP_PILL]: 'Top Pill',
  [ChromeElementKind.TOP_ICON_CIRCLE]: 'Top Icon',
  [ChromeElementKind.ACTION_CIRCLE]: 'Action',
  [ChromeElementKind.AVATAR_CIRCLE]: 'Avatar',
  [ChromeElementKind.AUDIO_DISC]: 'Audio Disc',
  [ChromeElementKind.CAPTION_LINE]: 'Caption',
  [ChromeElementKind.CTA_BANNER]: 'CTA Banner',
  [ChromeElementKind.SUBSCRIBE_PILL]: 'Follow Pill',
};

function formatReadout(px: number, totalPx: number, unitMode: UnitMode): string {
  const pct = Math.round((px / totalPx) * 100);
  if (unitMode === 'pct') return `${pct}%`;
  if (unitMode === 'both') return `${px}px · ${pct}%`;
  return `${px}px`;
}

export function FrameCustomizerPanel({
  activePlatform,
  activeProfile,
  activeCustomFrameId,
  customFrames,
  hasPlatformOverride,
  isFrameEditMode,
  selectedChromeId,
  unitMode,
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
  strings,
}: FrameCustomizerPanelProps) {
  const [customName, setCustomName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safe = activeProfile.safeRect;
  const topPx = Math.round(safe.top * EXPORT_HEIGHT);
  const bottomPx = Math.round((1 - safe.bottom) * EXPORT_HEIGHT);
  const leftPx = Math.round(safe.left * EXPORT_WIDTH);
  const rightPx = Math.round((1 - safe.right) * EXPORT_WIDTH);
  const rightRailTopPx = Math.round(activeProfile.rightColumnTop * EXPORT_HEIGHT);

  const safeW = rectPixelWidth(safe);
  const safeH = rectPixelHeight(safe);
  const safeWPct = Math.round((safe.right - safe.left) * 100);
  const safeHPct = Math.round((safe.bottom - safe.top) * 100);

  const updateEdgeMargin = (edge: 'top' | 'bottom' | 'left' | 'right', valuePx: number) => {
    const safeVal = Number.isFinite(valuePx) ? Math.max(0, valuePx) : 0;
    const next: NormalizedRect = { ...safe };
    if (edge === 'top') {
      next.top = Math.min(safe.bottom - 0.15, safeVal / EXPORT_HEIGHT);
    } else if (edge === 'bottom') {
      next.bottom = Math.max(safe.top + 0.15, 1 - safeVal / EXPORT_HEIGHT);
    } else if (edge === 'left') {
      next.left = Math.min(safe.right - 0.2, safeVal / EXPORT_WIDTH);
    } else {
      next.right = Math.max(safe.left + 0.2, 1 - safeVal / EXPORT_WIDTH);
    }
    onUpdateSafeRect(clampSafeRect(next));
  };

  const handleSaveCustom = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;
    onSaveAsCustomFrame(trimmed);
    setCustomName('');
  };

  return (
    <div className="space-y-3">
      {/* Direct Stage Edit Toggle */}
      <button
        type="button"
        onClick={onToggleFrameEditMode}
        className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
          isFrameEditMode
            ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0] shadow-[0_0_20px_rgba(0,229,176,0.22)]'
            : 'border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556]'
        }`}
      >
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            isFrameEditMode ? 'bg-[#00E5B0] text-[#052019]' : 'bg-[#22262F] text-[#9BA3B0]'
          }`}
        >
          <Move className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight">
            <span>{strings.frameEditStageToggle}</span>
            {isFrameEditMode && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#00E5B0] animate-pulse" />
            )}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[#9BA3B0]">
            {strings.frameEditStageHint}
          </div>
        </div>
      </button>

      {/* Safe Canvas Summary + Precision Edge Sliders */}
      <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#2D323E]">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
            {strings.frameSafeDimensions}
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#00E5B0]">
            {unitMode === 'pct'
              ? `${safeWPct}% × ${safeHPct}%`
              : unitMode === 'both'
                ? `${safeW}×${safeH}px (${safeWPct}%×${safeHPct}%)`
                : `${safeW}×${safeH}px`}
          </span>
        </div>

        <div className="mt-2.5 space-y-2.5">
          <MarginSliderRow
            label={strings.frameMarginTop}
            valuePx={topPx}
            maxPx={Math.round(EXPORT_HEIGHT * 0.5)}
            totalPx={EXPORT_HEIGHT}
            unitMode={unitMode}
            onChange={(px) => updateEdgeMargin('top', px)}
          />
          <MarginSliderRow
            label={strings.frameMarginBottom}
            valuePx={bottomPx}
            maxPx={Math.round(EXPORT_HEIGHT * 0.55)}
            totalPx={EXPORT_HEIGHT}
            unitMode={unitMode}
            onChange={(px) => updateEdgeMargin('bottom', px)}
          />
          <MarginSliderRow
            label={strings.frameMarginLeft}
            valuePx={leftPx}
            maxPx={Math.round(EXPORT_WIDTH * 0.35)}
            totalPx={EXPORT_WIDTH}
            unitMode={unitMode}
            onChange={(px) => updateEdgeMargin('left', px)}
          />
          <MarginSliderRow
            label={strings.frameMarginRight}
            valuePx={rightPx}
            maxPx={Math.round(EXPORT_WIDTH * 0.45)}
            totalPx={EXPORT_WIDTH}
            unitMode={unitMode}
            onChange={(px) => updateEdgeMargin('right', px)}
          />
          <MarginSliderRow
            label={strings.frameRightRailTop}
            valuePx={rightRailTopPx}
            minPx={topPx}
            maxPx={EXPORT_HEIGHT - bottomPx}
            totalPx={EXPORT_HEIGHT}
            unitMode={unitMode}
            onChange={(px) => {
              const clamped = Math.max(safe.top, Math.min(safe.bottom, px / EXPORT_HEIGHT));
              onUpdateRightColumnTop(clamped);
            }}
          />
        </div>
      </div>

      {/* UI Chrome Elements Editor */}
      <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
            {strings.frameChromeTitle} ({activeProfile.chromeElements.length})
          </span>
          <button
            type="button"
            onClick={onAutoFitSafeRectToChrome}
            className="flex items-center gap-1 rounded-md border border-[#00E5B0]/40 bg-[#00E5B0]/12 px-2 py-1 font-mono text-[10px] font-semibold text-[#00E5B0] hover:bg-[#00E5B0]/20 transition-colors cursor-pointer"
          >
            <Wand2 className="h-3 w-3" />
            <span>{strings.frameAutoFitChrome}</span>
          </button>
        </div>

        {/* Quick-add buttons */}
        <div className="mt-2 flex flex-wrap gap-1.5">
          <QuickAddChromeBtn
            label={strings.frameChromeAddAction}
            onClick={() => onAddChromeElement(ChromeElementKind.ACTION_CIRCLE)}
          />
          <QuickAddChromeBtn
            label={strings.frameChromeAddCta}
            onClick={() => onAddChromeElement(ChromeElementKind.CTA_BANNER)}
          />
          <QuickAddChromeBtn
            label={strings.frameChromeAddCaption}
            onClick={() => onAddChromeElement(ChromeElementKind.CAPTION_LINE)}
          />
          <QuickAddChromeBtn
            label={strings.frameChromeAddTopPill}
            onClick={() => onAddChromeElement(ChromeElementKind.TOP_PILL)}
          />
        </div>

        <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
          {activeProfile.chromeElements.length === 0 ? (
            <p className="py-2 text-center text-[11px] text-[#9BA3B0]">
              {strings.frameChromeEmpty}
            </p>
          ) : (
            activeProfile.chromeElements.map((elem) => {
              const selected = elem.id === selectedChromeId;
              const visible = elem.visible !== false;
              return (
                <div
                  key={elem.id}
                  onClick={() => onSelectChromeElement(selected ? null : elem.id)}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#00E5B0] bg-[#00E5B0]/12 text-[#F4F6F9]'
                      : 'border-[#2D323E] bg-[#14161A] text-[#F4F6F9] hover:border-[#3E4556]'
                  }`}
                >
                  <Crosshair
                    className={`h-3.5 w-3.5 shrink-0 ${selected ? 'text-[#00E5B0]' : 'text-[#9BA3B0]'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`truncate text-[12px] font-medium ${visible ? '' : 'opacity-45 line-through'}`}>
                      {elem.label?.trim() || CHROME_KIND_SHORT[elem.kind]}
                    </div>
                    <div className="font-mono text-[9px] text-[#9BA3B0]">
                      {CHROME_KIND_SHORT[elem.kind]} · {Math.round(elem.rect.left * 100)}%,{Math.round(elem.rect.top * 100)}%
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle visibility"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleChromeVisibility(elem.id);
                    }}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors cursor-pointer ${
                      visible
                        ? 'text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9]'
                        : 'text-[#FF4D6D] bg-[#FF4D6D]/12'
                    }`}
                  >
                    {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label={strings.actionDelete}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteChromeElement(elem.id);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#9BA3B0] hover:bg-[#FF4D6D]/15 hover:text-[#FF4D6D] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Save as Custom Frame + Reset + Actions */}
      <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2.5">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveCustom();
            }}
            placeholder={strings.frameCustomNamePlaceholder}
            className="min-w-0 flex-1 rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[12px] text-[#F4F6F9] placeholder-[#9BA3B0]/60 focus:border-[#00E5B0] focus:outline-none"
          />
          <button
            type="button"
            disabled={!customName.trim()}
            onClick={handleSaveCustom}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-[#00E5B0] px-2.5 py-1.5 text-[12px] font-semibold text-[#052019] disabled:opacity-40 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{strings.actionSave}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenCalibratorModal}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#7DD3FC]/40 bg-[#7DD3FC]/10 px-2 py-1.5 text-[11px] font-semibold text-[#7DD3FC] hover:bg-[#7DD3FC]/18 transition-colors cursor-pointer"
          >
            <ScanLine className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{strings.frameCalibrateShortcut}</span>
          </button>
          <button
            type="button"
            onClick={onShareActiveFrame}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1.5 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0 text-[#00E5B0]" />
            <span className="truncate">{strings.frameCopyShareLink}</span>
          </button>
          <button
            type="button"
            onClick={onExportFramesJson}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1.5 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#9BA3B0]" />
            <span className="truncate">{strings.frameExportJson}</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1.5 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 shrink-0 text-[#9BA3B0]" />
            <span className="truncate">{strings.frameImportJson}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportFramesJson(file);
              }
              e.target.value = '';
            }}
          />
        </div>

        {hasPlatformOverride && activePlatform !== PlatformMode.COMMON_ALL && (
          <button
            type="button"
            onClick={onResetPlatformOverride}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#FFB703]/45 bg-[#FFB703]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#FFB703] hover:bg-[#FFB703]/20 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{strings.frameResetOfficial}</span>
          </button>
        )}
      </div>

      {/* Saved Custom Frames List */}
      <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
          <FileJson className="h-3 w-3" />
          <span>
            {strings.labelCustomFrames} ({customFrames.length})
          </span>
        </div>

        {customFrames.length === 0 ? (
          <p className="mt-2 text-[11px] text-[#9BA3B0]">{strings.labelNoCustomFrames}</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {customFrames.map((frame) => {
              const isActive =
                activePlatform === PlatformMode.CUSTOM_PRESET && activeCustomFrameId === frame.id;
              const fw = rectPixelWidth(frame.safeRect);
              const fh = rectPixelHeight(frame.safeRect);
              return (
                <div
                  key={frame.id}
                  onClick={() => onSelectCustomFrame(frame.id)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#00E5B0] bg-[#00E5B0]/14 text-[#F4F6F9]'
                      : 'border-[#2D323E] bg-[#14161A] text-[#F4F6F9] hover:border-[#3E4556]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold">{frame.name}</div>
                    <div className="font-mono text-[10px] text-[#9BA3B0]">
                      {fw}×{fh}px · {frame.chromeElements.length} UI
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={strings.actionDelete}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCustomFrame(frame.id);
                    }}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#9BA3B0] hover:bg-[#FF4D6D]/15 hover:text-[#FF4D6D] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface MarginSliderRowProps {
  label: string;
  valuePx: number;
  minPx?: number;
  maxPx: number;
  totalPx: number;
  unitMode: UnitMode;
  onChange: (px: number) => void;
}

function MarginSliderRow({
  label,
  valuePx,
  minPx = 0,
  maxPx,
  totalPx,
  unitMode,
  onChange,
}: MarginSliderRowProps) {
  const safeMax = Math.max(minPx + 1, maxPx);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#F4F6F9]">{label}</span>
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[#9BA3B0]">
            {formatReadout(valuePx, totalPx, unitMode)}
          </span>
          <input
            type="number"
            min={minPx}
            max={safeMax}
            value={valuePx}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-16 rounded-md border border-[#2D323E] bg-[#14161A] px-1.5 py-0.5 text-right font-mono text-[11px] text-[#00E5B0] focus:border-[#00E5B0] focus:outline-none"
          />
        </div>
      </div>
      <input
        type="range"
        min={minPx}
        max={safeMax}
        step={1}
        value={Math.max(minPx, Math.min(safeMax, valuePx))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-scrubber w-full"
      />
    </div>
  );
}

function QuickAddChromeBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 rounded-md border border-[#2D323E] bg-[#14161A] px-2 py-1 font-mono text-[10px] font-semibold text-[#F4F6F9] hover:border-[#00E5B0]/60 hover:text-[#00E5B0] transition-colors cursor-pointer"
    >
      <Plus className="h-2.5 w-2.5" />
      <span>{label.replace(/^\+\s*/, '')}</span>
    </button>
  );
}
