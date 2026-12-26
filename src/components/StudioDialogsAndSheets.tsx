import {
  CheckCircle2,
  Download,
  FileArchive,
  FileCode,
  Globe,
  Share2,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExportResult } from '../export/pngExport';
import type { AppLocale, AppStrings } from '../i18n/strings';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export interface ExportSuccessDialogProps {
  result: ExportResult;
  strings: AppStrings;
  onDownloadAgain: () => void;
  onShare: () => void;
  onDismiss: () => void;
}

export function ExportSuccessDialog({
  result,
  strings,
  onDownloadAgain,
  onShare,
  onDismiss,
}: ExportSuccessDialogProps) {
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const isZip = result.format === 'zip';
  const isSvg = result.format === 'svg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.exportSuccessTitle}
        className="w-full max-w-sm rounded-2xl border border-[#2D323E] bg-[#22262F] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          <CheckCircle2 className="h-8 w-8 text-[#00E5B0]" />
          <h2 className="mt-2.5 text-[16px] font-semibold text-[#F4F6F9]">
            {strings.exportSuccessTitle}
          </h2>
          <div className="mt-2 flex items-center gap-2 font-mono text-[10px]">
            <span className="rounded-md border border-[#00E5B0]/50 bg-[#00E5B0]/14 px-2 py-0.5 font-bold text-[#00E5B0]">
              {result.format.toUpperCase()}
            </span>
            <span className="rounded-md border border-[#2D323E] bg-[#14161A] px-2 py-0.5 font-semibold text-[#9BA3B0]">
              {formatBytes(result.sizeBytes)}
            </span>
          </div>
        </div>

        {/* Preview thumbnail */}
        <div className="mt-3 flex justify-center">
          {isZip ? (
            <div className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-[#2D323E] bg-[#14161A] px-4 text-center">
              <FileArchive className="h-10 w-10 text-[#FFB703]" />
              <div className="font-mono text-[11px] font-semibold text-[#F4F6F9]">
                ZIP ARCHIVE READY
              </div>
              <div className="font-mono text-[10px] text-[#9BA3B0]">
                {formatBytes(result.sizeBytes)}
              </div>
            </div>
          ) : (
            <div
              className="relative h-48 aspect-[9/16] overflow-hidden rounded-xl border border-[#2D323E]"
              style={
                result.isTransparentTemplate
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, #1A1D23 25%, transparent 25%), linear-gradient(-45deg, #1A1D23 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1A1D23 75%), linear-gradient(-45deg, transparent 75%, #1A1D23 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      backgroundColor: '#111318',
                    }
                  : { backgroundColor: '#0B0C0E' }
              }
            >
              <img
                src={result.objectUrl}
                alt={result.fileName}
                className="h-full w-full object-contain"
              />
              {isSvg && (
                <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded bg-[#0B0C0E]/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#7DD3FC]">
                  <FileCode className="h-2.5 w-2.5" />
                  SVG
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 rounded-[10px] border border-[#2D323E] bg-[#1A1D23] p-3">
          <p className="break-all font-mono text-[11px] font-medium text-[#00E5B0]">
            {result.fileName}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl border border-[#2D323E] px-3.5 py-2 text-[13px] font-semibold text-[#F4F6F9] hover:bg-[#1A1D23] transition-colors cursor-pointer"
          >
            {strings.actionDismiss}
          </button>

          {canWebShare && (
            <button
              type="button"
              onClick={onShare}
              className="flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3.5 py-2 text-[13px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>{strings.actionShare}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadAgain}
            className="flex items-center gap-1.5 rounded-xl bg-[#00E5B0] px-3.5 py-2 text-[13px] font-semibold text-[#052019] hover:opacity-95 transition-opacity cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{strings.actionDownload}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PrivacySettingsSheetProps {
  locale: AppLocale;
  strings: AppStrings;
  onChangeLocale: (locale: AppLocale) => void;
  onDismiss: () => void;
}

export function PrivacySettingsSheet({
  locale,
  strings,
  onChangeLocale,
  onDismiss,
}: PrivacySettingsSheetProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#2D323E] bg-[#14161A] p-5 sm:rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-bold tracking-tight text-[#F4F6F9]">
            {strings.settingsSheetTitle}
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

        <div className="mt-4 flex items-center justify-between gap-3 rounded-[14px] border border-[#2D323E] bg-[#22262F] px-3.5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <Globe className="h-5 w-5 shrink-0 text-[#00E5B0]" />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[#F4F6F9]">
                {strings.settingsLanguageTitle}
              </div>
              <div className="text-[12px] text-[#9BA3B0]">{strings.settingsLanguageSubtitle}</div>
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

        <div className="my-4 h-px w-full bg-[#2D323E]" />

        <div className="space-y-3.5">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#9BA3B0]" />
            <div>
              <div className="text-[14px] font-semibold text-[#F4F6F9]">
                {strings.settingsOfflineTitle}
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#9BA3B0]">
                {strings.settingsOfflineSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#9BA3B0]" />
            <div>
              <div className="text-[14px] font-semibold text-[#F4F6F9]">
                {strings.settingsExportSpecTitle}
              </div>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#9BA3B0]">
                {strings.settingsExportSpecSubtitle}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
