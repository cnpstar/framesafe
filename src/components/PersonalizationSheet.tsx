import { useState } from 'react';
import {
  Bookmark,
  Check,
  Download,
  ExternalLink,
  Globe,
  Palette,
  RotateCcw,
  Save,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  DANGER_PRESETS,
  type BrandKit,
  type DangerPattern,
  type OverlayBracketStyle,
  type OverlayLineThickness,
  type StudioPersonalization,
  type UnitMode,
} from '../data/personalization';
import type { AppLocale, AppStrings } from '../i18n/strings';
import {
  BUILT_IN_PLATFORM_MODES,
  type CustomFramePreset,
  type PlatformMode,
} from '../model/safeZoneProfiles';

export interface PersonalizationSheetProps {
  personalization: StudioPersonalization;
  locale: AppLocale;
  customFrames: CustomFramePreset[];
  activeCustomFrameId: string | null;
  onChangePersonalization: (next: StudioPersonalization) => void;
  onResetPersonalization: () => void;
  onChangeLocale: (locale: AppLocale) => void;
  onApplyBrandKit: (kit: BrandKit) => void;
  onSaveBrandKit: (name: string) => void;
  onDeleteBrandKit: (id: string) => void;
  isStandaloneApp?: boolean;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  onDismiss: () => void;
  strings: AppStrings;
}

