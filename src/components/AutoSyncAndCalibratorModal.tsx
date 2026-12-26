import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ScanLine,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { buildAnonymizedProfileContribution } from '../data/communityContribution';
import {
  DEFAULT_REMOTE_REGISTRY_URL,
  type ProfileEdgeDiff,
  type SyncCheckResult,
} from '../data/profileSyncEngine';
import type { AppStrings } from '../i18n/strings';
import {
  BUNDLED_REGISTRY,
  EXPORT_HEIGHT,
  EXPORT_WIDTH,
  PlatformMode,
  clampSafeRect,
  type SafeZoneProfile,
  type SafeZoneRegistry,
} from '../model/safeZoneProfiles';
import {
  calibrateFromScreenshotPair,
  calibrateFromSingleScreenshot,
  loadImageToRgba,
  type CalibrationResult,
} from '../model/screenshotCalibrator';

export interface AutoSyncAndCalibratorModalProps {
  initialTab: 'sync' | 'calibrator';
  registry: SafeZoneRegistry;
  syncResult: SyncCheckResult | null;
  isCheckingSync: boolean;
  autoSyncEnabled: boolean;
  remoteRegistryUrl: string;
  activePlatform: PlatformMode;
  activePlatformLabel: string;
  activeProfile?: SafeZoneProfile;
  onToggleAutoSync: () => void;
  onChangeRemoteUrl: (url: string) => void;
  onCheckUpdates: () => void;
  onApplyRemoteUpdate: () => void;
  onApplyCalibratedOverride: (result: CalibrationResult) => void;
  onSaveCalibratedAsPreset: (name: string, result: CalibrationResult) => void;
  onDismiss: () => void;
  strings: AppStrings;
}

const PREVIEW_W = 270;
const PREVIEW_H = 480;

function formatDeltaPx(delta: number): string {
  if (delta === 0) return '0px';
  return delta > 0 ? `+${delta}px` : `${delta}px`;
}

function deltaToneClass(delta: number): string {
  if (delta > 0) return 'text-[#FF4D6D] font-semibold';
  if (delta < 0) return 'text-[#00E5B0] font-semibold';
  return 'text-[#9BA3B0]/70';
}

