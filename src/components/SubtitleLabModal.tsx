import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  CheckCircle2,
  Download,
  FileText,
  Play,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../export/pngExport';
import type { AppLocale, AppStrings } from '../i18n/strings';
import { EXPORT_HEIGHT, EXPORT_WIDTH, type SafeZoneProfile } from '../model/safeZoneProfiles';
import {
  SAMPLE_SRT_EN,
  SAMPLE_SRT_TR,
  exportSubtitlesAsSrt,
  exportSubtitlesAsVtt,
  parseSubtitleFile,
  type SubtitleCue,
  type SubtitleScanReport,
  type SubtitleStyleConfig,
} from '../model/subtitleEngine';

export interface SubtitleLabModalProps {
  cues: SubtitleCue[];
  styleConfig: SubtitleStyleConfig;
  scanReport: SubtitleScanReport;
  targetProfiles: SafeZoneProfile[];
  locale: AppLocale;
  currentVideoTimeSec: number;
  isVideo: boolean;
  onChangeCues: (cues: SubtitleCue[]) => void;
  onChangeStyle: (style: SubtitleStyleConfig) => void;
  onAutoLift: () => void;
  onJumpToTimestamp: (sec: number) => void;
  onDismiss: () => void;
  strings: AppStrings;
}

function formatTimecodeShort(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalTenths = Math.round(safe * 10);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hours = Math.floor(totalMin / 60);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad2(hours)}:${pad2(min)}:${pad2(sec)}.${tenths}`;
  }
  return `${pad2(min)}:${pad2(sec)}.${tenths}`;
}

function readString(strings: AppStrings, key: string, fallback: string): string {
  const s = strings as unknown as Record<string, string | undefined>;
  const val = s[key];
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

function resolveShortPlatform(profile: SafeZoneProfile, strings: AppStrings): string {
  const map = strings.platformShort as Partial<Record<string, string>>;
  return map[profile.mode] ?? profile.name ?? profile.slug ?? String(profile.mode);
}

export function SubtitleLabModal({
  cues,
  styleConfig,
  scanReport,
  targetProfiles,
  locale,
  currentVideoTimeSec,
  isVideo,
  onChangeCues,
  onChangeStyle,
  onAutoLift,
  onJumpToTimestamp,
  onDismiss,
  strings,
}: SubtitleLabModalProps) {
  const isTr = locale === 'tr';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState<string>(() =>
    cues.length > 0 ? exportSubtitlesAsSrt(cues) : '',
  );
  const [parseFeedback, setParseFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  const title = readString(
    strings,
    'subtitleLabTitle',
    isTr ? 'Altyazı Güvenli Alan Laboratuvarı' : 'Subtitle Safe-Zone Lab',
  );

  const previewCue = useMemo(() => {
    if (isVideo && cues.length > 0) {
      const active = cues.find(
        (c) => currentVideoTimeSec >= c.startSec && currentVideoTimeSec < c.endSec,
      );
      if (active) return active;
    }
    return scanReport.worstCue?.cue ?? cues[0] ?? null;
  }, [cues, currentVideoTimeSec, isVideo, scanReport.worstCue]);

  const hasCollisions = scanReport.collidingCueCount > 0;
  const allSafe = scanReport.totalCues > 0 && !hasCollisions;

  const parseAndApply = (source: string, originLabel?: string) => {
    const parsed = parseSubtitleFile(source);
    if (parsed.length === 0) {
      setParseFeedback({
        kind: 'error',
        message: isTr
          ? 'Geçerli .srt veya .vtt zaman satırı bulunamadı.'
          : 'No valid .srt or .vtt cue timestamps found.',
      });
      return;
    }
    onChangeCues(parsed);
    setParseFeedback({
      kind: 'ok',
      message: originLabel
        ? isTr
          ? `${originLabel}: ${parsed.length} altyazı yüklendi.`
          : `${originLabel}: loaded ${parsed.length} cue${parsed.length === 1 ? '' : 's'}.`
        : isTr
          ? `${parsed.length} altyazı ayrıştırıldı.`
          : `Parsed ${parsed.length} cue${parsed.length === 1 ? '' : 's'}.`,
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setRawText(text);
      parseAndApply(text, file.name);
    } catch {
      setParseFeedback({
        kind: 'error',
        message: isTr ? 'Dosya okunamadı.' : 'Could not read subtitle file.',
      });
    }
  };

  const handleLoadSample = () => {
    const sample = isTr ? SAMPLE_SRT_TR : SAMPLE_SRT_EN;
    setRawText(sample);
    parseAndApply(sample, isTr ? 'Örnek Altyazı' : 'Sample Subtitles');
  };

  const handleClear = () => {
    setRawText('');
    onChangeCues([]);
    setParseFeedback(null);
  };

  const handleExportVtt = () => {
    if (cues.length === 0) return;
    const content = exportSubtitlesAsVtt(cues, styleConfig);
    const blob = new Blob([content], { type: 'text/vtt;charset=utf-8' });
    triggerFileDownload(blob, 'framesafe_subtitles_safe.vtt');
  };

  const handleExportSrt = () => {
    if (cues.length === 0) return;
    const content = exportSubtitlesAsSrt(cues);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    triggerFileDownload(blob, 'framesafe_subtitles.srt');
  };

  const yBottomPct = Math.round(styleConfig.yBottomNorm * 100);
  const yBottomPx = Math.round(styleConfig.yBottomNorm * EXPORT_HEIGHT);
  const maxWidthPct = Math.round(styleConfig.maxWidthNorm * 100);
  const maxWidthPx = Math.round(styleConfig.maxWidthNorm * EXPORT_WIDTH);
  const recommendedYPct = Math.round(scanReport.recommendedYBottomNorm * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-[#2D323E] bg-[#14161A] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#2D323E] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#00E5B0]/40 bg-[#00E5B0]/12 text-[#00E5B0]">
              <Subtitles className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold tracking-tight text-[#F4F6F9]">
                {title}
              </h2>
              <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                {isTr
                  ? `.srt / .vtt denetimi • ${targetProfiles.length} hedef platform`
                  : `.srt / .vtt collision audit • ${targetProfiles.length} target platform${targetProfiles.length === 1 ? '' : 's'}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={strings.actionClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9BA3B0] transition-colors hover:bg-[#22262F] hover:text-[#F4F6F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Summary Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#2D323E] bg-[#0B0C0E] px-5 py-2.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1 text-[#F4F6F9]">
              <span className="text-[#9BA3B0]">{isTr ? 'Toplam' : 'Cues'}: </span>
              <strong>{scanReport.totalCues}</strong>
            </span>
            <span
              className={`rounded-lg border px-2.5 py-1 ${
                hasCollisions
                  ? 'border-[#FF4D6D]/50 bg-[#FF4D6D]/14 text-[#FF4D6D]'
                  : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0]'
              }`}
            >
              <span>{isTr ? 'Çakışan' : 'Colliding'}: </span>
              <strong>{scanReport.collidingCueCount}</strong>
            </span>
            {allSafe && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E5B0]/50 bg-[#00E5B0]/14 px-2.5 py-1 font-bold text-[#00E5B0]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isTr ? 'HER YERDE GÜVENLİ' : 'SAFE EVERYWHERE'}
              </span>
            )}
            {hasCollisions && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB703]/45 bg-[#FFB703]/12 px-2.5 py-1 text-[#FFB703]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {isTr ? `Önerilen Y: %${recommendedYPct}` : `Recommended Y: ${recommendedYPct}%`}
              </span>
            )}
            {scanReport.totalCues === 0 && (
              <span className="rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1 text-[#9BA3B0]">
                {isTr ? 'Altyazı yüklenmedi' : 'No cues loaded'}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={cues.length === 0}
            onClick={onAutoLift}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              hasCollisions
                ? 'bg-[#00E5B0] text-[#052019] shadow-md hover:opacity-95'
                : 'border border-[#00E5B0]/45 bg-[#00E5B0]/14 text-[#00E5B0] hover:bg-[#00E5B0]/22'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {readString(
              strings,
              'subtitleAutoLiftCta',
              isTr ? 'Güvenli Alana Otomatik Kaldır' : 'Auto-Lift into Safe Zone',
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            {/* Left Column: Input + Style Controls */}
            <div className="min-w-0 space-y-4">
              {/* Input Card */}
              <div className="space-y-3 rounded-2xl border border-[#2D323E] bg-[#1A1D23] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {isTr ? '.SRT / .VTT Kaynağı' : '.SRT / .VTT Input'}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".srt,.vtt,text/plain,text/vtt"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#22262F] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#00E5B0]/60 hover:text-[#00E5B0] cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {isTr ? 'Dosya Yükle' : 'Upload File'}
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#7DD3FC]/40 bg-[#7DD3FC]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#7DD3FC] transition-colors hover:bg-[#7DD3FC]/20 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {isTr ? 'Örnek Altyazı Yükle' : 'Load Sample Subtitles'}
                    </button>
                  </div>
                </div>

                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={6}
                  spellCheck={false}
                  placeholder={
                    isTr
                      ? '1\n00:00:00,000 --> 00:00:03,000\nBuraya .srt veya .vtt metnini yapıştırın...'
                      : '1\n00:00:00,000 --> 00:00:03,000\nPaste raw .srt or .vtt captions here...'
                  }
                  className="w-full resize-y rounded-xl border border-[#2D323E] bg-[#0B0C0E] p-3 font-mono text-[11px] leading-relaxed text-[#F4F6F9] placeholder:text-[#6B7380]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => parseAndApply(rawText)}
                      disabled={rawText.trim().length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#22262F] px-3 py-1.5 text-[11px] font-bold text-[#F4F6F9] border border-[#2D323E] hover:border-[#00E5B0] hover:text-[#00E5B0] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isTr ? 'Ayrıştır ve Tara' : 'Parse & Scan'}
                    </button>
                    {(cues.length > 0 || rawText.length > 0) && (
                      <button
                        type="button"
                        onClick={handleClear}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2D323E] px-2.5 py-1.5 text-[11px] font-semibold text-[#9BA3B0] transition-colors hover:border-[#FF4D6D]/50 hover:text-[#FF4D6D] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        {isTr ? 'Temizle' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {parseFeedback && (
                    <span
                      className={`font-mono text-[10px] ${
                        parseFeedback.kind === 'ok' ? 'text-[#00E5B0]' : 'text-[#FF4D6D]'
                      }`}
                    >
                      {parseFeedback.message}
                    </span>
                  )}
                </div>
              </div>

              {/* Style Sliders Card */}
              <div className="space-y-3.5 rounded-2xl border border-[#2D323E] bg-[#1A1D23] p-4">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {isTr ? 'Yerleşim ve Stil' : 'Subtitle Position & Style'}
                </div>

                {/* Y-Bottom */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F6F9]">
                      {isTr ? 'Alt Kenar (Y-Bottom)' : 'Y-Bottom Position'}
                    </span>
                    <span className="font-mono text-[11px] text-[#00E5B0]">
                      {yBottomPct}% · {yBottomPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={92}
                    step={1}
                    value={Math.min(92, Math.max(30, yBottomPct))}
                    onChange={(e) =>
                      onChangeStyle({
                        ...styleConfig,
                        yBottomNorm: Number(e.target.value) / 100,
                      })
                    }
                    className="studio-slider w-full"
                  />
                </label>

                {/* Max Width */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F6F9]">
                      {isTr ? 'Maksimum Genişlik' : 'Max Width'}
                    </span>
                    <span className="font-mono text-[11px] text-[#7DD3FC]">
                      {maxWidthPct}% · {maxWidthPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={95}
                    step={1}
                    value={Math.min(95, Math.max(45, maxWidthPct))}
                    onChange={(e) =>
                      onChangeStyle({
                        ...styleConfig,
                        maxWidthNorm: Number(e.target.value) / 100,
                      })
                    }
                    className="studio-slider w-full"
                  />
                </label>

                {/* Font Size */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F6F9]">
                      {isTr ? 'Yazı Boyutu' : 'Font Size'}
                    </span>
                    <span className="font-mono text-[11px] text-[#FFB703]">
                      {Math.round(styleConfig.fontSizePx)}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={28}
                    max={72}
                    step={1}
                    value={Math.min(72, Math.max(28, Math.round(styleConfig.fontSizePx)))}
                    onChange={(e) =>
                      onChangeStyle({
                        ...styleConfig,
                        fontSizePx: Number(e.target.value),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </label>

                {/* Backdrop + Align */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    aria-pressed={styleConfig.hasBackdrop}
                    onClick={() =>
                      onChangeStyle({ ...styleConfig, hasBackdrop: !styleConfig.hasBackdrop })
                    }
                    className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      styleConfig.hasBackdrop
                        ? 'border-[#00E5B0]/55 bg-[#00E5B0]/14 text-[#00E5B0]'
                        : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                    }`}
                  >
                    {isTr ? 'Arka Plan Kutusu' : 'Backdrop'}:{' '}
                    {styleConfig.hasBackdrop ? (isTr ? 'Açık' : 'On') : isTr ? 'Kapalı' : 'Off'}
                  </button>

                  <div className="flex rounded-lg border border-[#2D323E] bg-[#14161A] p-0.5">
                    <button
                      type="button"
                      aria-label={isTr ? 'Ortala' : 'Align center'}
                      onClick={() => onChangeStyle({ ...styleConfig, align: 'center' })}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        styleConfig.align === 'center'
                          ? 'bg-[#22262F] text-[#00E5B0]'
                          : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      <AlignCenter className="h-3.5 w-3.5" />
                      {isTr ? 'Orta' : 'Center'}
                    </button>
                    <button
                      type="button"
                      aria-label={isTr ? 'Sola hizala' : 'Align left'}
                      onClick={() => onChangeStyle({ ...styleConfig, align: 'left' })}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        styleConfig.align === 'left'
                          ? 'bg-[#22262F] text-[#00E5B0]'
                          : 'text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      <AlignLeft className="h-3.5 w-3.5" />
                      {isTr ? 'Sol' : 'Left'}
                    </button>
                  </div>
                </div>

                {/* Live Mini Preview Strip */}
                {previewCue && (
                  <div className="rounded-xl border border-[#2D323E] bg-[#0B0C0E] p-3">
                    <div className="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-[#9BA3B0]">
                      <span>{isTr ? 'Stil Önizleme' : 'Live Style Preview'}</span>
                      <span>
                        #{previewCue.index} · {formatTimecodeShort(previewCue.startSec)}
                      </span>
                    </div>
                    <div
                      className={`flex w-full ${
                        styleConfig.align === 'left' ? 'justify-start' : 'justify-center'
                      }`}
                    >
                      <div
                        className={`whitespace-pre-line rounded-md px-2.5 py-1.5 leading-snug ${
                          styleConfig.hasBackdrop
                            ? 'bg-black/75 border border-white/10'
                            : 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]'
                        } ${styleConfig.align === 'left' ? 'text-left' : 'text-center'}`}
                        style={{
                          width: `${maxWidthPct}%`,
                          fontSize: `${Math.max(10, Math.min(18, Math.round(styleConfig.fontSizePx * 0.28)))}px`,
                          color: styleConfig.textColor || '#FFFFFF',
                        }}
                      >
                        {previewCue.text}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Cue Audit Table */}
            <div className="min-w-0 flex flex-col rounded-2xl border border-[#2D323E] bg-[#1A1D23] overflow-hidden">
              <div className="flex shrink-0 items-center justify-between border-b border-[#2D323E] bg-[#14161A] px-4 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {isTr ? 'Satır Bazlı Platform Denetimi' : 'Per-Cue Platform Audit'}
                </div>
                {isVideo && (
                  <span className="font-mono text-[10px] text-[#7DD3FC]">
                    {isTr ? 'Oynatma' : 'Playhead'}: {formatTimecodeShort(currentVideoTimeSec)}
                  </span>
                )}
              </div>

              {scanReport.cueAudits.length === 0 ? (
                <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2D323E] bg-[#14161A] text-[#9BA3B0]">
                    <Subtitles className="h-6 w-6" />
                  </div>
                  <div className="max-w-xs space-y-1">
                    <div className="text-[14px] font-semibold text-[#F4F6F9]">
                      {isTr ? 'Henüz altyazı yok' : 'No subtitles loaded yet'}
                    </div>
                    <p className="text-[12px] text-[#9BA3B0]">
                      {isTr
                        ? 'Bir .srt/.vtt dosyası yükleyin, metin yapıştırın veya hızlı test için örnek altyazıları açın.'
                        : 'Upload an .srt/.vtt file, paste cues, or load sample subtitles to audit collisions across platforms.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5B0] px-3.5 py-2 text-[12px] font-bold text-[#052019] hover:opacity-95 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {isTr ? 'Örnek Altyazı Yükle' : 'Load Sample Subtitles'}
                  </button>
                </div>
              ) : (
                <div className="max-h-[460px] flex-1 overflow-auto">
                  <table className="w-full min-w-[460px] border-collapse text-left text-[12px]">
                    <thead className="sticky top-0 z-10 border-b border-[#2D323E] bg-[#14161A] font-mono text-[10px] uppercase tracking-wider text-[#9BA3B0]">
                      <tr>
                        <th className="px-3 py-2.5">{isTr ? 'Zaman' : 'Time'}</th>
                        <th className="px-3 py-2.5">{isTr ? 'Altyazı Metni' : 'Cue Text'}</th>
                        <th className="px-3 py-2.5">{isTr ? 'Platform Durumu' : 'Platforms'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2D323E]/70">
                      {scanReport.cueAudits.map((audit) => {
                        const isActiveCue =
                          isVideo &&
                          currentVideoTimeSec >= audit.cue.startSec &&
                          currentVideoTimeSec < audit.cue.endSec;

                        return (
                          <tr
                            key={audit.cue.id}
                            className={`transition-colors ${
                              isActiveCue
                                ? 'bg-[#00E5B0]/8'
                                : !audit.isSafeEverywhere
                                  ? 'bg-[#FF4D6D]/5 hover:bg-[#FF4D6D]/10'
                                  : 'hover:bg-[#22262F]/55'
                            }`}
                          >
                            <td className="whitespace-nowrap px-3 py-2.5 align-top">
                              <button
                                type="button"
                                onClick={() => onJumpToTimestamp(audit.cue.startSec)}
                                title={isTr ? 'Bu zamana atla' : 'Jump to timestamp'}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                                  isActiveCue
                                    ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0]'
                                    : 'border-[#2D323E] bg-[#0B0C0E] text-[#7DD3FC] hover:border-[#7DD3FC]/60'
                                }`}
                              >
                                <Play className="h-2.5 w-2.5 fill-current" />
                                {formatTimecodeShort(audit.cue.startSec)}
                              </button>
                              <div className="mt-1 font-mono text-[9px] text-[#9BA3B0]">
                                → {formatTimecodeShort(audit.cue.endSec)}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <div className="whitespace-pre-line text-[12px] leading-snug text-[#F4F6F9]">
                                {audit.cue.text}
                              </div>
                              <div className="mt-1 font-mono text-[9px] text-[#9BA3B0]">
                                Y: {Math.round(audit.rect.top * 100)}%–
                                {Math.round(audit.rect.bottom * 100)}%
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <div className="flex flex-wrap gap-1">
                                {targetProfiles.length === 0 ? (
                                  <span className="font-mono text-[10px] text-[#9BA3B0]">—</span>
                                ) : (
                                  targetProfiles.map((profile) => {
                                    const res = audit.perPlatform[profile.mode];
                                    const safe = res ? res.isSafe : true;
                                    const hits =
                                      res && res.collisions.length > 0
                                        ? res.collisions.join(', ')
                                        : '';
                                    const pLabel = resolveShortPlatform(profile, strings);
                                    return (
                                      <span
                                        key={profile.mode}
                                        title={hits ? `${pLabel}: ${hits}` : `${pLabel}: SAFE`}
                                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold whitespace-nowrap ${
                                          safe
                                            ? 'border-[#00E5B0]/40 bg-[#00E5B0]/12 text-[#00E5B0]'
                                            : 'border-[#FF4D6D]/50 bg-[#FF4D6D]/14 text-[#FF4D6D]'
                                        }`}
                                      >
                                        <span>{pLabel}</span>
                                        <span className="opacity-80">
                                          {safe
                                            ? isTr
                                              ? 'GÜVENLİ'
                                              : 'SAFE'
                                            : isTr
                                              ? 'ÇAKIŞIR'
                                              : 'COLLIDES'}
                                        </span>
                                      </span>
                                    );
                                  })
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Export Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#2D323E] bg-[#0B0C0E] px-5 py-3">
          <div className="font-mono text-[10px] text-[#9BA3B0]">
            {isTr
              ? `VTT line:${yBottomPct}% align:${styleConfig.align} ayarıyla dışa aktarılır`
              : `Exports VTT with line:${yBottomPct}% align:${styleConfig.align}`}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={cues.length === 0}
              onClick={handleExportSrt}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3.5 py-2 text-[12px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#3E4556] hover:bg-[#22262F] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              {isTr ? '.srt Dışa Aktar' : 'Export .srt'}
            </button>
            <button
              type="button"
              disabled={cues.length === 0}
              onClick={handleExportVtt}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5B0] px-3.5 py-2 text-[12px] font-bold text-[#052019] transition-opacity hover:opacity-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" />
              {isTr ? 'Güvenli .vtt Dışa Aktar' : 'Export Safe .vtt'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
