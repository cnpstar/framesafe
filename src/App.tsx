import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ImagePlus, Settings, Sparkles } from 'lucide-react';
import { ExportSuccessDialog, PrivacySettingsSheet } from './components/StudioDialogsAndSheets';
import { StudioControlPanel } from './components/StudioControlPanel';
import { VideoPreviewStage, type SelectedMedia } from './components/VideoPreviewStage';
import { loadStudioPreferences, saveStudioPreferences, type StudioPreferences } from './data/studioPreferences';
import {
  exportPngTemplate,
  FrameCaptureError,
  triggerPngDownload,
  type ExportResult,
  type ExportSource,
} from './export/pngExport';
import { STRINGS, type AppLocale } from './i18n/strings';
import { getProfileForMode, nextVisualMode, type PlatformMode } from './model/safeZoneProfiles';

export function App() {
  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadStudioPreferences());
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia>({ kind: 'sample' });
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaObjectUrlRef = useRef<string | null>(null);
  const snackbarTimerRef = useRef<number | null>(null);

  const strings = STRINGS[prefs.locale];
  const activeProfile = getProfileForMode(prefs.activePlatform);

  useEffect(() => {
    saveStudioPreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    return () => {
      if (mediaObjectUrlRef.current) {
        URL.revokeObjectURL(mediaObjectUrlRef.current);
      }
      if (snackbarTimerRef.current) {
        window.clearTimeout(snackbarTimerRef.current);
      }
    };
  }, []);

  const showSnackbar = useCallback((message: string) => {
    setSnackbarMessage(message);
    if (snackbarTimerRef.current) {
      window.clearTimeout(snackbarTimerRef.current);
    }
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbarMessage(null);
    }, 3600);
  }, []);

  const revokeCurrentMediaUrl = useCallback(() => {
    if (mediaObjectUrlRef.current) {
      URL.revokeObjectURL(mediaObjectUrlRef.current);
      mediaObjectUrlRef.current = null;
    }
  }, []);

  const handleFileSelected = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (file.type.startsWith('video/')) {
        revokeCurrentMediaUrl();
        const url = URL.createObjectURL(file);
        mediaObjectUrlRef.current = url;
        setSelectedMedia({ kind: 'video', url, name: file.name });
      } else if (file.type.startsWith('image/')) {
        revokeCurrentMediaUrl();
        const url = URL.createObjectURL(file);
        mediaObjectUrlRef.current = url;
        setSelectedMedia({ kind: 'image', url, name: file.name });
      } else {
        showSnackbar(strings.errorMediaLoad);
      }
    },
    [revokeCurrentMediaUrl, showSnackbar, strings.errorMediaLoad],
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    handleFileSelected(file);
    e.target.value = '';
  };

  const handleMediaLoadError = useCallback(
    (message: string) => {
      revokeCurrentMediaUrl();
      setSelectedMedia({ kind: 'sample' });
      showSnackbar(message);
    },
    [revokeCurrentMediaUrl, showSnackbar],
  );

  const handleUseSample = () => {
    revokeCurrentMediaUrl();
    setSelectedMedia({ kind: 'sample' });
  };

  const handlePlatformSelected = (mode: PlatformMode) => {
    setPrefs((prev) => ({ ...prev, activePlatform: mode }));
  };

  const handleToggleUiSimulation = () => {
    setPrefs((prev) => ({ ...prev, showUiSimulation: !prev.showUiSimulation }));
  };

  const handleCycleVisualMode = () => {
    setPrefs((prev) => ({ ...prev, visualMode: nextVisualMode(prev.visualMode) }));
  };

  const handleToggleFeed45 = () => {
    setPrefs((prev) => ({ ...prev, showFeed45Guide: !prev.showFeed45Guide }));
  };

  const handleToggleGrid34 = () => {
    setPrefs((prev) => ({ ...prev, showGrid34Guide: !prev.showGrid34Guide }));
  };

  const handleToggleCenterAxis = () => {
    setPrefs((prev) => ({ ...prev, showCenterAxis: !prev.showCenterAxis }));
  };

  const handleToggleFillViewport = () => {
    setPrefs((prev) => ({ ...prev, fillViewport: !prev.fillViewport }));
  };

  const handleChangeLocale = (locale: AppLocale) => {
    setPrefs((prev) => ({ ...prev, locale }));
  };

  const runExport = async (isTransparentTemplate: boolean) => {
    if (isExporting) return;

    const source: ExportSource = isTransparentTemplate
      ? { kind: 'transparent' }
      : selectedMedia.kind === 'sample'
        ? { kind: 'sample' }
        : selectedMedia.kind === 'image'
          ? { kind: 'image', url: selectedMedia.url, fillViewport: prefs.fillViewport }
          : { kind: 'video', videoElement: videoRef.current, fillViewport: prefs.fillViewport };

    setIsExporting(true);
    try {
      const result = await exportPngTemplate(
        source,
        {
          profile: activeProfile,
          showUiSimulation: prefs.showUiSimulation,
          visualMode: prefs.visualMode,
          showFeed45Guide: prefs.showFeed45Guide,
          showGrid34Guide: prefs.showGrid34Guide,
          showCenterAxis: prefs.showCenterAxis,
        },
        strings,
      );

      if (exportResult) {
        URL.revokeObjectURL(exportResult.objectUrl);
      }
      setExportResult(result);
      triggerPngDownload(result);
    } catch (err) {
      if (err instanceof FrameCaptureError) {
        showSnackbar(strings.errorFrameCapture);
      } else {
        showSnackbar(strings.errorExportFailed);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleDismissExportSuccess = () => {
    if (exportResult) {
      URL.revokeObjectURL(exportResult.objectUrl);
    }
    setExportResult(null);
  };

  const handleShareExport = async () => {
    if (!exportResult) return;
    try {
      const file = new File([exportResult.blob], exportResult.fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: strings.exportShareChooser,
          files: [file],
        });
      } else {
        triggerPngDownload(exportResult);
      }
    } catch (err) {
      // Ignore user cancelling the native share sheet
      if (err instanceof Error && err.name === 'AbortError') return;
      showSnackbar(strings.errorShareFailed);
    }
  };

  const sceneBadge =
    selectedMedia.kind === 'sample'
      ? strings.badgeSampleScene
      : selectedMedia.kind === 'image'
        ? strings.badgeImageScene
        : strings.badgeVideoScene;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0B0C0E] text-[#F4F6F9]">
      {/* Hidden local file picker (Image + Video) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Studio Bar */}
      <header className="flex shrink-0 items-center justify-between px-3.5 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="h-2.5 w-2.5 rounded-[3px] bg-[#00E5B0]" />
          <div>
            <div className="text-[16px] font-semibold leading-tight text-[#F4F6F9]">
              {strings.appName}
            </div>
            <div className="font-mono text-[10px] tracking-wider text-[#00E5B0]">
              {sceneBadge}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedMedia.kind !== 'sample' && (
            <button
              type="button"
              onClick={handleUseSample}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[13px] font-semibold text-[#00E5B0] hover:bg-[#1A1D23] transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>{strings.actionUseSample}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={strings.cdPickMedia}
            className="flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#22262F] px-3 py-2 text-[13px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer"
          >
            <ImagePlus className="h-4 w-4 text-[#00E5B0]" />
            <span>{strings.actionPickMedia}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSettingsSheet(true)}
            aria-label={strings.cdPrivacySettings}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#9BA3B0] hover:bg-[#1A1D23] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Adaptive Workspace: Compact Portrait (<768px) vs Two-Pane Studio (>=768px) */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 min-h-0 flex-col gap-2.5 px-3 pb-3 pt-1 md:flex-row md:items-center md:gap-5 md:px-5 md:pb-5">
        <section className="flex flex-1 min-h-0 w-full items-center justify-center md:h-full md:flex-[1.1]">
          <VideoPreviewStage
            selectedMedia={selectedMedia}
            profile={activeProfile}
            showUiSimulation={prefs.showUiSimulation}
            visualMode={prefs.visualMode}
            showFeed45Guide={prefs.showFeed45Guide}
            showGrid34Guide={prefs.showGrid34Guide}
            showCenterAxis={prefs.showCenterAxis}
            fillViewport={prefs.fillViewport}
            videoRef={videoRef}
            strings={strings}
            onMediaLoadError={handleMediaLoadError}
            onDropFile={handleFileSelected}
          />
        </section>

        <section className="flex shrink-0 flex-col justify-center md:h-full md:flex-[0.9] md:overflow-y-auto">
          <StudioControlPanel
            selectedMedia={selectedMedia}
            activePlatform={prefs.activePlatform}
            showUiSimulation={prefs.showUiSimulation}
            visualMode={prefs.visualMode}
            showFeed45Guide={prefs.showFeed45Guide}
            showGrid34Guide={prefs.showGrid34Guide}
            showCenterAxis={prefs.showCenterAxis}
            fillViewport={prefs.fillViewport}
            isExporting={isExporting}
            strings={strings}
            onPlatformSelected={handlePlatformSelected}
            onToggleUiSimulation={handleToggleUiSimulation}
            onCycleVisualMode={handleCycleVisualMode}
            onToggleFeed45={handleToggleFeed45}
            onToggleGrid34={handleToggleGrid34}
            onToggleCenterAxis={handleToggleCenterAxis}
            onToggleFillViewport={handleToggleFillViewport}
            onExportTransparentPng={() => runExport(true)}
            onExportMarkedFrame={() => runExport(false)}
          />
        </section>
      </main>

      {/* Export Success Dialog */}
      {exportResult && (
        <ExportSuccessDialog
          result={exportResult}
          strings={strings}
          onDownloadAgain={() => triggerPngDownload(exportResult)}
          onShare={handleShareExport}
          onDismiss={handleDismissExportSuccess}
        />
      )}

      {/* Privacy & Studio Info Sheet */}
      {showSettingsSheet && (
        <PrivacySettingsSheet
          locale={prefs.locale}
          strings={strings}
          onChangeLocale={handleChangeLocale}
          onDismiss={() => setShowSettingsSheet(false)}
        />
      )}

      {/* Snackbar Toast */}
      {snackbarMessage && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#2D323E] bg-[#22262F] px-4 py-2.5 text-[13px] font-medium text-[#F4F6F9] shadow-xl">
          {snackbarMessage}
        </div>
      )}
    </div>
  );
}

export default App;
