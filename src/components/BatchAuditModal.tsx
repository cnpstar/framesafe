import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowUpDown,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Film,
  FolderCheck,
  Image as ImageIcon,
  Loader2,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../export/pngExport';
import type { AppStrings } from '../i18n/strings';
import {
  exportBatchReportCsv,
  exportBatchReportHtml,
  type BatchAuditItem,
} from '../model/batchAuditor';
import { rectPixelHeight, rectPixelWidth, type SafeZoneProfile } from '../model/safeZoneProfiles';

export interface BatchAuditModalProps {
  items: BatchAuditItem[];
  activeProfile: SafeZoneProfile;
  activePlatformLabel: string;
  brandName: string;
  isAuditing: boolean;
  progress: { completed: number; total: number } | null;
  onRunBatchAudit: (files: File[]) => void;
  onClearItems: () => void;
  onLoadFileOnStage: (file: File) => void;
  onDismiss: () => void;
  strings: AppStrings;
}

type SortKey = 'score' | 'name' | 'spill';
type SortDir = 'asc' | 'desc';

function readString(strings: AppStrings, key: string, fallback: string): string {
  const s = strings as unknown as Record<string, string | undefined>;
  const val = s[key];
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

function isSupportedMediaFile(file: File): boolean {
  if (file.type.startsWith('image/') || file.type.startsWith('video/')) return true;
  return /\.(mp4|mov|webm|m4v|mkv|ogv|png|jpe?g|webp|gif|avif)$/i.test(file.name);
}

function statusPillClass(status: BatchAuditItem['status']): string {
  if (status === 'pass') return 'border-[#00E5B0]/50 bg-[#00E5B0]/14 text-[#00E5B0]';
  if (status === 'warn') return 'border-[#FFB703]/50 bg-[#FFB703]/14 text-[#FFB703]';
  return 'border-[#FF4D6D]/50 bg-[#FF4D6D]/14 text-[#FF4D6D]';
}

function contrastPillClass(rating: BatchAuditItem['contrastRating']): string {
  if (rating === 'EXCELLENT') return 'border-[#00E5B0]/40 bg-[#00E5B0]/12 text-[#00E5B0]';
  if (rating === 'GOOD_WITH_SHADOW') return 'border-[#FFB703]/45 bg-[#FFB703]/12 text-[#FFB703]';
  return 'border-[#FF4D6D]/45 bg-[#FF4D6D]/12 text-[#FF4D6D]';
}

function spillBarColor(score: number): string {
  if (score < 20) return '#00E5B0';
  if (score < 45) return '#FFB703';
  return '#FF4D6D';
}

function buildReportBaseName(platformLabel: string): string {
  const slug =
    platformLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'batch';
  return `framesafe_batch_audit_${slug}`;
}

export function BatchAuditModal({
  items,
  activeProfile,
  activePlatformLabel,
  brandName,
  isAuditing,
  progress,
  onRunBatchAudit,
  onClearItems,
  onLoadFileOnStage,
  onDismiss,
  strings,
}: BatchAuditModalProps) {
  const isTr = strings.actionClose === 'Kapat';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [dropNotice, setDropNotice] = useState<string | null>(null);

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
    'batchAuditTitle',
    isTr ? 'Toplu Medya Denetimi' : 'Batch QA Media Audit',
  );

  const summary = useMemo(() => {
    const total = items.length;
    const pass = items.filter((item) => item.status === 'pass').length;
    const warn = items.filter((item) => item.status === 'warn').length;
    const fail = items.filter((item) => item.status === 'fail').length;
    const avgScore =
      total > 0
        ? Math.round(items.reduce((acc, item) => acc + item.readinessScore, 0) / total)
        : 0;
    return { total, pass, warn, fail, avgScore };
  }, [items]);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'score') {
        cmp = a.readinessScore - b.readinessScore;
      } else if (sortKey === 'spill') {
        cmp = a.spillScore - b.spillScore;
      } else {
        cmp = a.fileName.localeCompare(b.fileName);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [items, sortKey, sortDir]);

  const handleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(nextKey);
    setSortDir(nextKey === 'spill' ? 'desc' : 'asc');
  };

  const ingestFiles = (rawList: FileList | File[]) => {
    const list = Array.from(rawList);
    if (list.length === 0) return;
    const valid = list.filter(isSupportedMediaFile);
    const skipped = list.length - valid.length;
    if (valid.length === 0) {
      setDropNotice(
        isTr
          ? 'Desteklenen görsel veya video dosyası bulunamadı.'
          : 'No supported image or video files found.',
      );
      return;
    }
    setDropNotice(
      skipped > 0
        ? isTr
          ? `${skipped} desteklenmeyen dosya atlandı.`
          : `Skipped ${skipped} unsupported file${skipped === 1 ? '' : 's'}.`
        : null,
    );
    onRunBatchAudit(valid);
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      ingestFiles(event.target.files);
    }
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isAuditing) return;
    ingestFiles(event.dataTransfer.files);
  };

  const handleExportCsv = () => {
    if (items.length === 0) return;
    const csv = exportBatchReportCsv(items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerFileDownload(blob, `${buildReportBaseName(activePlatformLabel)}.csv`);
  };

  const handleExportJson = () => {
    if (items.length === 0) return;
    const payload = {
      brandName: brandName || 'FrameSafe Studio',
      platform: activePlatformLabel,
      platformMode: activeProfile.mode,
      safeZonePx: {
        width: rectPixelWidth(activeProfile.safeRect),
        height: rectPixelHeight(activeProfile.safeRect),
      },
      generatedAt: new Date().toISOString(),
      summary,
      items: items.map(({ file: _file, thumbnailDataUrl: _thumb, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerFileDownload(blob, `${buildReportBaseName(activePlatformLabel)}.json`);
  };

  const handleExportHtml = () => {
    if (items.length === 0) return;
    const html = exportBatchReportHtml(items, brandName, activePlatformLabel);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerFileDownload(blob, `${buildReportBaseName(activePlatformLabel)}.html`);
  };

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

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
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#FFB703]/40 bg-[#FFB703]/12 text-[#FFB703]">
              <FolderCheck className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold tracking-tight text-[#F4F6F9]">
                {title}
              </h2>
              <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                {activePlatformLabel} · {rectPixelWidth(activeProfile.safeRect)}×
                {rectPixelHeight(activeProfile.safeRect)}px{' '}
                {isTr ? 'güvenli kutu • %100 tarayıcı içi' : 'safe box • 100% on-device'}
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Drag-and-Drop Uploader */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (!isAuditing) fileInputRef.current?.click();
            }}
            className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-5 py-5 text-center transition-colors ${
              isAuditing
                ? 'border-[#00E5B0]/50 bg-[#00E5B0]/6 cursor-default'
                : isDragging
                  ? 'border-[#00E5B0] bg-[#00E5B0]/12 cursor-copy'
                  : 'border-[#2D323E] bg-[#1A1D23] hover:border-[#00E5B0]/60 hover:bg-[#22262F]/70 cursor-pointer'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={handleFileInput}
              className="hidden"
            />
            {isAuditing ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-[#00E5B0]" />
                <div className="text-[13px] font-semibold text-[#F4F6F9]">
                  {progress
                    ? isTr
                      ? `Denetleniyor: ${progress.completed} / ${progress.total}`
                      : `Auditing ${progress.completed} / ${progress.total} assets…`
                    : isTr
                      ? 'Dosyalar denetleniyor…'
                      : 'Auditing media files…'}
                </div>
                <div className="mt-1 h-2 w-full max-w-sm overflow-hidden rounded-full bg-[#0B0C0E] border border-[#2D323E]">
                  <div
                    className="h-full rounded-full bg-[#00E5B0] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2D323E] bg-[#14161A] text-[#00E5B0]">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="text-[13px] font-semibold text-[#F4F6F9]">
                  {isTr
                    ? 'Görsel ve videoları sürükleyip bırakın veya dosya seçin'
                    : 'Drag & drop images or videos here, or click to select'}
                </div>
                <div className="font-mono text-[10px] text-[#9BA3B0]">
                  {isTr
                    ? 'Çoklu seçim: PNG, JPG, WebP, MP4, MOV, WebM • Sıfır sunucu yüklemesi'
                    : 'Multi-select: PNG, JPG, WebP, MP4, MOV, WebM • Zero uploads'}
                </div>
              </>
            )}
            {dropNotice && (
              <div className="font-mono text-[10px] text-[#FFB703]">{dropNotice}</div>
            )}
          </div>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <SummaryStat label={isTr ? 'Toplam' : 'Total'} value={String(summary.total)} />
            <SummaryStat
              label={isTr ? 'Geçti' : 'Pass'}
              value={String(summary.pass)}
              tone="text-[#00E5B0]"
            />
            <SummaryStat
              label={isTr ? 'Uyarı' : 'Warn'}
              value={String(summary.warn)}
              tone="text-[#FFB703]"
            />
            <SummaryStat
              label={isTr ? 'Hata' : 'Fail'}
              value={String(summary.fail)}
              tone="text-[#FF4D6D]"
            />
            <SummaryStat
              label={isTr ? 'Ort. Skor' : 'Avg Score'}
              value={summary.total > 0 ? String(summary.avgScore) : '—'}
              tone="text-[#7DD3FC]"
            />
          </div>

          {/* Sort & Actions Bar */}
          {items.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#9BA3B0]">
                  {isTr ? 'Sırala' : 'Sort'}:
                </span>
                {(
                  [
                    { key: 'score', label: isTr ? 'Skor' : 'Score' },
                    { key: 'name', label: isTr ? 'Ad' : 'Name' },
                    { key: 'spill', label: isTr ? 'Taşma' : 'Spill' },
                  ] as const
                ).map((opt) => {
                  const active = sortKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleSort(opt.key)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#00E5B0]/55 bg-[#00E5B0]/14 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      <ArrowUpDown className="h-3 w-3" />
                      {opt.label}
                      {active && <span>{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isAuditing}
                onClick={onClearItems}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D323E] px-2.5 py-1 text-[11px] font-semibold text-[#9BA3B0] transition-colors hover:border-[#FF4D6D]/50 hover:text-[#FF4D6D] cursor-pointer disabled:opacity-45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isTr ? 'Listeyi Temizle' : 'Clear List'}
              </button>
            </div>
          )}

          {/* Results Table */}
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#2D323E] bg-[#1A1D23] px-6 py-10 text-center">
              <ImageIcon className="h-8 w-8 text-[#9BA3B0]/60" />
              <div className="mt-2.5 text-[13px] font-semibold text-[#F4F6F9]">
                {isTr ? 'Denetim sonucu henüz yok' : 'No audited assets yet'}
              </div>
              <p className="mt-1 max-w-sm text-[12px] text-[#9BA3B0]">
                {isTr
                  ? '9:16 oranı, çözünürlük, WCAG kontrast, tehlike alanı taşması ve hazırlık skorunu toplu olarak ölçmek için birden fazla dosya bırakın.'
                  : 'Drop multiple creatives to score 9:16 framing, resolution, WCAG contrast, danger-zone spill, and publish readiness.'}
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#2D323E] bg-[#1A1D23]">
              <div className="max-h-[380px] overflow-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-[12px]">
                  <thead className="sticky top-0 z-10 border-b border-[#2D323E] bg-[#14161A] font-mono text-[10px] uppercase tracking-wider text-[#9BA3B0]">
                    <tr>
                      <th className="px-3 py-2.5">{isTr ? 'Medya' : 'Asset'}</th>
                      <th className="px-3 py-2.5">{isTr ? 'Boyut / Oran' : 'Spec / Aspect'}</th>
                      <th className="px-3 py-2.5">{isTr ? 'Kontrast' : 'WCAG Contrast'}</th>
                      <th className="px-3 py-2.5">{isTr ? 'Taşma' : 'Spill'}</th>
                      <th className="px-3 py-2.5">{isTr ? 'Hazırlık' : 'Readiness'}</th>
                      <th className="px-3 py-2.5 text-right">{isTr ? 'İşlem' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2D323E]/70">
                    {sortedItems.map((item) => (
                      <tr key={item.id} className="transition-colors hover:bg-[#22262F]/55">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            {item.thumbnailDataUrl ? (
                              <img
                                src={item.thumbnailDataUrl}
                                alt={item.fileName}
                                className="h-14 w-8 shrink-0 rounded-md border border-[#2D323E] bg-[#0B0C0E] object-cover"
                              />
                            ) : (
                              <div className="flex h-14 w-8 shrink-0 items-center justify-center rounded-md border border-[#2D323E] bg-[#0B0C0E] text-[#9BA3B0]">
                                {item.kind === 'video' ? (
                                  <Film className="h-3.5 w-3.5" />
                                ) : (
                                  <ImageIcon className="h-3.5 w-3.5" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="max-w-[180px] truncate font-semibold text-[#F4F6F9]" title={item.fileName}>
                                {item.fileName}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-[#9BA3B0]">
                                <span className="uppercase">{item.kind}</span>
                                {item.durationSec !== undefined && (
                                  <span>· {item.durationSec.toFixed(1)}s</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <div className="text-[#F4F6F9]">
                            {item.width > 0 && item.height > 0
                              ? `${item.width}×${item.height}`
                              : '—'}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${
                                item.isVertical916
                                  ? 'border-[#00E5B0]/40 bg-[#00E5B0]/12 text-[#00E5B0]'
                                  : 'border-[#FFB703]/45 bg-[#FFB703]/12 text-[#FFB703]'
                              }`}
                            >
                              {item.aspectText}
                            </span>
                            {item.isLowRes && (
                              <span className="rounded-md border border-[#FF4D6D]/50 bg-[#FF4D6D]/14 px-1.5 py-0.5 text-[9px] font-bold text-[#FF4D6D]">
                                {isTr ? 'DÜŞÜK ÇÖZ.' : 'LOW RES'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold whitespace-nowrap ${contrastPillClass(
                              item.contrastRating,
                            )}`}
                          >
                            {item.contrastRating.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span className="w-8 font-semibold text-[#F4F6F9]">
                              {item.spillScore}
                            </span>
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#0B0C0E]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.min(100, Math.max(0, item.spillScore))}%`,
                                  backgroundColor: spillBarColor(item.spillScore),
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="text-[13px] font-bold text-[#F4F6F9]">
                              {item.readinessScore}
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${statusPillClass(
                                item.status,
                              )}`}
                            >
                              {item.grade}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onLoadFileOnStage(item.file)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#00E5B0] hover:text-[#00E5B0] cursor-pointer whitespace-nowrap"
                          >
                            <Play className="h-3 w-3" />
                            {isTr ? 'Sahnede Aç' : 'Load on Stage'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer Export Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#2D323E] bg-[#0B0C0E] px-5 py-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#9BA3B0]">
            <Download className="h-3.5 w-3.5" />
            <span>{isTr ? 'Rapor Dışa Aktar' : 'Export Audit Report'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3 py-2 text-[12px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#7DD3FC]/60 hover:text-[#7DD3FC] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {isTr ? 'CSV İndir' : 'Export CSV'}
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3 py-2 text-[12px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#FFB703]/60 hover:text-[#FFB703] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileJson className="h-3.5 w-3.5" />
              {isTr ? 'JSON İndir' : 'Export JSON'}
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={handleExportHtml}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5B0] px-3.5 py-2 text-[12px] font-bold text-[#052019] transition-opacity hover:opacity-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FileText className="h-3.5 w-3.5" />
              {isTr ? 'HTML Raporu İndir' : 'Export HTML Report'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryStat({
  label,
  value,
  tone = 'text-[#F4F6F9]',
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3.5 py-2.5">
      <div className="font-mono text-[10px] uppercase tracking-wider text-[#9BA3B0]">{label}</div>
      <div className={`mt-0.5 font-mono text-[20px] font-bold leading-tight ${tone}`}>{value}</div>
    </div>
  );
}
