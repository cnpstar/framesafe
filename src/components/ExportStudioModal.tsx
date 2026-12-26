import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clapperboard,
  ClipboardCheck,
  Code2,
  Copy,
  Download,
  FileArchive,
  FileCode,
  FileJson,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Share2,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import type { ExportImageFormat } from '../export/pngExport';
import type { AppStrings } from '../i18n/strings';
import type { EditorCoordFormat } from '../model/collisionEngine';
import type { PrePublishAuditReport } from '../model/prePublishAudit';
import {
  PlatformMode,
  resolutionDimensions,
  type ExportResolution,
  type SafeZoneProfile,
} from '../model/safeZoneProfiles';
import type { ExportStudioSection } from './StudioControlPanel';

export interface ExportStudioMedia {
  kind: 'sample' | 'image' | 'video';
  duration?: number;
  url?: string;
  name?: string;
}

export interface ExportStudioModalProps {
  initialSection: ExportStudioSection;
  activePlatform: PlatformMode;
  activeProfile: SafeZoneProfile;
  allTargetProfiles: SafeZoneProfile[];
  selectedMedia: ExportStudioMedia;
  auditTimestampsSec: number[];
  currentVideoTimeSec: number;
  auditReport: PrePublishAuditReport;
  isExporting: boolean;
  exportResolution?: ExportResolution;
  onChangeExportResolution?: (res: ExportResolution) => void;
  onSetAuditTimestampToCurrent: (idx: number) => void;
  onChangeAuditTimestamp: (idx: number, sec: number) => void;
  onExportRasterTemplate: (format: ExportImageFormat) => void;
  onExportSvgTemplate: () => void;
  onExportMarkedFrame: (
    format: 'png' | 'jpeg',
    opts: { beforeAfterSplit: boolean; includeBoxes: boolean },
  ) => void;
  onExportAuditSheet: () => void;
  onExportZipBundle: (includeSvg: boolean, includeNleScripts?: boolean) => void;
  onExportNleAfterEffects?: () => void;
  onExportNleDaVinci?: () => void;
  onExportNlePremiereXml?: () => void;
  onExportNleFigmaJson?: () => void;
  onExportBurnedInVideo?: () => void;
  onCancelVideoExport?: () => void;
  videoExportProgress?: number | null;
  isExportingVideo?: boolean;
  hasRiskMarkers?: boolean;
  onCopyCoordinates: (format: EditorCoordFormat) => void;
  onShareFrameUrl: () => void;
  onExportFramesJson: () => void;
  onDismiss: () => void;
  strings: AppStrings;
}

function scoreToneClass(score: number): string {
  if (score >= 85) return 'border-[#00E5B0]/55 bg-[#00E5B0]/14 text-[#00E5B0]';
  if (score >= 70) return 'border-[#FFB703]/55 bg-[#FFB703]/14 text-[#FFB703]';
  return 'border-[#FF4D6D]/55 bg-[#FF4D6D]/14 text-[#FF4D6D]';
}