export function PersonalizationSheet({
  personalization,
  locale,
  customFrames,
  activeCustomFrameId,
  onChangePersonalization,
  onResetPersonalization,
  onChangeLocale,
  onApplyBrandKit,
  onSaveBrandKit,
  onDeleteBrandKit,
  isStandaloneApp = false,
  canInstallPwa = false,
  onInstallPwa,
  onDismiss,
  strings,
}: PersonalizationSheetProps) {
  const [kitName, setKitName] = useState('');
  const [showInstallHint, setShowInstallHint] = useState(false);

  const update = (patch: Partial<StudioPersonalization>) => {
    onChangePersonalization({ ...personalization, ...patch });
  };

  const toggleTargetPlatform = (mode: PlatformMode) => {
    const current = personalization.activeTargetPlatforms;
    const exists = current.includes(mode);
    if (exists) {
      if (current.length <= 1) return;
      update({ activeTargetPlatforms: current.filter((m) => m !== mode) });
    } else {
      update({ activeTargetPlatforms: [...current, mode] });
    }
  };

  const handleSaveKit = () => {
    const trimmed = kitName.trim();
    if (!trimmed) return;
    onSaveBrandKit(trimmed);
    setKitName('');
  };

  const activeFrameName = activeCustomFrameId
    ? customFrames.find((f) => f.id === activeCustomFrameId)?.name
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.personalizationTitle}
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border border-[#2D323E] bg-[#14161A] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#2D323E] px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00E5B0]/14 text-[#00E5B0]">
              <Palette className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[18px] font-bold tracking-tight text-[#F4F6F9]">
                {strings.personalizationTitle}
              </h2>
              {activeFrameName && (
                <div className="truncate font-mono text-[10px] text-[#00E5B0]">
                  {activeFrameName}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={strings.actionClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Language Switcher */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3.5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Globe className="h-4 w-4 shrink-0 text-[#00E5B0]" />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[#F4F6F9]">
                  {strings.settingsLanguageTitle}
                </div>
                <div className="truncate text-[11px] text-[#9BA3B0]">
                  {strings.settingsLanguageSubtitle}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 rounded-lg border border-[#2D323E] bg-[#14161A] p-0.5 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => onChangeLocale('tr')}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                  locale === 'tr' ? 'bg-[#00E5B0] text-[#052019]' : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                }`}
              >
                TR
              </button>
              <button
                type="button"
                onClick={() => onChangeLocale('en')}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors cursor-pointer ${
                  locale === 'en' ? 'bg-[#00E5B0] text-[#052019]' : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Colors: Safe Accent & Danger Tint */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorSwatchSection
              title={strings.persSafeAccentTitle}
              presets={ACCENT_PRESETS}
              value={personalization.safeAccentColor}
              onChange={(hex) => update({ safeAccentColor: hex })}
            />
            <ColorSwatchSection
              title={strings.persDangerTintTitle}
              presets={DANGER_PRESETS}
              value={personalization.dangerTintColor}
              onChange={(hex) => update({ dangerTintColor: hex })}
            />
          </div>

          {/* Danger Opacity & Pattern */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {strings.persDangerOpacityTitle}
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#F4F6F9]">
                  {Math.round(personalization.dangerOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={70}
                step={1}
                value={Math.round(personalization.dangerOpacity * 100)}
                onChange={(e) => update({ dangerOpacity: Number(e.target.value) / 100 })}
                className="studio-scrubber w-full"
              />
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.persPatternTitle}
              </div>
              <SegmentedRow<DangerPattern>
                value={personalization.dangerPattern}
                options={[
                  { value: 'solid', label: strings.persPatternSolid },
                  { value: 'hatch', label: strings.persPatternHatch },
                ]}
                onChange={(dangerPattern) => update({ dangerPattern })}
              />
            </div>
          </div>

          {/* Bracket Style, Line Thickness, Units */}
          <div className="space-y-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.persBracketTitle}
              </div>
              <SegmentedRow<OverlayBracketStyle>
                value={personalization.bracketStyle}
                options={[
                  { value: 'viewfinder', label: strings.persBracketViewfinder },
                  { value: 'full', label: strings.persBracketFull },
                  { value: 'corners', label: strings.persBracketCorners },
                  { value: 'crosshair', label: strings.persBracketCrosshair },
                ]}
                onChange={(bracketStyle) => update({ bracketStyle })}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {strings.persThicknessTitle}
                </div>
                <SegmentedRow<OverlayLineThickness>
                  value={personalization.lineThickness}
                  options={[
                    { value: 'thin', label: strings.persThicknessThin },
                    { value: 'standard', label: strings.persThicknessStandard },
                    { value: 'bold', label: strings.persThicknessBold },
                  ]}
                  onChange={(lineThickness) => update({ lineThickness })}
                />
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {strings.persUnitsTitle}
                </div>
                <SegmentedRow<UnitMode>
                  value={personalization.unitMode}
                  options={[
                    { value: 'px', label: strings.persUnitsPx },
                    { value: 'pct', label: strings.persUnitsPct },
                    { value: 'both', label: strings.persUnitsBoth },
                  ]}
                  onChange={(unitMode) => update({ unitMode })}
                />
              </div>
            </div>
          </div>

          {/* Watermark */}
          <div className="space-y-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.persWatermarkTitle}
              </span>
              <button
                type="button"
                onClick={() => update({ watermarkEnabled: !personalization.watermarkEnabled })}
                className={`relative h-6 w-11 rounded-full border transition-colors cursor-pointer ${
                  personalization.watermarkEnabled
                    ? 'border-[#00E5B0] bg-[#00E5B0]/30'
                    : 'border-[#2D323E] bg-[#14161A]'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full transition-transform ${
                    personalization.watermarkEnabled
                      ? 'translate-x-5 bg-[#00E5B0]'
                      : 'translate-x-0.5 bg-[#9BA3B0]'
                  }`}
                />
              </button>
            </div>
            <input
              type="text"
              value={personalization.watermarkText}
              onChange={(e) => update({ watermarkText: e.target.value })}
              placeholder={strings.persWatermarkPlaceholder}
              className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-3 py-2 text-[12px] text-[#F4F6F9] placeholder-[#9BA3B0]/60 focus:border-[#00E5B0] focus:outline-none"
            />
          </div>

          {/* Active Target Platforms */}
          <div className="space-y-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {strings.persTargetsTitle}
              </span>
              <span className="font-mono text-[10px] text-[#00E5B0]">
                {personalization.activeTargetPlatforms.length}/{BUILT_IN_PLATFORM_MODES.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {BUILT_IN_PLATFORM_MODES.map((mode) => {
                const checked = personalization.activeTargetPlatforms.includes(mode);
                const disabled = checked && personalization.activeTargetPlatforms.length <= 1;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleTargetPlatform(mode)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      checked
                        ? 'border-[#00E5B0]/60 bg-[#00E5B0]/14 text-[#00E5B0]'
                        : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                    }`}
                  >
                    <span
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019]'
                          : 'border-[#3E4556]'
                      }`}
                    >
                      {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span className="truncate">{strings.platformShort[mode]}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#9BA3B0]">{strings.persTargetsMinNote}</p>
          </div>

          {/* Brand Kits Manager */}
          <div className="space-y-2.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
              <Bookmark className="h-3 w-3 text-[#FFB703]" />
              <span>
                {strings.persBrandKitsTitle} ({personalization.brandKits.length})
              </span>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={kitName}
                onChange={(e) => setKitName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveKit();
                }}
                placeholder={strings.persBrandKitPlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[12px] text-[#F4F6F9] placeholder-[#9BA3B0]/60 focus:border-[#00E5B0] focus:outline-none"
              />
              <button
                type="button"
                disabled={!kitName.trim()}
                onClick={handleSaveKit}
                className="flex shrink-0 items-center gap-1 rounded-lg bg-[#00E5B0] px-3 py-1.5 text-[12px] font-semibold text-[#052019] disabled:opacity-40 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{strings.actionSave}</span>
              </button>
            </div>

            {personalization.brandKits.length === 0 ? (
              <p className="text-[11px] text-[#9BA3B0]">{strings.persBrandKitEmpty}</p>
            ) : (
              <div className="space-y-1.5">
                {personalization.brandKits.map((kit) => {
                  const isActive = personalization.activeBrandKitId === kit.id;
                  return (
                    <div
                      key={kit.id}
                      onClick={() => onApplyBrandKit(kit)}
                      className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#00E5B0] bg-[#00E5B0]/14'
                          : 'border-[#2D323E] bg-[#14161A] hover:border-[#3E4556]'
                      }`}
                    >
                      <div className="flex shrink-0 items-center -space-x-1">
                        <span
                          className="h-4 w-4 rounded-full border border-[#0B0C0E]"
                          style={{ backgroundColor: kit.safeAccentColor }}
                        />
                        <span
                          className="h-4 w-4 rounded-full border border-[#0B0C0E]"
                          style={{ backgroundColor: kit.dangerTintColor }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[12px] font-semibold text-[#F4F6F9]">
                            {kit.name}
                          </span>
                          {isActive && (
                            <span className="rounded bg-[#00E5B0]/20 px-1 py-0.5 font-mono text-[9px] font-bold text-[#00E5B0]">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                          {kit.watermarkText || '—'} · {kit.targetPlatforms.length} platforms
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={strings.actionDelete}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBrandKit(kit.id);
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

          {/* Web & Android Editions */}
          <div className="space-y-2.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                {locale === 'tr' ? 'Web & Android Sürümleri' : 'Web & Android Editions'}
              </span>
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider ${
                  isStandaloneApp
                    ? 'border-[#00E5B0]/50 bg-[#00E5B0]/14 text-[#00E5B0]'
                    : 'border-[#7DD3FC]/50 bg-[#7DD3FC]/14 text-[#7DD3FC]'
                }`}
              >
                {isStandaloneApp
                  ? locale === 'tr'
                    ? 'KURULU UYGULAMA (PWA)'
                    : 'INSTALLED APP (PWA)'
                  : locale === 'tr'
                    ? 'WEB STÜDYO'
                    : 'WEB STUDIO'}
              </span>
            </div>

            {/* Web / PWA Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2D323E] bg-[#14161A] p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Globe className="h-4 w-4 shrink-0 text-[#7DD3FC]" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[#F4F6F9]">
                    {isStandaloneApp
                      ? locale === 'tr'
                        ? 'Kurulu Uygulama (PWA)'
                        : 'Installed App (PWA)'
                      : locale === 'tr'
                        ? 'Web Studio (Tarayıcı)'
                        : 'Web Studio (Browser)'}
                  </div>
                  <div className="text-[10px] text-[#9BA3B0]">
                    {locale === 'tr'
                      ? '12 platform, SRT/VTT, 4K, NLE & Batch QA'
                      : '12 platforms, SRT/VTT, 4K, NLE & Batch QA'}
                  </div>
                </div>
              </div>
              {!isStandaloneApp && (
                <button
                  type="button"
                  onClick={() => {
                    if (canInstallPwa && onInstallPwa) {
                      onInstallPwa();
                    } else {
                      setShowInstallHint((v) => !v);
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#00E5B0]/50 bg-[#00E5B0]/14 px-2.5 py-1.5 text-[11px] font-semibold text-[#00E5B0] hover:bg-[#00E5B0]/22 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{locale === 'tr' ? 'Uygulama Olarak Yükle' : 'Install as App'}</span>
                </button>
              )}
            </div>

            {!isStandaloneApp && showInstallHint && (
              <p className="rounded-lg border border-[#2D323E] bg-[#0B0C0E] px-2.5 py-2 font-mono text-[10px] leading-relaxed text-[#9BA3B0]">
                {locale === 'tr'
                  ? 'Chrome → ⋮ → Uygulamayı yükle  •  Safari → Paylaş → Ana Ekrana Ekle'
                  : 'Chrome → ⋮ → Install app  •  Safari → Share → Add to Home Screen'}
              </p>
            )}

            {/* Native Android App Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2D323E] bg-[#14161A] p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <Smartphone className="h-4 w-4 shrink-0 text-[#00E5B0]" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[#F4F6F9]">
                    {locale === 'tr' ? 'Android Native Uygulama' : 'Android Native App'}
                  </div>
                  <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                    Kotlin / Jetpack Compose • cnpstar/framesafe-android
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <a
                  href="https://github.com/cnpstar/framesafe-android/releases/tag/android-latest"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00E5B0] px-2.5 py-1.5 text-[11px] font-bold text-[#052019] hover:opacity-95 transition-opacity"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{locale === 'tr' ? 'Android APK İndir' : 'Download Android APK'}</span>
                </a>
                <a
                  href="https://github.com/cnpstar/framesafe-android"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors"
                >
                  <span>{locale === 'tr' ? 'Android Reposu' : 'Android Repo'}</span>
                  <ExternalLink className="h-3 w-3 text-[#9BA3B0]" />
                </a>
              </div>
            </div>
          </div>

          {/* 100% On-Device Privacy & Output Spec */}
          <div className="space-y-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
            <div className="flex items-start gap-2.5">
              <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5B0]" />
              <div>
                <div className="text-[13px] font-semibold text-[#F4F6F9]">
                  {strings.settingsOfflineTitle}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#9BA3B0]">
                  {strings.settingsOfflineSubtitle}
                </p>
              </div>
            </div>
            <div className="h-px w-full bg-[#2D323E]" />
            <div className="flex items-start gap-2.5">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB703]" />
              <div>
                <div className="text-[13px] font-semibold text-[#F4F6F9]">
                  {strings.settingsExportSpecTitle}
                </div>
                <p className="mt-0.5 font-mono text-[10px] leading-relaxed text-[#9BA3B0]">
                  {strings.settingsExportSpecSubtitle}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-[#2D323E] px-5 py-3">
          <button
            type="button"
            onClick={onResetPersonalization}
            className="flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3 py-2 text-[12px] font-semibold text-[#9BA3B0] hover:border-[#3E4556] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{strings.persResetButton}</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl bg-[#00E5B0] px-4 py-2 text-[12px] font-semibold text-[#052019] hover:opacity-95 transition-opacity cursor-pointer"
          >
            {strings.actionDismiss}
          </button>
        </div>
      </div>
    </div>
  );
}

function ColorSwatchSection({
  title,
  presets,
  value,
  onChange,
}: {
  title: string;
  presets: readonly { id: string; label: string; hex: string }[];
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
          {title}
        </span>
        <span className="font-mono text-[10px] text-[#F4F6F9]">{value.toUpperCase()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {presets.map((preset) => {
          const active = value.toLowerCase() === preset.hex.toLowerCase();
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.label}
              aria-label={preset.label}
              onClick={() => onChange(preset.hex)}
              className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                active
                  ? 'scale-110 border-[#F4F6F9] shadow-[0_0_0_2px_#0B0C0E]'
                  : 'border-[#2D323E] hover:scale-105'
              }`}
              style={{ backgroundColor: preset.hex }}
            />
          );
        })}
        <label
          title="Custom color"
          className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-[#3E4556] bg-[#14161A] cursor-pointer"
        >
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#00E5B0'}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-10 w-10 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
      </div>
    </div>
  );
}

function SegmentedRow<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex rounded-lg border border-[#2D323E] bg-[#14161A] p-0.5">
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 rounded-md px-1.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              selected
                ? 'bg-[#00E5B0] text-[#052019]'
                : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