export function AutoSyncAndCalibratorModal({
  initialTab,
  registry,
  syncResult,
  isCheckingSync,
  autoSyncEnabled,
  remoteRegistryUrl,
  activePlatform,
  activePlatformLabel,
  activeProfile,
  onToggleAutoSync,
  onChangeRemoteUrl,
  onCheckUpdates,
  onApplyRemoteUpdate,
  onApplyCalibratedOverride,
  onSaveCalibratedAsPreset,
  onDismiss,
  strings,
}: AutoSyncAndCalibratorModalProps) {
  const [activeTab, setActiveTab] = useState<'sync' | 'calibrator'>(initialTab);
  const [calMode, setCalMode] = useState<'pair' | 'single'>('pair');
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [previewUrlA, setPreviewUrlA] = useState<string | null>(null);
  const [previewUrlB, setPreviewUrlB] = useState<string | null>(null);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [rawResult, setRawResult] = useState<CalibrationResult | null>(null);
  const [tuneTopPx, setTuneTopPx] = useState(210);
  const [tuneBottomPx, setTuneBottomPx] = useState(520);
  const [tuneLeftPx, setTuneLeftPx] = useState(48);
  const [tuneRightPx, setTuneRightPx] = useState(180);
  const [presetName, setPresetName] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputARef = useRef<HTMLInputElement | null>(null);
  const inputBRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!fileA) {
      setPreviewUrlA(null);
      return;
    }
    const url = URL.createObjectURL(fileA);
    setPreviewUrlA(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [fileA]);

  useEffect(() => {
    if (!fileB) {
      setPreviewUrlB(null);
      return;
    }
    const url = URL.createObjectURL(fileB);
    setPreviewUrlB(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [fileB]);

  const adjustedResult = useMemo<CalibrationResult | null>(() => {
    if (!rawResult) return null;
    const safeRect = clampSafeRect({
      left: tuneLeftPx / EXPORT_WIDTH,
      top: tuneTopPx / EXPORT_HEIGHT,
      right: 1 - tuneRightPx / EXPORT_WIDTH,
      bottom: 1 - tuneBottomPx / EXPORT_HEIGHT,
    });
    const rightColumnTop = Math.max(
      safeRect.top,
      Math.min(safeRect.bottom, rawResult.rightColumnTop),
    );
    return {
      ...rawResult,
      safeRect,
      topDangerBottom: safeRect.top,
      bottomDangerTop: safeRect.bottom,
      rightDangerLeft: safeRect.right,
      leftMarginRight: safeRect.left,
      rightColumnTop,
      rightColumnBottom: safeRect.bottom,
    };
  }, [rawResult, tuneTopPx, tuneBottomPx, tuneLeftPx, tuneRightPx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || activeTab !== 'calibrator') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;

    const drawOverlay = () => {
      if (cancelled) return;

      // 1. Translucent coral detected-UI mask
      if (
        rawResult?.overlayMaskRgba &&
        rawResult.maskWidth > 0 &&
        rawResult.maskHeight > 0
      ) {
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = rawResult.maskWidth;
        maskCanvas.height = rawResult.maskHeight;
        const mCtx = maskCanvas.getContext('2d');
        if (mCtx) {
          const imgData = new ImageData(
            new Uint8ClampedArray(rawResult.overlayMaskRgba),
            rawResult.maskWidth,
            rawResult.maskHeight,
          );
          mCtx.putImageData(imgData, 0, 0);
          ctx.drawImage(maskCanvas, 0, 0, PREVIEW_W, PREVIEW_H);
        }
      }

      // 2. Mint safe zone box
      if (adjustedResult) {
        const r = adjustedResult.safeRect;
        const sx = r.left * PREVIEW_W;
        const sy = r.top * PREVIEW_H;
        const sw = (r.right - r.left) * PREVIEW_W;
        const sh = (r.bottom - r.top) * PREVIEW_H;

        ctx.save();
        ctx.fillStyle = 'rgba(0, 229, 176, 0.08)';
        ctx.fillRect(sx, sy, sw, sh);
        ctx.strokeStyle = '#00E5B0';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sx, sy, sw, sh);

        // Corner brackets
        const len = Math.min(18, sw * 0.25, sh * 0.25);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, sy + len);
        ctx.lineTo(sx, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx + sw - len, sy);
        ctx.lineTo(sx + sw, sy);
        ctx.lineTo(sx + sw, sy + len);
        ctx.moveTo(sx, sy + sh - len);
        ctx.lineTo(sx, sy + sh);
        ctx.lineTo(sx + len, sy + sh);
        ctx.moveTo(sx + sw - len, sy + sh);
        ctx.lineTo(sx + sw, sy + sh);
        ctx.lineTo(sx + sw, sy + sh - len);
        ctx.stroke();

        const label = `${Math.round((r.right - r.left) * EXPORT_WIDTH)}×${Math.round(
          (r.bottom - r.top) * EXPORT_HEIGHT,
        )}px`;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = 'rgba(11, 12, 14, 0.85)';
        ctx.fillRect(sx + 6, sy + 6, tw, 18);
        ctx.fillStyle = '#00E5B0';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, sx + 12, sy + 15);
        ctx.restore();
      }
    };

    ctx.fillStyle = '#0B0C0E';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);

    if (!previewUrlA) {
      drawOverlay();
      return;
    }

    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      ctx.fillStyle = '#0B0C0E';
      ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
      ctx.drawImage(img, 0, 0, PREVIEW_W, PREVIEW_H);
      drawOverlay();
    };
    img.onerror = () => {
      if (!cancelled) drawOverlay();
    };
    img.src = previewUrlA;

    return () => {
      cancelled = true;
    };
  }, [activeTab, previewUrlA, rawResult, adjustedResult]);

  const handleRunCalibration = async () => {
    if (!fileA) return;
    if (calMode === 'pair' && !fileB) return;

    setIsCalibrating(true);
    setCalError(null);
    try {
      const imgA = await loadImageToRgba(fileA, 180, 320);
      let res: CalibrationResult;
      if (calMode === 'pair' && fileB) {
        const imgB = await loadImageToRgba(fileB, 180, 320);
        res = calibrateFromScreenshotPair(imgA.pixels, imgB.pixels, imgA.width, imgA.height);
      } else {
        res = calibrateFromSingleScreenshot(imgA.pixels, imgA.width, imgA.height);
      }
      setRawResult(res);
      setTuneTopPx(Math.round(res.safeRect.top * EXPORT_HEIGHT));
      setTuneBottomPx(Math.round((1 - res.safeRect.bottom) * EXPORT_HEIGHT));
      setTuneLeftPx(Math.round(res.safeRect.left * EXPORT_WIDTH));
      setTuneRightPx(Math.round((1 - res.safeRect.right) * EXPORT_WIDTH));
    } catch {
      setCalError(strings.calErrorDecode);
    } finally {
      setIsCalibrating(false);
    }
  };

  const verifiedCount = registry.profiles.filter((p) => p.confidence === 'verified').length;
  const baseProfile = useMemo<SafeZoneProfile>(() => {
    return (
      BUNDLED_REGISTRY.profiles.find((p) => p.mode === activePlatform) ??
      registry.profiles.find((p) => p.mode === activePlatform) ??
      BUNDLED_REGISTRY.profiles[0] ??
      registry.profiles[0]
    );
  }, [activePlatform, registry.profiles]);

  const syncContributionProfile = useMemo<SafeZoneProfile>(() => {
    if (activeProfile) return activeProfile;
    return registry.profiles.find((p) => p.mode === activePlatform) ?? baseProfile;
  }, [activeProfile, registry.profiles, activePlatform, baseProfile]);

  const calContributionProfile = useMemo<SafeZoneProfile>(() => {
    if (!adjustedResult) return syncContributionProfile;
    return {
      ...baseProfile,
      safeRect: adjustedResult.safeRect,
      topDangerBottom: adjustedResult.topDangerBottom,
      bottomDangerTop: adjustedResult.bottomDangerTop,
      rightDangerLeft: adjustedResult.rightDangerLeft,
      leftMarginRight: adjustedResult.leftMarginRight,
      rightColumnTop: adjustedResult.rightColumnTop,
      rightColumnBottom: adjustedResult.rightColumnBottom,
      chromeElements:
        adjustedResult.detectedChrome.length > 0
          ? adjustedResult.detectedChrome
          : baseProfile.chromeElements,
      confidence: 'custom',
      isCustomized: true,
    };
  }, [adjustedResult, baseProfile, syncContributionProfile]);

  const changelogItems =
    syncResult?.changelog && syncResult.changelog.length > 0
      ? syncResult.changelog
      : registry.changelog;
  const canApplyUpdate =
    syncResult?.status === 'update_available' && Boolean(syncResult.remoteRegistry);
  const canRunCal = Boolean(fileA && (calMode === 'single' || fileB));
  const confidenceTone =
    rawResult && rawResult.confidence >= 75
      ? 'border-[#00E5B0]/50 bg-[#00E5B0]/14 text-[#00E5B0]'
      : rawResult && rawResult.confidence >= 45
        ? 'border-[#FFB703]/50 bg-[#FFB703]/14 text-[#FFB703]'
        : 'border-[#FF4D6D]/50 bg-[#FF4D6D]/14 text-[#FF4D6D]';

  const handleSavePreset = () => {
    if (!adjustedResult) return;
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveCalibratedAsPreset(trimmed, adjustedResult);
    setPresetName('');
  };

  const handleDropFile = (slot: 'A' | 'B', e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f && f.type.startsWith('image/')) {
      if (slot === 'A') setFileA(f);
      else setFileB(f);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.syncModalTitle}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-3xl border border-[#2D323E] bg-[#14161A] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#2D323E] px-5 py-3.5">
          <h2 className="text-[18px] font-bold tracking-tight text-[#F4F6F9]">
            {strings.syncModalTitle}
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={strings.actionClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Tab Bar */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[#2D323E] bg-[#0F1115] px-5 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'sync'
                ? 'bg-[#00E5B0] text-[#052019]'
                : 'text-[#9BA3B0] hover:bg-[#1A1D23] hover:text-[#F4F6F9]'
            }`}
          >
            <CloudDownload className="h-3.5 w-3.5" />
            <span>{strings.syncTabFeed}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('calibrator')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'calibrator'
                ? 'bg-[#00E5B0] text-[#052019]'
                : 'text-[#9BA3B0] hover:bg-[#1A1D23] hover:text-[#F4F6F9]'
            }`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span>{strings.syncTabCalibrator}</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {activeTab === 'sync' ? (
            <div className="space-y-3.5">
              {/* Registry Stats */}
              <div className="grid grid-cols-3 gap-2">
                <StatCard label={strings.syncCurrentVersion} value={`v${registry.registryVersion}`} accent />
                <StatCard label={strings.syncUpdatedAt} value={registry.updatedAt.slice(0, 10)} />
                <StatCard
                  label={strings.syncVerifiedCount}
                  value={`${verifiedCount}/${registry.profiles.length}`}
                />
              </div>

              {/* Auto-Sync toggle & URL */}
              <div className="space-y-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#F4F6F9]">
                    {strings.syncAutoSyncToggle}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleAutoSync}
                    className={`relative h-6 w-11 rounded-full border transition-colors cursor-pointer ${
                      autoSyncEnabled
                        ? 'border-[#00E5B0] bg-[#00E5B0]/30'
                        : 'border-[#2D323E] bg-[#14161A]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full transition-transform ${
                        autoSyncEnabled
                          ? 'translate-x-5 bg-[#00E5B0]'
                          : 'translate-x-0.5 bg-[#9BA3B0]'
                      }`}
                    />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                      {strings.syncFeedUrlLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => onChangeRemoteUrl(DEFAULT_REMOTE_REGISTRY_URL)}
                      className="flex items-center gap-1 font-mono text-[10px] text-[#7DD3FC] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>{strings.syncResetOfficialUrl}</span>
                    </button>
                  </div>
                  <input
                    type="url"
                    value={remoteRegistryUrl}
                    onChange={(e) => onChangeRemoteUrl(e.target.value)}
                    className="w-full rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F6F9] focus:border-[#00E5B0] focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={isCheckingSync}
                  onClick={onCheckUpdates}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22262F] border border-[#3E4556] px-3 py-2 text-[13px] font-semibold text-[#F4F6F9] hover:border-[#00E5B0] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isCheckingSync ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#00E5B0]" />
                  ) : (
                    <RefreshCw className="h-4 w-4 text-[#00E5B0]" />
                  )}
                  <span>{isCheckingSync ? strings.syncChecking : strings.syncCheckButton}</span>
                </button>
              </div>

              {/* Status Banner */}
              {syncResult && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12px] ${
                    syncResult.status === 'update_available'
                      ? 'border-[#FFB703]/55 bg-[#FFB703]/12 text-[#FFB703]'
                      : syncResult.status === 'up_to_date'
                        ? 'border-[#00E5B0]/50 bg-[#00E5B0]/12 text-[#00E5B0]'
                        : 'border-[#FF4D6D]/55 bg-[#FF4D6D]/12 text-[#FF4D6D]'
                  }`}
                >
                  {syncResult.status === 'up_to_date' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">
                      {syncResult.status === 'update_available'
                        ? strings.syncStatusUpdateAvailable(syncResult.remoteVersion ?? '')
                        : syncResult.status === 'up_to_date'
                          ? strings.syncStatusUpToDate
                          : strings.syncStatusError}
                    </div>
                    {syncResult.errorMessage && (
                      <div className="mt-0.5 font-mono text-[10px] opacity-85">
                        {syncResult.errorMessage}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Edge Pixel Diff Table */}
              {syncResult && syncResult.diffs.length > 0 && (
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
                  <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.syncDiffTableTitle}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-[#2D323E] text-[10px] text-[#9BA3B0]">
                          <th className="py-1.5 pr-2 font-semibold">{strings.syncDiffPlatformCol}</th>
                          <th className="py-1.5 px-1.5 text-right font-semibold">{strings.syncDiffTopCol}</th>
                          <th className="py-1.5 px-1.5 text-right font-semibold">{strings.syncDiffBottomCol}</th>
                          <th className="py-1.5 px-1.5 text-right font-semibold">{strings.syncDiffLeftCol}</th>
                          <th className="py-1.5 pl-1.5 text-right font-semibold">{strings.syncDiffRightCol}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {syncResult.diffs.map((diff: ProfileEdgeDiff) => (
                          <tr key={diff.mode} className="border-b border-[#2D323E]/50 last:border-0">
                            <td className="py-1.5 pr-2 text-[#F4F6F9]">
                              {strings.platformShort[diff.mode] ?? diff.mode}
                            </td>
                            <td className={`py-1.5 px-1.5 text-right ${deltaToneClass(diff.topDeltaPx)}`}>
                              {formatDeltaPx(diff.topDeltaPx)}
                            </td>
                            <td className={`py-1.5 px-1.5 text-right ${deltaToneClass(diff.bottomDeltaPx)}`}>
                              {formatDeltaPx(diff.bottomDeltaPx)}
                            </td>
                            <td className={`py-1.5 px-1.5 text-right ${deltaToneClass(diff.leftDeltaPx)}`}>
                              {formatDeltaPx(diff.leftDeltaPx)}
                            </td>
                            <td className={`py-1.5 pl-1.5 text-right ${deltaToneClass(diff.rightDeltaPx)}`}>
                              {formatDeltaPx(diff.rightDeltaPx)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Changelog */}
              {changelogItems.length > 0 && (
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
                  <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.syncChangelogTitle}
                  </div>
                  <ul className="space-y-1 text-[11px] text-[#F4F6F9]/90">
                    {changelogItems.slice(0, 6).map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#00E5B0]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {canApplyUpdate && (
                <button
                  type="button"
                  onClick={onApplyRemoteUpdate}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-4 py-2.5 text-[13px] font-bold text-[#052019] hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <CloudDownload className="h-4 w-4" />
                  <span>{strings.syncApplyUpdateCta}</span>
                </button>
              )}

              <CommunityContributionCard
                profile={syncContributionProfile}
                baseProfile={baseProfile}
                strings={strings}
              />
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Sub-mode switcher */}
              <div className="flex rounded-lg border border-[#2D323E] bg-[#0F1115] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setCalMode('pair');
                    setRawResult(null);
                  }}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                    calMode === 'pair'
                      ? 'bg-[#22262F] text-[#00E5B0]'
                      : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                  }`}
                >
                  {strings.calModePair}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalMode('single');
                    setRawResult(null);
                  }}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                    calMode === 'single'
                      ? 'bg-[#22262F] text-[#00E5B0]'
                      : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                  }`}
                >
                  {strings.calModeSingle}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_240px]">
                {/* Left: Upload Slots + Fine Tune + Apply */}
                <div className="space-y-3">
                  <div className={`grid gap-2 ${calMode === 'pair' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <UploadSlot
                      label={strings.calDropShotA}
                      hint={strings.calPickHint}
                      file={fileA}
                      previewUrl={previewUrlA}
                      onDrop={(e) => handleDropFile('A', e)}
                      onClick={() => inputARef.current?.click()}
                    />
                    {calMode === 'pair' && (
                      <UploadSlot
                        label={strings.calDropShotB}
                        hint={strings.calPickHint}
                        file={fileB}
                        previewUrl={previewUrlB}
                        onDrop={(e) => handleDropFile('B', e)}
                        onClick={() => inputBRef.current?.click()}
                      />
                    )}
                  </div>

                  <input
                    ref={inputARef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFileA(f);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={inputBRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFileB(f);
                      e.target.value = '';
                    }}
                  />

                  <button
                    type="button"
                    disabled={!canRunCal || isCalibrating}
                    onClick={handleRunCalibration}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-3 py-2 text-[13px] font-bold text-[#052019] disabled:opacity-45 cursor-pointer"
                  >
                    {isCalibrating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ScanLine className="h-4 w-4" />
                    )}
                    <span>{isCalibrating ? strings.calRunning : strings.calRunButton}</span>
                  </button>

                  {calError && (
                    <div className="rounded-lg border border-[#FF4D6D]/50 bg-[#FF4D6D]/12 px-3 py-2 text-[11px] text-[#FF4D6D]">
                      {calError}
                    </div>
                  )}

                  {rawResult && adjustedResult && (
                    <div className="space-y-3 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${confidenceTone}`}
                        >
                          {strings.calConfidenceLabel(rawResult.confidence)}
                        </span>
                        <span className="font-mono text-[10px] text-[#9BA3B0]">
                          {strings.calDetectedChromeCount(rawResult.detectedChrome.length)}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#9BA3B0]">
                        {rawResult.summary}
                      </p>

                      {/* Fine-tune sliders */}
                      <div className="space-y-2 border-t border-[#2D323E] pt-2.5">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                          {strings.calFineTuneTitle}
                        </div>
                        <FineTuneSlider
                          label={strings.frameMarginTop}
                          value={tuneTopPx}
                          max={Math.round(EXPORT_HEIGHT * 0.45)}
                          onChange={setTuneTopPx}
                        />
                        <FineTuneSlider
                          label={strings.frameMarginBottom}
                          value={tuneBottomPx}
                          max={Math.round(EXPORT_HEIGHT * 0.55)}
                          onChange={setTuneBottomPx}
                        />
                        <FineTuneSlider
                          label={strings.frameMarginLeft}
                          value={tuneLeftPx}
                          max={Math.round(EXPORT_WIDTH * 0.35)}
                          onChange={setTuneLeftPx}
                        />
                        <FineTuneSlider
                          label={strings.frameMarginRight}
                          value={tuneRightPx}
                          max={Math.round(EXPORT_WIDTH * 0.45)}
                          onChange={setTuneRightPx}
                        />
                      </div>

                      {/* Apply actions */}
                      <div className="space-y-2 border-t border-[#2D323E] pt-2.5">
                        {activePlatform !== PlatformMode.COMMON_ALL && (
                          <button
                            type="button"
                            onClick={() => onApplyCalibratedOverride(adjustedResult)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#00E5B0] bg-[#00E5B0]/15 px-3 py-2 text-[12px] font-semibold text-[#00E5B0] hover:bg-[#00E5B0]/25 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{strings.calApplyToPlatform(activePlatformLabel)}</span>
                          </button>
                        )}
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={presetName}
                            onChange={(e) => setPresetName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSavePreset();
                            }}
                            placeholder={strings.calPresetNamePlaceholder}
                            className="min-w-0 flex-1 rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[11px] text-[#F4F6F9] placeholder-[#9BA3B0]/60 focus:border-[#00E5B0] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!presetName.trim()}
                            onClick={handleSavePreset}
                            className="flex shrink-0 items-center gap-1 rounded-lg bg-[#00E5B0] px-2.5 py-1.5 text-[11px] font-semibold text-[#052019] disabled:opacity-40 cursor-pointer"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>{strings.actionSave}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Live Canvas Preview */}
                <div className="flex flex-col items-center">
                  <div className="relative w-full max-w-[240px] overflow-hidden rounded-xl border border-[#2D323E] bg-[#0B0C0E] aspect-[9/16]">
                    <canvas
                      ref={canvasRef}
                      width={PREVIEW_W}
                      height={PREVIEW_H}
                      className="h-full w-full block"
                    />
                    {!previewUrlA && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-[11px] text-[#9BA3B0]">
                        {strings.calPreviewEmpty}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <CommunityContributionCard
                profile={calContributionProfile}
                baseProfile={baseProfile}
                strings={strings}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-2.5">
      <div className="font-mono text-[9px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
        {label}
      </div>
      <div
        className={`mt-1 truncate font-mono text-[13px] font-bold ${
          accent ? 'text-[#00E5B0]' : 'text-[#F4F6F9]'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function UploadSlot({
  label,
  hint,
  file,
  previewUrl,
  onDrop,
  onClick,
}: {
  label: string;
  hint: string;
  file: File | null;
  previewUrl: string | null;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-2.5 py-2.5 text-center transition-colors cursor-pointer ${
        file
          ? 'border-[#00E5B0]/65 bg-[#00E5B0]/10'
          : 'border-[#3E4556] bg-[#1A1D23] hover:border-[#00E5B0]/50'
      }`}
    >
      {previewUrl ? (
        <img
          src={previewUrl}
          alt={label}
          className="h-12 w-7 rounded border border-[#2D323E] object-cover"
        />
      ) : (
        <Upload className="h-4 w-4 text-[#9BA3B0]" />
      )}
      <div className="mt-1.5 text-[11px] font-semibold text-[#F4F6F9] leading-tight">
        {label}
      </div>
      <div className="mt-0.5 max-w-full break-words leading-snug font-mono text-[9px] text-[#9BA3B0]">
        {file ? file.name : hint}
      </div>
    </div>
  );
}

function FineTuneSlider({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-[#9BA3B0]">{label}</span>
        <span className="font-mono font-semibold text-[#00E5B0]">{value}px</span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        value={Math.max(0, Math.min(max, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-scrubber w-full"
      />
    </div>
  );
}

function CommunityContributionCard({
  profile,
  baseProfile,
  strings,
}: {
  profile: SafeZoneProfile;
  baseProfile: SafeZoneProfile;
  strings: AppStrings;
}) {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const payload = useMemo(() => {
    const compareBase = profile.mode === baseProfile.mode ? baseProfile : undefined;
    return buildAnonymizedProfileContribution(profile, compareBase);
  }, [profile, baseProfile]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopyJson = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload.jsonSnippet);
        setCopied(true);
        return;
      }
    } catch {
      // Fallback below.
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = payload.jsonSnippet;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
    } catch {
      // Ignore copy errors cleanly in restricted contexts.
    }
  };

  return (
    <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#00E5B0]" />
          <span className="truncate text-[12px] font-bold text-[#F4F6F9]">
            {strings.contribCardTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="flex shrink-0 items-center gap-1 rounded-md border border-[#2D323E] bg-[#14161A] px-2 py-0.5 font-mono text-[10px] text-[#9BA3B0] hover:text-[#F4F6F9] cursor-pointer"
        >
          <span>{showPreview ? strings.contribHidePreview : strings.contribShowPreview}</span>
          {showPreview ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-[#9BA3B0]">{strings.contribPrivacyNote}</p>

      {showPreview && (
        <pre className="max-h-40 overflow-auto rounded-lg border border-[#2D323E] bg-[#0B0C0E] p-2.5 font-mono text-[10px] leading-relaxed text-[#7DD3FC]">
          {payload.jsonSnippet}
        </pre>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyJson}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
            copied
              ? 'border-[#00E5B0]/60 bg-[#00E5B0]/15 text-[#00E5B0]'
              : 'border-[#3E4556] bg-[#22262F] text-[#F4F6F9] hover:border-[#00E5B0]'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? strings.contribCopiedBadge : strings.contribCopyJsonBtn}</span>
        </button>

        <a
          href={payload.githubIssueUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#00E5B0] px-3 py-2 text-[11px] font-bold text-[#052019] hover:opacity-95 transition-opacity"
        >
          <span className="truncate">{strings.contribGithubBtn}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
        </a>
      </div>
    </div>
  );
}