export function ExportStudioModal({
  initialSection,
  activePlatform,
  activeProfile,
  allTargetProfiles,
  selectedMedia,
  auditTimestampsSec,
  currentVideoTimeSec,
  auditReport,
  isExporting,
  exportResolution,
  onChangeExportResolution,
  onSetAuditTimestampToCurrent,
  onChangeAuditTimestamp,
  onExportRasterTemplate,
  onExportSvgTemplate,
  onExportMarkedFrame,
  onExportAuditSheet,
  onExportZipBundle,
  onExportNleAfterEffects,
  onExportNleDaVinci,
  onExportNlePremiereXml,
  onExportNleFigmaJson,
  onExportBurnedInVideo,
  onCancelVideoExport,
  videoExportProgress = null,
  isExportingVideo = false,
  hasRiskMarkers = false,
  onCopyCoordinates,
  onShareFrameUrl,
  onExportFramesJson,
  onDismiss,
  strings,
}: ExportStudioModalProps) {
  const [section, setSection] = useState<ExportStudioSection>(initialSection);
  const [frameFormat, setFrameFormat] = useState<'png' | 'jpeg'>('png');
  const [beforeAfterSplit, setBeforeAfterSplit] = useState(false);
  const [includeBoxes, setIncludeBoxes] = useState(true);
  const [includeSvgInZip, setIncludeSvgInZip] = useState(true);
  const [includeNleInZip, setIncludeNleInZip] = useState(true);
  const [localResolution, setLocalResolution] = useState<ExportResolution>('hd_1080');

  const currentResolution: ExportResolution = exportResolution ?? localResolution;
  const dims = resolutionDimensions(currentResolution);
  const handleSelectResolution = (res: ExportResolution) => {
    setLocalResolution(res);
    onChangeExportResolution?.(res);
  };

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const sections: Array<{ id: ExportStudioSection; label: string; icon: React.ReactNode }> = [
    { id: 'template', label: strings.exportSecTemplate, icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'frame', label: strings.exportSecFrame, icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'audit', label: strings.exportSecAudit, icon: <ClipboardCheck className="h-3.5 w-3.5" /> },
    { id: 'zip', label: strings.exportSecZip, icon: <FileArchive className="h-3.5 w-3.5" /> },
    { id: 'nle', label: strings.exportSecNle, icon: <Clapperboard className="h-3.5 w-3.5" /> },
    { id: 'video', label: strings.exportSecVideo, icon: <Video className="h-3.5 w-3.5" /> },
    { id: 'coords', label: strings.exportSecCoords, icon: <Code2 className="h-3.5 w-3.5" /> },
  ];

  const coordOptions: Array<{ id: EditorCoordFormat; label: string }> = [
    { id: 'capcut', label: strings.layoutCoordCapcut },
    { id: 'premiere', label: strings.layoutCoordPremiere },
    { id: 'after_effects', label: strings.layoutCoordAfterEffects },
    { id: 'css', label: strings.layoutCoordCss },
  ];

  const activeTitle =
    activePlatform === PlatformMode.CUSTOM_PRESET && activeProfile.name
      ? activeProfile.name
      : strings.platformFull[activePlatform];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={strings.exportStudioTitle}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-3xl border border-[#2D323E] bg-[#14161A] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#2D323E] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-[18px] font-bold tracking-tight text-[#F4F6F9]">
              {strings.exportStudioTitle}
            </h2>
            <div className="truncate font-mono text-[10px] text-[#00E5B0]">{activeTitle}</div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={strings.actionClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9BA3B0] hover:bg-[#22262F] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 7-Section Nav */}
        <div className="flex shrink-0 flex-wrap gap-1 border-b border-[#2D323E] bg-[#0F1115] px-4 py-2">
          {sections.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00E5B0] text-[#052019]'
                    : 'text-[#9BA3B0] hover:bg-[#1A1D23] hover:text-[#F4F6F9]'
                }`}
              >
                {item.icon}
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {section === 'template' && (
            <div className="space-y-2.5">
              <ResolutionToggle
                value={currentResolution}
                onChange={handleSelectResolution}
                strings={strings}
              />
              <ExportFormatRow
                title={`PNG (${dims.width}×${dims.height} RGBA)`}
                description={strings.exportTemplatePngDesc.replace('1080×1920', `${dims.width}×${dims.height}`)}
                badge={currentResolution === 'uhd_4k' ? '4K UHD' : 'LOSSLESS'}
                primary
                disabled={isExporting}
                icon={<Layers className="h-5 w-5" />}
                onClick={() => onExportRasterTemplate('png')}
              />
              <ExportFormatRow
                title={`WebP (${dims.width}×${dims.height} Alpha)`}
                description={strings.exportTemplateWebpDesc.replace('1080×1920', `${dims.width}×${dims.height}`)}
                badge={currentResolution === 'uhd_4k' ? '4K UHD' : 'LIGHTWEIGHT'}
                disabled={isExporting}
                icon={<Layers className="h-5 w-5 text-[#7DD3FC]" />}
                onClick={() => onExportRasterTemplate('webp')}
              />
              <ExportFormatRow
                title={`SVG (${dims.width}×${dims.height} Vector)`}
                description={strings.exportTemplateSvgDesc}
                badge="EDITABLE"
                disabled={isExporting}
                icon={<FileCode className="h-5 w-5 text-[#FFB703]" />}
                onClick={onExportSvgTemplate}
              />
            </div>
          )}

          {section === 'frame' && (
            <div className="space-y-3">
              <div className="space-y-2 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5">
                <ToggleRow
                  label={strings.exportFrameBeforeAfter}
                  checked={beforeAfterSplit}
                  onToggle={() => setBeforeAfterSplit((v) => !v)}
                />
                <div className="h-px w-full bg-[#2D323E]" />
                <ToggleRow
                  label={strings.exportFrameIncludeBoxes}
                  checked={includeBoxes}
                  onToggle={() => setIncludeBoxes((v) => !v)}
                />
              </div>

              <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                  {strings.exportFrameFormatLabel}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(['png', 'jpeg'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFrameFormat(fmt)}
                      className={`rounded-lg border px-3 py-2 font-mono text-[12px] font-bold uppercase transition-colors cursor-pointer ${
                        frameFormat === fmt
                          ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0]'
                          : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() =>
                  onExportMarkedFrame(frameFormat, { beforeAfterSplit, includeBoxes })
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-4 py-3 text-[13px] font-bold text-[#052019] hover:opacity-95 disabled:opacity-55 cursor-pointer"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>{strings.exportFrameDownloadCta(frameFormat)}</span>
              </button>
            </div>
          )}

          {section === 'audit' && (
            <div className="space-y-3">
              {/* Readiness Score & 6 Checks */}
              <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.auditChecklistTitle}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold ${scoreToneClass(
                      auditReport.score,
                    )}`}
                  >
                    {auditReport.score}/100 · {auditReport.grade}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {auditReport.items.map((item) => (
                    <div
                      key={item.id}
                      title={item.detail}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                        item.ok
                          ? 'border-[#00E5B0]/35 bg-[#00E5B0]/10 text-[#00E5B0]'
                          : 'border-[#FF4D6D]/35 bg-[#FF4D6D]/10 text-[#FF4D6D]'
                      }`}
                    >
                      {item.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">{strings.auditCheckLabels[item.id]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedMedia.kind === 'video' ? (
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.exportAuditVideoSlotsLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[0, 1, 2, 3].map((idx) => {
                      const val = auditTimestampsSec[idx] ?? 0;
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#14161A] px-2 py-1.5"
                        >
                          <span className="font-mono text-[10px] font-bold text-[#9BA3B0]">
                            #{idx + 1}
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={
                              selectedMedia.duration && selectedMedia.duration > 0
                                ? Math.floor(selectedMedia.duration * 10) / 10
                                : 600
                            }
                            step={0.1}
                            value={Number(val.toFixed(1))}
                            onChange={(e) =>
                              onChangeAuditTimestamp(idx, Math.max(0, Number(e.target.value) || 0))
                            }
                            className="min-w-0 flex-1 bg-transparent text-right font-mono text-[11px] text-[#00E5B0] focus:outline-none"
                          />
                          <span className="font-mono text-[9px] text-[#9BA3B0]">s</span>
                          <button
                            type="button"
                            title={`${strings.exportAuditUseCurrent} (${currentVideoTimeSec.toFixed(1)}s)`}
                            onClick={() => onSetAuditTimestampToCurrent(idx)}
                            className="shrink-0 rounded bg-[#22262F] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#7DD3FC] hover:bg-[#2D323E] cursor-pointer"
                          >
                            {strings.exportAuditUseCurrent}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                    {strings.exportAuditPlatformsLabel}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {allTargetProfiles.slice(0, 4).map((p) => (
                      <div
                        key={p.slug || p.mode}
                        className="rounded-lg border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F6F9]"
                      >
                        {strings.platformFull[p.mode] ?? p.name ?? p.slug}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isExporting}
                onClick={onExportAuditSheet}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-4 py-3 text-[13px] font-bold text-[#052019] hover:opacity-95 disabled:opacity-55 cursor-pointer"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ClipboardCheck className="h-4 w-4" />
                )}
                <span>{strings.exportAuditDownloadCta}</span>
              </button>
            </div>
          )}

          {section === 'zip' && (
            <div className="space-y-3">
              <ResolutionToggle
                value={currentResolution}
                onChange={handleSelectResolution}
                strings={strings}
              />
              <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2.5">
                <div className="text-[12px] font-semibold text-[#F4F6F9]">
                  {strings.exportZipProfilesLabel(allTargetProfiles.length)}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {allTargetProfiles.map((p) => (
                    <span
                      key={p.slug || p.mode}
                      className="rounded-md border border-[#2D323E] bg-[#14161A] px-2 py-0.5 font-mono text-[10px] text-[#9BA3B0]"
                    >
                      {p.slug || p.mode}
                    </span>
                  ))}
                </div>
                <div className="h-px w-full bg-[#2D323E]" />
                <ToggleRow
                  label={strings.exportZipIncludeSvg}
                  checked={includeSvgInZip}
                  onToggle={() => setIncludeSvgInZip((v) => !v)}
                />
                <div className="h-px w-full bg-[#2D323E]" />
                <ToggleRow
                  label={strings.exportZipIncludeNle}
                  checked={includeNleInZip}
                  onToggle={() => setIncludeNleInZip((v) => !v)}
                />
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => onExportZipBundle(includeSvgInZip, includeNleInZip)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-4 py-3 text-[13px] font-bold text-[#052019] hover:opacity-95 disabled:opacity-55 cursor-pointer"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileArchive className="h-4 w-4" />
                )}
                <span>{strings.exportZipDownloadCta}</span>
              </button>
            </div>
          )}

          {section === 'nle' && (
            <div className="space-y-2.5">
              <ResolutionToggle
                value={currentResolution}
                onChange={handleSelectResolution}
                strings={strings}
              />
              <ExportFormatRow
                title={strings.exportNleAeTitle}
                description={strings.exportNleAeDesc}
                badge={currentResolution === 'uhd_4k' ? '4K UHD' : '.JSX'}
                primary
                disabled={isExporting || !onExportNleAfterEffects}
                icon={<Clapperboard className="h-5 w-5" />}
                onClick={() => onExportNleAfterEffects?.()}
              />
              <ExportFormatRow
                title={strings.exportNleDaVinciTitle}
                description={strings.exportNleDaVinciDesc}
                badge="FUSION"
                disabled={isExporting || !onExportNleDaVinci}
                icon={<Film className="h-5 w-5 text-[#7DD3FC]" />}
                onClick={() => onExportNleDaVinci?.()}
              />
              <ExportFormatRow
                title={strings.exportNlePremiereTitle}
                description={strings.exportNlePremiereDesc}
                badge={hasRiskMarkers ? strings.exportNleMarkersReady : 'FCP7 XML'}
                disabled={isExporting || !onExportNlePremiereXml}
                icon={<FileCode className="h-5 w-5 text-[#FFB703]" />}
                onClick={() => onExportNlePremiereXml?.()}
              />
              <ExportFormatRow
                title={strings.exportNleFigmaTitle}
                description={strings.exportNleFigmaDesc}
                badge="TOKENS"
                disabled={isExporting || !onExportNleFigmaJson}
                icon={<Palette className="h-5 w-5 text-[#00E5B0]" />}
                onClick={() => onExportNleFigmaJson?.()}
              />
            </div>
          )}

          {section === 'video' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#F4F6F9]">
                  <Video className="h-4 w-4 text-[#00E5B0]" />
                  <span className="text-[13px] font-bold">
                    {strings.exportVideoCardTitle} ({strings.exportVideoCardSubtitle})
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#9BA3B0]">
                  {strings.exportVideoDesc}
                </p>
              </div>

              {selectedMedia.kind !== 'video' && (
                <div className="flex items-start gap-2 rounded-xl border border-[#FFB703]/45 bg-[#FFB703]/10 px-3.5 py-2.5 text-[11px] text-[#FFB703]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{strings.exportVideoRequiresVideo}</span>
                </div>
              )}

              {isExportingVideo ? (
                <div className="space-y-3 rounded-xl border border-[#00E5B0]/45 bg-[#1A1D23] p-4">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-2 font-semibold text-[#F4F6F9]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#00E5B0]" />
                      {strings.exportVideoRendering(Math.round(videoExportProgress ?? 0))}
                    </span>
                    <span className="font-mono font-bold text-[#00E5B0]">
                      {Math.round(videoExportProgress ?? 0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0F1115]">
                    <div
                      className="h-full rounded-full bg-[#00E5B0] transition-all duration-150"
                      style={{
                        width: `${Math.max(2, Math.min(100, Math.round(videoExportProgress ?? 0)))}%`,
                      }}
                    />
                  </div>
                  {onCancelVideoExport && (
                    <button
                      type="button"
                      onClick={onCancelVideoExport}
                      className="w-full rounded-lg border border-[#FF4D6D]/50 bg-[#FF4D6D]/12 px-3 py-2 text-[12px] font-semibold text-[#FF4D6D] hover:bg-[#FF4D6D]/20 transition-colors cursor-pointer"
                    >
                      {strings.exportVideoCancel}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={
                    isExporting || selectedMedia.kind !== 'video' || !onExportBurnedInVideo
                  }
                  onClick={() => onExportBurnedInVideo?.()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00E5B0] px-4 py-3 text-[13px] font-bold text-[#052019] hover:opacity-95 disabled:opacity-45 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>{strings.exportVideoDownloadCta}</span>
                </button>
              )}
            </div>
          )}

          {section === 'coords' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3.5 space-y-2.5">
                <div className="text-[12px] text-[#9BA3B0]">{strings.exportCoordsDescription}</div>
                <div className="grid grid-cols-2 gap-2">
                  {coordOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onCopyCoordinates(opt.id)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#14161A] px-3 py-2.5 text-[12px] font-semibold text-[#F4F6F9] hover:border-[#00E5B0] hover:text-[#00E5B0] transition-colors cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onShareFrameUrl}
                  className="flex items-start gap-2.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 text-left hover:border-[#00E5B0]/60 transition-colors cursor-pointer"
                >
                  <Share2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5B0]" />
                  <div>
                    <div className="text-[12px] font-semibold text-[#F4F6F9]">
                      {strings.frameCopyShareLink}
                    </div>
                    <div className="mt-0.5 text-[10px] leading-relaxed text-[#9BA3B0]">
                      {strings.exportShareFrameDesc}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={onExportFramesJson}
                  className="flex items-start gap-2.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 text-left hover:border-[#7DD3FC]/60 transition-colors cursor-pointer"
                >
                  <FileJson className="mt-0.5 h-4 w-4 shrink-0 text-[#7DD3FC]" />
                  <div>
                    <div className="text-[12px] font-semibold text-[#F4F6F9]">
                      {strings.frameExportJson}
                    </div>
                    <div className="mt-0.5 text-[10px] leading-relaxed text-[#9BA3B0]">
                      {strings.exportJsonDesc}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ExportFormatRow({
  title,
  description,
  badge,
  primary = false,
  disabled,
  icon,
  onClick,
}: {
  title: string;
  description: string;
  badge: string;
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
      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all disabled:opacity-55 cursor-pointer ${
        primary
          ? 'border-[#00E5B0] bg-[#00E5B0] text-[#052019] hover:opacity-95'
          : 'border-[#2D323E] bg-[#1A1D23] text-[#F4F6F9] hover:border-[#3E4556]'
      }`}
    >
      <div className="shrink-0">{disabled ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13px] font-bold">{title}</span>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
              primary ? 'bg-[#052019]/20 text-[#052019]' : 'bg-[#22262F] text-[#9BA3B0]'
            }`}
          >
            {badge}
          </span>
        </div>
        <div
          className={`mt-0.5 text-[11px] leading-snug ${
            primary ? 'text-[#052019]/80' : 'text-[#9BA3B0]'
          }`}
        >
          {description}
        </div>
      </div>
      <Download className="h-4 w-4 shrink-0" />
    </button>
  );
}

function ToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] font-semibold text-[#F4F6F9]">{label}</span>
      <button
        type="button"
        onClick={onToggle}
        className={`relative h-6 w-11 rounded-full border transition-colors cursor-pointer ${
          checked ? 'border-[#00E5B0] bg-[#00E5B0]/30' : 'border-[#2D323E] bg-[#14161A]'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full transition-transform ${
            checked ? 'translate-x-5 bg-[#00E5B0]' : 'translate-x-0.5 bg-[#9BA3B0]'
          }`}
        />
      </button>
    </div>
  );
}

function ResolutionToggle({
  value,
  onChange,
  strings,
}: {
  value: ExportResolution;
  onChange: (res: ExportResolution) => void;
  strings: AppStrings;
}) {
  return (
    <div className="rounded-xl border border-[#2D323E] bg-[#1A1D23] p-3 space-y-2">
      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
        {strings.exportResolutionTitle}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {(['hd_1080', 'uhd_4k'] as const).map((res) => {
          const active = value === res;
          return (
            <button
              key={res}
              type="button"
              onClick={() => onChange(res)}
              className={`rounded-lg border px-2.5 py-2 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'border-[#00E5B0] bg-[#00E5B0]/18 text-[#00E5B0]'
                  : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:text-[#F4F6F9]'
              }`}
            >
              {res === 'uhd_4k' ? strings.exportResUhd : strings.exportResHd}
            </button>
          );
        })}
      </div>
    </div>
  );
}
