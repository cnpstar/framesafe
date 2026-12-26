import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Download,
  ImagePlus,
  Palette,
  RefreshCw,
  ScanLine,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  StudioControlPanel,
  type ExportStudioSection,
  type StudioTab,
} from './components/StudioControlPanel';
import { ExportSuccessDialog } from './components/StudioDialogsAndSheets';
import { VideoPreviewStage, type SelectedMedia } from './components/VideoPreviewStage';
import {
  loadPersonalization,
  resetPersonalization,
  savePersonalization,
  type BrandKit,
  type StudioPersonalization,
} from './data/personalization';
import {
  checkForProfileUpdates,
  DEFAULT_REMOTE_REGISTRY_URL,
  loadCachedRegistry,
  saveCachedRegistry,
  type SyncCheckResult,
} from './data/profileSyncEngine';
import {
  loadStudioPreferences,
  saveStudioPreferences,
  type StudioPreferences,
  type StudioViewMode,
} from './data/studioPreferences';
import { exportAuditContactSheet } from './export/auditSheetExport';
import {
  generateAfterEffectsJsx,
  generateDaVinciFusionMacro,
  generateFigmaDesignTokensJson,
  generatePremiereMarkerXml,
} from './export/nleExport';
import {
  exportRasterTemplate,
  FrameCaptureError,
  triggerFileDownload,
  triggerPngDownload,
  type ExportImageFormat,
  type ExportOverlayConfig,
  type ExportResult,
  type ExportSource,
} from './export/pngExport';
import {
  decodeFrameFromShareHash,
  encodeFrameToShareHash,
  exportFramesToJson,
  importFramesFromJson,
} from './export/shareCodec';
import { exportSvgTemplate } from './export/svgExport';
import { exportBurnedInReviewVideo } from './export/videoExport';
import { exportAllPlatformsZipBundle } from './export/zipBundleExport';
import { STRINGS, type AppLocale } from './i18n/strings';
import {
  analyzeMediaFileAudio,
  type AudioAnalysisResult,
} from './model/audioAnalyzer';
import {
  auditMediaFilesBatch,
  type BatchAuditItem,
} from './model/batchAuditor';
import {
  autoFixBoxToSafeZone,
  computeBoxPixelMetrics,
  defaultRectForBoxKind,
  evaluateBoxCollision,
  evaluateMultiPlatformCollisions,
  formatEditorCoordinates,
  type CollisionOptions,
  type EditorCoordFormat,
  type PlacementBoxKind,
  type PlacementTestBox,
} from './model/collisionEngine';
import {
  sampleElementRegionContrast,
  type ContrastResult,
} from './model/contrastAnalyzer';
import { computePrePublishAudit } from './model/prePublishAudit';
import {
  applyDeviceVariant,
  applyMarginsToProfile,
  applyRtlMirror,
  buildEffectiveProfiles,
  BUNDLED_REGISTRY,
  ChromeElementKind,
  clampSafeRect,
  customPresetToProfile,
  DEFAULT_COMMON_TARGETS,
  deriveSafeRectFromChrome,
  nextVisualMode,
  PlatformMode,
  profileToMargins,
  resolutionDimensions,
  type CustomFramePreset,
  type NormalizedRect,
  type SafeZoneProfile,
  type SafeZoneRegistry,
  type UiChromeElement,
} from './model/safeZoneProfiles';
import type { CalibrationResult } from './model/screenshotCalibrator';
import {
  autoLiftSubtitleStyle,
  DEFAULT_SUBTITLE_STYLE,
  getActiveSubtitleCue,
  scanSubtitlesAcrossPlatforms,
  type SubtitleCue,
  type SubtitleStyleConfig,
} from './model/subtitleEngine';
import {
  scanVideoTimeline,
  type TemporalScanReport,
} from './model/temporalScanner';

const AutoSyncAndCalibratorModal = lazy(() =>
  import('./components/AutoSyncAndCalibratorModal').then((m) => ({
    default: m.AutoSyncAndCalibratorModal,
  })),
);
const PersonalizationSheet = lazy(() =>
  import('./components/PersonalizationSheet').then((m) => ({
    default: m.PersonalizationSheet,
  })),
);
const ExportStudioModal = lazy(() =>
  import('./components/ExportStudioModal').then((m) => ({
    default: m.ExportStudioModal,
  })),
);
const SubtitleLabModal = lazy(() =>
  import('./components/SubtitleLabModal').then((m) => ({
    default: m.SubtitleLabModal,
  })),
);
const BatchAuditModal = lazy(() =>
  import('./components/BatchAuditModal').then((m) => ({
    default: m.BatchAuditModal,
  })),
);
const ProfileGridPreviewModal = lazy(() =>
  import('./components/ProfileGridPreviewModal').then((m) => ({
    default: m.ProfileGridPreviewModal,
  })),
);
const TeleprompterModal = lazy(() =>
  import('./components/TeleprompterModal').then((m) => ({
    default: m.TeleprompterModal,
  })),
);

interface UndoSnapshot {
  customFrames: CustomFramePreset[];
  platformOverrides: Partial<Record<PlatformMode, SafeZoneProfile>>;
  placementBoxes: PlacementTestBox[];
}

const MAX_UNDO_HISTORY = 30;
const HOOK_CHECK_TOLERANCE_SEC = 0.35;

function cloneOverrides(
  overrides: Partial<Record<PlatformMode, SafeZoneProfile>>,
): Partial<Record<PlatformMode, SafeZoneProfile>> {
  return JSON.parse(JSON.stringify(overrides)) as Partial<Record<PlatformMode, SafeZoneProfile>>;
}

function makeSnapshot(
  prefs: StudioPreferences,
  boxes: PlacementTestBox[],
): UndoSnapshot {
  return {
    customFrames: JSON.parse(JSON.stringify(prefs.customFrames)) as CustomFramePreset[],
    platformOverrides: cloneOverrides(prefs.platformOverrides),
    placementBoxes: JSON.parse(JSON.stringify(boxes)) as PlacementTestBox[],
  };
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function defaultTextForBox(kind: PlacementBoxKind, locale: AppLocale): string {
  if (locale === 'tr') {
    switch (kind) {
      case 'HOOK_TITLE':
        return 'Kaydırmayı durdur! 3sn Hook';
      case 'CAPTION_BLOCK':
        return 'Dinamik altyazı bloğu burada';
      case 'BRAND_LOGO':
        return 'LOGO';
      case 'CUSTOM_TEXT':
        return 'Özel Metin';
    }
  }
  switch (kind) {
    case 'HOOK_TITLE':
      return 'Stop scrolling! 3s Hook';
    case 'CAPTION_BLOCK':
      return 'Dynamic subtitle block here';
    case 'BRAND_LOGO':
      return 'LOGO';
    case 'CUSTOM_TEXT':
      return 'Custom Text';
  }
}

function defaultChromeElement(kind: ChromeElementKind, id: string): UiChromeElement {
  switch (kind) {
    case ChromeElementKind.CTA_BANNER:
      return {
        id,
        kind,
        label: 'CTA Banner',
        visible: true,
        rect: { left: 0.045, top: 0.785, right: 0.77, bottom: 0.842 },
      };
    case ChromeElementKind.CAPTION_LINE:
      return {
        id,
        kind,
        label: 'Caption',
        visible: true,
        rect: { left: 0.045, top: 0.745, right: 0.72, bottom: 0.768 },
      };
    case ChromeElementKind.TOP_PILL:
      return {
        id,
        kind,
        label: 'Top Pill',
        visible: true,
        rect: { left: 0.25, top: 0.048, right: 0.75, bottom: 0.08 },
      };
    case ChromeElementKind.SUBSCRIBE_PILL:
      return {
        id,
        kind,
        label: 'Follow Pill',
        visible: true,
        rect: { left: 0.36, top: 0.70, right: 0.56, bottom: 0.735 },
      };
    default:
      return {
        id,
        kind,
        label: 'Action',
        visible: true,
        rect: { left: 0.862, top: 0.56, right: 0.942, bottom: 0.605 },
      };
  }
}

export function App() {
  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadStudioPreferences());
  const [personalization, setPersonalization] = useState<StudioPersonalization>(() =>
    loadPersonalization(),
  );
  const [registry, setRegistry] = useState<SafeZoneRegistry>(() => {
    const cached = loadCachedRegistry();
    return cached ?? BUNDLED_REGISTRY;
  });

  const [activeTab, setActiveTab] = useState<StudioTab>('platforms');
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia>({ kind: 'sample' });
  const [isFrameEditMode, setIsFrameEditMode] = useState(false);
  const [selectedChromeId, setSelectedChromeId] = useState<string | null>(null);
  const [isBeforeAfterPeekActive, setIsBeforeAfterPeekActive] = useState(false);

  const [placementBoxes, setPlacementBoxes] = useState<PlacementTestBox[]>([]);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [selectedBoxContrast, setSelectedBoxContrast] = useState<ContrastResult | null>(null);

  const [currentVideoTimeSec, setCurrentVideoTimeSec] = useState(0);
  const [videoDurationSec, setVideoDurationSec] = useState(0);
  const [hasCheckedHook3s, setHasCheckedHook3s] = useState(false);
  const [auditTimestampsSec, setAuditTimestampsSec] = useState<number[]>([0, 1.5, 3, 5]);
  const [hasUserEditedAuditTs, setHasUserEditedAuditTs] = useState(false);

  const [syncResult, setSyncResult] = useState<SyncCheckResult | null>(null);
  const [isCheckingSync, setIsCheckingSync] = useState(false);
  const [syncModalTab, setSyncModalTab] = useState<'sync' | 'calibrator' | null>(null);
  const [showPersonalizationSheet, setShowPersonalizationSheet] = useState(false);
  const [exportStudioSection, setExportStudioSection] = useState<ExportStudioSection | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);

  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<UndoSnapshot[]>([]);

  // FrameSafe 4.0 Pro feature state
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([]);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyleConfig>(DEFAULT_SUBTITLE_STYLE);
  const [showSubtitleLab, setShowSubtitleLab] = useState(false);

  const [temporalScanReport, setTemporalScanReport] = useState<TemporalScanReport | null>(null);
  const [isScanningTimeline, setIsScanningTimeline] = useState(false);
  const [timelineScanProgress, setTimelineScanProgress] = useState(0);
  const [audioAnalysis, setAudioAnalysis] = useState<AudioAnalysisResult | null>(null);

  const [showBatchAudit, setShowBatchAudit] = useState(false);
  const [batchItems, setBatchItems] = useState<BatchAuditItem[]>([]);
  const [isAuditingBatch, setIsAuditingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ completed: number; total: number } | null>(null);

  const [showProfileGrid, setShowProfileGrid] = useState(false);
  const [showTeleprompter, setShowTeleprompter] = useState(false);

  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [videoExportProgress, setVideoExportProgress] = useState<number | null>(null);
  const [isStandaloneApp, setIsStandaloneApp] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);

  const videoAbortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaObjectUrlRef = useRef<string | null>(null);
  const snackbarTimerRef = useRef<number | null>(null);
  const prefsRef = useRef(prefs);
  const boxesRef = useRef(placementBoxes);
  const lastHistoryPushRef = useRef(0);
  const didBootHashRef = useRef(false);
  const didAutoSyncRef = useRef(false);

  prefsRef.current = prefs;
  boxesRef.current = placementBoxes;

  const strings = STRINGS[prefs.locale];

  const showSnackbar = useCallback((message: string) => {
    setSnackbarMessage(message);
    if (snackbarTimerRef.current) {
      window.clearTimeout(snackbarTimerRef.current);
    }
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbarMessage(null);
    }, 3600);
  }, []);

  // Persist prefs & personalization
  useEffect(() => {
    saveStudioPreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    savePersonalization(personalization);
    document.documentElement.style.setProperty('--studio-accent', personalization.safeAccentColor);
    document.documentElement.style.setProperty('--studio-danger', personalization.dangerTintColor);
  }, [personalization]);

  // Revoke object URLs and timers on unmount
  useEffect(() => {
    return () => {
      if (mediaObjectUrlRef.current) {
        URL.revokeObjectURL(mediaObjectUrlRef.current);
      }
      if (snackbarTimerRef.current) {
        window.clearTimeout(snackbarTimerRef.current);
      }
      videoAbortRef.current?.abort();
    };
  }, []);

  // Track Web vs. installed PWA edition & browser install prompt
  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => {
      setIsStandaloneApp(
        Boolean(mq?.matches) ||
          Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone),
      );
    };
    mq?.addEventListener?.('change', syncStandalone);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredInstallPrompt(
        event as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        },
      );
    };
    const onAppInstalled = () => {
      setIsStandaloneApp(true);
      setDeferredInstallPrompt(null);
      showSnackbar(
        prefsRef.current.locale === 'tr'
          ? 'FrameSafe uygulama olarak yüklendi.'
          : 'FrameSafe installed as an app.',
      );
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      mq?.removeEventListener?.('change', syncStandalone);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [showSnackbar]);

  const handleInstallPwa = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsStandaloneApp(true);
        showSnackbar(
          prefs.locale === 'tr'
            ? 'FrameSafe ana ekrana ekleniyor...'
            : 'Installing FrameSafe...',
        );
      }
    } finally {
      setDeferredInstallPrompt(null);
    }
  }, [deferredInstallPrompt, prefs.locale, showSnackbar]);

  // Compute effective profiles from registry + user overrides + target platforms
  const targetModes = useMemo(() => {
    const modes = personalization.activeTargetPlatforms;
    return modes.length > 0 ? modes : DEFAULT_COMMON_TARGETS;
  }, [personalization.activeTargetPlatforms]);

  const baseEffectiveProfiles = useMemo(
    () => buildEffectiveProfiles(registry, prefs.platformOverrides, targetModes),
    [registry, prefs.platformOverrides, targetModes],
  );

  const effectiveProfiles = useMemo(() => {
    const out = {} as Record<PlatformMode, SafeZoneProfile>;
    for (const [key, prof] of Object.entries(baseEffectiveProfiles)) {
      out[key as PlatformMode] = applyRtlMirror(
        applyDeviceVariant(prof, prefs.deviceVariant),
        prefs.isRtlLayout,
      );
    }
    return out;
  }, [baseEffectiveProfiles, prefs.deviceVariant, prefs.isRtlLayout]);

  const activeCustomFrame = useMemo(
    () => prefs.customFrames.find((f) => f.id === prefs.activeCustomFrameId) ?? null,
    [prefs.customFrames, prefs.activeCustomFrameId],
  );

  const rawActiveProfile: SafeZoneProfile = useMemo(() => {
    if (prefs.activePlatform === PlatformMode.CUSTOM_PRESET && activeCustomFrame) {
      return customPresetToProfile(activeCustomFrame);
    }
    return baseEffectiveProfiles[prefs.activePlatform] ?? baseEffectiveProfiles[PlatformMode.TIKTOK_ORGANIC];
  }, [prefs.activePlatform, activeCustomFrame, baseEffectiveProfiles]);

  const activeProfile: SafeZoneProfile = useMemo(
    () => applyRtlMirror(applyDeviceVariant(rawActiveProfile, prefs.deviceVariant), prefs.isRtlLayout),
    [rawActiveProfile, prefs.deviceVariant, prefs.isRtlLayout],
  );

  const activeTargetProfiles = useMemo(
    () => targetModes.map((m) => effectiveProfiles[m]).filter(Boolean),
    [targetModes, effectiveProfiles],
  );

  const hasPlatformOverride = Boolean(
    prefs.activePlatform !== PlatformMode.CUSTOM_PRESET &&
      prefs.activePlatform !== PlatformMode.COMMON_ALL &&
      prefs.platformOverrides[prefs.activePlatform],
  );

  const collisionOptions: CollisionOptions = useMemo(
    () => ({
      showFeed45Guide: prefs.showFeed45Guide,
      showGrid34Guide: prefs.showGrid34Guide,
      showDeviceCrop: prefs.showDeviceCrop,
    }),
    [prefs.showFeed45Guide, prefs.showGrid34Guide, prefs.showDeviceCrop],
  );

  const collisionResults = useMemo(() => {
    const map: Record<string, ReturnType<typeof evaluateBoxCollision>> = {};
    for (const box of placementBoxes) {
      map[box.id] = evaluateBoxCollision(box, activeProfile, collisionOptions);
    }
    return map;
  }, [placementBoxes, activeProfile, collisionOptions]);

  const subtitleScanReport = useMemo(
    () => scanSubtitlesAcrossPlatforms(subtitleCues, subtitleStyle, activeTargetProfiles, collisionOptions),
    [subtitleCues, subtitleStyle, activeTargetProfiles, collisionOptions],
  );

  const activeSubtitle = useMemo(() => {
    if (subtitleCues.length === 0) return null;
    const cue =
      getActiveSubtitleCue(subtitleCues, currentVideoTimeSec) ??
      (selectedMedia.kind !== 'video' ? subtitleCues[0] : null);
    if (!cue) return null;
    const audit = subtitleScanReport.cueAudits.find((a) => a.cue.id === cue.id);
    return {
      text: cue.text,
      style: subtitleStyle,
      isColliding: audit ? !audit.isSafeEverywhere : false,
    };
  }, [subtitleCues, currentVideoTimeSec, selectedMedia.kind, subtitleScanReport.cueAudits, subtitleStyle]);

  const subtitleCollisionTimesSec = useMemo(
    () => subtitleScanReport.cueAudits.filter((a) => !a.isSafeEverywhere).map((a) => a.cue.startSec),
    [subtitleScanReport.cueAudits],
  );

  const multiPlatformMatrix = useMemo(
    () => evaluateMultiPlatformCollisions(placementBoxes, activeTargetProfiles, collisionOptions),
    [placementBoxes, activeTargetProfiles, collisionOptions],
  );

  const selectedBox = useMemo(
    () => placementBoxes.find((b) => b.id === selectedBoxId) ?? null,
    [placementBoxes, selectedBoxId],
  );

  // Import #fs_frame=... share hash on boot
  useEffect(() => {
    if (didBootHashRef.current) return;
    didBootHashRef.current = true;
    const hash = window.location.hash;
    if (!hash || !hash.includes('fs_frame=')) return;
    const imported = decodeFrameFromShareHash(hash);
    if (!imported) return;
    setPrefs((prev) => {
      const exists = prev.customFrames.some((f) => f.id === imported.id);
      const nextFrames = exists
        ? prev.customFrames.map((f) => (f.id === imported.id ? imported : f))
        : [...prev.customFrames, imported];
      return {
        ...prev,
        customFrames: nextFrames,
        activeCustomFrameId: imported.id,
        activePlatform: PlatformMode.CUSTOM_PRESET,
      };
    });
    setActiveTab('frame');
    showSnackbar(
      prefs.locale === 'tr'
        ? `Paylaşılan çerçeve yüklendi: ${imported.name}`
        : `Imported shared frame: ${imported.name}`,
    );
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch {
      // Ignore history restriction
    }
  }, [prefs.locale, showSnackbar]);

  // Update check helper
  const runSyncCheck = useCallback(
    async (silent = false) => {
      if (isCheckingSync) return;
      setIsCheckingSync(true);
      try {
        const result = await checkForProfileUpdates(
          prefsRef.current.remoteRegistryUrl || DEFAULT_REMOTE_REGISTRY_URL,
          registry,
        );
        setSyncResult(result);
        if (!silent) {
          if (result.status === 'update_available' && result.remoteVersion) {
            showSnackbar(strings.syncStatusUpdateAvailable(result.remoteVersion));
          } else if (result.status === 'up_to_date') {
            showSnackbar(strings.syncStatusUpToDate);
          } else {
            showSnackbar(result.errorMessage || strings.syncStatusError);
          }
        }
      } finally {
        setIsCheckingSync(false);
      }
    },
    [isCheckingSync, registry, showSnackbar, strings],
  );

  // Silent startup auto-sync (non-blocking)
  useEffect(() => {
    if (didAutoSyncRef.current || !prefs.autoSyncEnabled) return;
    didAutoSyncRef.current = true;
    const timer = window.setTimeout(() => {
      runSyncCheck(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [prefs.autoSyncEnabled, runSyncCheck]);

  // Debounced WCAG 2.1 contrast analysis for selected placement box
  useEffect(() => {
    if (!selectedBox) {
      setSelectedBoxContrast(null);
      return;
    }
    const timer = window.setTimeout(() => {
      let sourceEl: HTMLImageElement | HTMLVideoElement | null = null;
      let fill = true;
      if (selectedMedia.kind === 'video') {
        sourceEl = videoRef.current;
        fill = prefs.fillViewport;
      } else if (selectedMedia.kind === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const result = sampleElementRegionContrast(img, selectedBox.rect, prefs.fillViewport);
          setSelectedBoxContrast(result);
        };
        img.src = selectedMedia.url;
        return;
      } else {
        const img = new Image();
        img.onload = () => {
          const result = sampleElementRegionContrast(img, selectedBox.rect, true);
          setSelectedBoxContrast(result);
        };
        img.src = '/sample_creator_9x16.jpg';
        return;
      }
      if (sourceEl) {
        const result = sampleElementRegionContrast(sourceEl, selectedBox.rect, fill);
        setSelectedBoxContrast(result);
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    selectedBox,
    selectedMedia,
    prefs.fillViewport,
    currentVideoTimeSec,
  ]);

  // Media aspect / readiness audit report (0-100)
  const isVertical916 = useMemo(() => {
    if (selectedMedia.kind === 'sample') return true;
    if (!selectedMedia.width || !selectedMedia.height) return true;
    const ratio = selectedMedia.width / selectedMedia.height;
    return Math.abs(ratio - 9 / 16) <= 0.045;
  }, [selectedMedia]);

  const auditReport = useMemo(() => {
    const activeCollisionsOk = Object.values(collisionResults).every((r) => r.isSafe);
    const crossPlatformSafeOk =
      placementBoxes.length === 0
        ? true
        : placementBoxes.every((box) => {
            const perPlatform = multiPlatformMatrix[box.id];
            if (!perPlatform) return true;
            return activeTargetProfiles.every((p) => perPlatform[p.mode]?.isSafe !== false);
          });
    const contrastOk = selectedBoxContrast ? selectedBoxContrast.rating !== 'POOR' : true;
    return computePrePublishAudit({
      isVertical916,
      activeCollisionsOk,
      crossPlatformSafeOk,
      hook3sChecked: selectedMedia.kind !== 'video' || hasCheckedHook3s,
      coverGuidesChecked:
        prefs.showFeed45Guide || prefs.showGrid34Guide || prefs.showCenterAxis,
      contrastOk,
      boxCount: placementBoxes.length,
    });
  }, [
    collisionResults,
    placementBoxes,
    multiPlatformMatrix,
    activeTargetProfiles,
    selectedBoxContrast,
    isVertical916,
    selectedMedia.kind,
    hasCheckedHook3s,
    prefs.showFeed45Guide,
    prefs.showGrid34Guide,
    prefs.showCenterAxis,
  ]);

  // Undo / Redo helpers
  const pushUndoSnapshot = useCallback((throttleMs = 0) => {
    const now = Date.now();
    if (throttleMs > 0 && now - lastHistoryPushRef.current < throttleMs) return;
    lastHistoryPushRef.current = now;
    const snap = makeSnapshot(prefsRef.current, boxesRef.current);
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snap]);
    setRedoStack([]);
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      const currentSnap = makeSnapshot(prefsRef.current, boxesRef.current);
      setRedoStack((r) => [...r.slice(-(MAX_UNDO_HISTORY - 1)), currentSnap]);
      setPrefs((p) => ({
        ...p,
        customFrames: target.customFrames,
        platformOverrides: target.platformOverrides,
      }));
      setPlacementBoxes(target.placementBoxes);
      return prev.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      const currentSnap = makeSnapshot(prefsRef.current, boxesRef.current);
      setUndoStack((u) => [...u.slice(-(MAX_UNDO_HISTORY - 1)), currentSnap]);
      setPrefs((p) => ({
        ...p,
        customFrames: target.customFrames,
        platformOverrides: target.platformOverrides,
      }));
      setPlacementBoxes(target.placementBoxes);
      return prev.slice(0, -1);
    });
  }, []);

  // Media picking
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
        setHasCheckedHook3s(false);
        setHasUserEditedAuditTs(false);
        setCurrentVideoTimeSec(0);
        setVideoDurationSec(0);
        setTemporalScanReport(null);
        setAudioAnalysis(null);
        setSelectedMedia({ kind: 'video', url, name: file.name });

        analyzeMediaFileAudio(file)
          .then((res) => {
            if (mediaObjectUrlRef.current === url) {
              setAudioAnalysis(res);
            }
          })
          .catch(() => {
            // Audio waveform is optional; ignore decode failures silently
          });

        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => {
          const w = probe.videoWidth || undefined;
          const h = probe.videoHeight || undefined;
          const dur = Number.isFinite(probe.duration) ? probe.duration : undefined;
          setSelectedMedia((curr) =>
            curr.kind === 'video' && curr.url === url
              ? { ...curr, width: w, height: h, duration: dur }
              : curr,
          );
          if (dur) {
            setVideoDurationSec(dur);
            setAuditTimestampsSec([
              0,
              Math.min(1.5, dur),
              Math.min(3, dur),
              Math.max(0, Number((dur - 0.2).toFixed(1))),
            ]);
          }
          probe.removeAttribute('src');
        };
        probe.src = url;
      } else if (file.type.startsWith('image/')) {
        revokeCurrentMediaUrl();
        const url = URL.createObjectURL(file);
        mediaObjectUrlRef.current = url;
        setHasCheckedHook3s(false);
        setTemporalScanReport(null);
        setAudioAnalysis(null);
        setSelectedMedia({ kind: 'image', url, name: file.name });

        const img = new Image();
        img.onload = () => {
          setSelectedMedia((curr) =>
            curr.kind === 'image' && curr.url === url
              ? { ...curr, width: img.naturalWidth, height: img.naturalHeight }
              : curr,
          );
        };
        img.src = url;
      } else {
        showSnackbar(strings.errorMediaLoad);
      }
    },
    [revokeCurrentMediaUrl, showSnackbar, strings.errorMediaLoad],
  );

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileSelected(e.target.files?.[0]);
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
    setHasCheckedHook3s(false);
  };

  const handleVideoProgress = useCallback(
    (posSec: number, durSec: number) => {
      setCurrentVideoTimeSec(posSec);
      if (durSec > 0) {
        setVideoDurationSec(durSec);
        if (!hasUserEditedAuditTs) {
          setAuditTimestampsSec([
            0,
            Math.min(1.5, durSec),
            Math.min(3, durSec),
            Math.max(0, Number((durSec - 0.2).toFixed(1))),
          ]);
        }
      }
      if (Math.abs(posSec - 3) <= HOOK_CHECK_TOLERANCE_SEC) {
        setHasCheckedHook3s(true);
      }
    },
    [hasUserEditedAuditTs],
  );

  // Frame & chrome customization mutators
  const mutateEditableProfile = useCallback(
    (updater: (profile: SafeZoneProfile) => SafeZoneProfile, throttleMs = 260) => {
      pushUndoSnapshot(throttleMs);
      setPrefs((prev) => {
        if (prev.activePlatform === PlatformMode.CUSTOM_PRESET && prev.activeCustomFrameId) {
          const nextFrames = prev.customFrames.map((frame) => {
            if (frame.id !== prev.activeCustomFrameId) return frame;
            const nextProfile = updater(customPresetToProfile(frame));
            return {
              ...frame,
              safeRect: nextProfile.safeRect,
              rightColumnTop: nextProfile.rightColumnTop,
              chromeElements: nextProfile.chromeElements,
              updatedAt: new Date().toISOString(),
            };
          });
          return { ...prev, customFrames: nextFrames };
        }
        const targetMode =
          prev.activePlatform === PlatformMode.COMMON_ALL
            ? PlatformMode.TIKTOK_ORGANIC
            : prev.activePlatform;
        const base =
          prev.platformOverrides[targetMode] ??
          registry.profiles.find((p) => p.mode === targetMode) ??
          baseEffectiveProfiles[targetMode];
        const nextProfile = {
          ...updater(base),
          mode: targetMode,
          isCustomized: true,
          confidence: 'custom' as const,
        };
        return {
          ...prev,
          activePlatform: targetMode,
          platformOverrides: {
            ...prev.platformOverrides,
            [targetMode]: nextProfile,
          },
        };
      });
    },
    [pushUndoSnapshot, registry.profiles, baseEffectiveProfiles],
  );

  const handleUpdateSafeRect = useCallback(
    (rect: NormalizedRect) => {
      const clamped = clampSafeRect(rect);
      mutateEditableProfile(
        (profile) =>
          applyMarginsToProfile(profile, {
            ...profileToMargins(profile),
            top: clamped.top,
            bottom: 1 - clamped.bottom,
            left: clamped.left,
            right: 1 - clamped.right,
          }),
        250,
      );
    },
    [mutateEditableProfile],
  );

  const handleUpdateRightColumnTop = useCallback(
    (normY: number) => {
      mutateEditableProfile(
        (profile) =>
          applyMarginsToProfile(profile, {
            ...profileToMargins(profile),
            rightColumnTop: normY,
          }),
        250,
      );
    },
    [mutateEditableProfile],
  );

  const handleUpdateChromeRect = useCallback(
    (id: string, rect: NormalizedRect) => {
      mutateEditableProfile(
        (profile) => ({
          ...profile,
          chromeElements: profile.chromeElements.map((el) =>
            el.id === id ? { ...el, rect } : el,
          ),
        }),
        250,
      );
    },
    [mutateEditableProfile],
  );

  const handleToggleChromeVisibility = useCallback(
    (id: string) => {
      mutateEditableProfile(
        (profile) => ({
          ...profile,
          chromeElements: profile.chromeElements.map((el) =>
            el.id === id ? { ...el, visible: el.visible === false } : el,
          ),
        }),
        0,
      );
    },
    [mutateEditableProfile],
  );

  const handleAddChromeElement = useCallback(
    (kind: ChromeElementKind) => {
      const id = `chrome_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const elem = defaultChromeElement(kind, id);
      mutateEditableProfile(
        (profile) => ({
          ...profile,
          chromeElements: [...profile.chromeElements, elem],
        }),
        0,
      );
      setSelectedChromeId(id);
    },
    [mutateEditableProfile],
  );

  const handleDeleteChromeElement = useCallback(
    (id: string) => {
      mutateEditableProfile(
        (profile) => ({
          ...profile,
          chromeElements: profile.chromeElements.filter((el) => el.id !== id),
        }),
        0,
      );
      setSelectedChromeId((curr) => (curr === id ? null : curr));
    },
    [mutateEditableProfile],
  );

  const handleAutoFitSafeRectToChrome = useCallback(() => {
    mutateEditableProfile((profile) => {
      const fitted = deriveSafeRectFromChrome(profile.chromeElements, profile.safeRect);
      return applyMarginsToProfile(profile, {
        ...profileToMargins(profile),
        top: fitted.top,
        bottom: 1 - fitted.bottom,
        left: fitted.left,
        right: 1 - fitted.right,
      });
    }, 0);
    showSnackbar(
      prefs.locale === 'tr'
        ? 'Güvenli alan görünür arayüz öğelerine göre uyarlandı.'
        : 'Safe zone auto-fitted around visible UI chrome.',
    );
  }, [mutateEditableProfile, prefs.locale, showSnackbar]);

  const handleResetPlatformOverride = useCallback(() => {
    if (prefs.activePlatform === PlatformMode.CUSTOM_PRESET) return;
    pushUndoSnapshot(0);
    setPrefs((prev) => {
      const next = { ...prev.platformOverrides };
      delete next[prev.activePlatform];
      return { ...prev, platformOverrides: next };
    });
    showSnackbar(
      prefs.locale === 'tr'
        ? 'Platform resmi kalibrasyona sıfırlandı.'
        : 'Reset platform to official spec.',
    );
  }, [prefs.activePlatform, prefs.locale, pushUndoSnapshot, showSnackbar]);

  const handleSaveAsCustomFrame = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      pushUndoSnapshot(0);
      const id = `frame_${Date.now()}`;
      const preset: CustomFramePreset = {
        id,
        name: trimmed,
        basePlatform:
          activeProfile.mode === PlatformMode.CUSTOM_PRESET
            ? PlatformMode.TIKTOK_ORGANIC
            : activeProfile.mode,
        safeRect: { ...activeProfile.safeRect },
        rightColumnTop: activeProfile.rightColumnTop,
        hasSponsoredCta: activeProfile.hasSponsoredCta,
        showSplit5050: prefs.showSplit5050,
        chromeElements: activeProfile.chromeElements.map((el) => ({
          ...el,
          rect: { ...el.rect },
        })),
        updatedAt: new Date().toISOString(),
      };
      setPrefs((prev) => ({
        ...prev,
        customFrames: [...prev.customFrames, preset],
        activeCustomFrameId: id,
        activePlatform: PlatformMode.CUSTOM_PRESET,
      }));
      showSnackbar(
        prefs.locale === 'tr' ? `Kaydedildi: ${trimmed}` : `Saved frame: ${trimmed}`,
      );
    },
    [activeProfile, prefs.locale, prefs.showSplit5050, pushUndoSnapshot, showSnackbar],
  );

  const handleSelectCustomFrame = useCallback((id: string) => {
    setPrefs((prev) => ({
      ...prev,
      activeCustomFrameId: id,
      activePlatform: PlatformMode.CUSTOM_PRESET,
      showDangerHeatmap: false,
    }));
  }, []);

  const handleDeleteCustomFrame = useCallback(
    (id: string) => {
      pushUndoSnapshot(0);
      setPrefs((prev) => {
        const nextFrames = prev.customFrames.filter((f) => f.id !== id);
        const removingActive = prev.activeCustomFrameId === id;
        return {
          ...prev,
          customFrames: nextFrames,
          activeCustomFrameId: removingActive ? null : prev.activeCustomFrameId,
          activePlatform: removingActive ? PlatformMode.TIKTOK_ORGANIC : prev.activePlatform,
        };
      });
    },
    [pushUndoSnapshot],
  );

  // Share link & JSON import/export
  const handleShareActiveFrame = useCallback(async () => {
    const preset: CustomFramePreset = activeCustomFrame ?? {
      id: `shared_${Date.now()}`,
      name: activeProfile.name ?? strings.platformShort[activeProfile.mode],
      basePlatform: activeProfile.mode,
      safeRect: activeProfile.safeRect,
      rightColumnTop: activeProfile.rightColumnTop,
      hasSponsoredCta: activeProfile.hasSponsoredCta,
      showSplit5050: prefs.showSplit5050,
      chromeElements: activeProfile.chromeElements,
      updatedAt: new Date().toISOString(),
    };
    const hash = encodeFrameToShareHash(preset);
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showSnackbar(
        prefs.locale === 'tr'
          ? 'Paylaşılabilir çerçeve bağlantısı panoya kopyalandı.'
          : 'Shareable frame link copied to clipboard.',
      );
    } catch {
      window.location.hash = hash;
      showSnackbar(
        prefs.locale === 'tr' ? 'Adres çubuğundaki bağlantıyı kopyalayın.' : 'Link ready in address bar.',
      );
    }
  }, [activeCustomFrame, activeProfile, prefs.locale, prefs.showSplit5050, showSnackbar, strings]);

  const handleExportFramesJson = useCallback(() => {
    const jsonText = exportFramesToJson(prefs.customFrames, prefs.platformOverrides);
    const blob = new Blob([jsonText], { type: 'application/json' });
    triggerFileDownload(blob, `framesafe_frames_${new Date().toISOString().slice(0, 10)}.json`);
    showSnackbar(
      prefs.locale === 'tr' ? 'Çerçeve JSON dosyası indirildi.' : 'Exported frames JSON.',
    );
  }, [prefs.customFrames, prefs.locale, prefs.platformOverrides, showSnackbar]);

  const handleImportFramesJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = importFramesFromJson(text);
        if (parsed.error) {
          showSnackbar(parsed.error);
          return;
        }
        pushUndoSnapshot(0);
        setPrefs((prev) => ({
          ...prev,
          customFrames: [...prev.customFrames, ...parsed.presets],
          platformOverrides: {
            ...prev.platformOverrides,
            ...(parsed.overrides ?? {}),
          },
          ...(parsed.presets[0]
            ? {
                activeCustomFrameId: parsed.presets[0].id,
                activePlatform: PlatformMode.CUSTOM_PRESET,
              }
            : {}),
        }));
        showSnackbar(
          prefs.locale === 'tr'
            ? `${parsed.presets.length} özel çerçeve içe aktarıldı.`
            : `Imported ${parsed.presets.length} custom frame(s).`,
        );
      } catch {
        showSnackbar(
          prefs.locale === 'tr' ? 'JSON dosyası okunamadı.' : 'Failed to read JSON file.',
        );
      }
    },
    [prefs.locale, pushUndoSnapshot, showSnackbar],
  );

  // Sync & Calibrator modal actions
  const handleApplyRemoteUpdate = useCallback(() => {
    if (!syncResult?.remoteRegistry) return;
    setRegistry(syncResult.remoteRegistry);
    saveCachedRegistry(syncResult.remoteRegistry);
    setSyncResult((prev) =>
      prev
        ? {
            ...prev,
            status: 'up_to_date',
            currentVersion: syncResult.remoteRegistry!.registryVersion,
            diffs: [],
          }
        : null,
    );
    showSnackbar(
      prefs.locale === 'tr'
        ? `Kayıt v${syncResult.remoteRegistry.registryVersion} uygulandı (özel ayarlarınız korundu).`
        : `Updated to registry v${syncResult.remoteRegistry.registryVersion} (custom overrides kept).`,
    );
  }, [prefs.locale, showSnackbar, syncResult]);

  const handleApplyCalibratedOverride = useCallback(
    (result: CalibrationResult) => {
      mutateEditableProfile(
        (profile) => ({
          ...applyMarginsToProfile(profile, {
            top: result.safeRect.top,
            bottom: 1 - result.safeRect.bottom,
            left: result.safeRect.left,
            right: 1 - result.safeRect.right,
            rightColumnTop: result.rightColumnTop,
          }),
          chromeElements:
            result.detectedChrome.length > 0
              ? result.detectedChrome
              : profile.chromeElements,
        }),
        0,
      );
      setSyncModalTab(null);
      setActiveTab('frame');
      showSnackbar(
        prefs.locale === 'tr'
          ? `Kalibrasyon uygulandı (%${result.confidence} güven).`
          : `Applied calibration (${result.confidence}% confidence).`,
      );
    },
    [mutateEditableProfile, prefs.locale, showSnackbar],
  );

  const handleSaveCalibratedAsPreset = useCallback(
    (name: string, result: CalibrationResult) => {
      const trimmed = name.trim() || 'Calibrated Frame';
      pushUndoSnapshot(0);
      const id = `cal_${Date.now()}`;
      const preset: CustomFramePreset = {
        id,
        name: trimmed,
        basePlatform:
          prefs.activePlatform === PlatformMode.CUSTOM_PRESET
            ? PlatformMode.TIKTOK_ORGANIC
            : prefs.activePlatform,
        safeRect: result.safeRect,
        rightColumnTop: result.rightColumnTop,
        hasSponsoredCta: false,
        showSplit5050: false,
        chromeElements: result.detectedChrome,
        updatedAt: new Date().toISOString(),
      };
      setPrefs((prev) => ({
        ...prev,
        customFrames: [...prev.customFrames, preset],
        activeCustomFrameId: id,
        activePlatform: PlatformMode.CUSTOM_PRESET,
      }));
      setSyncModalTab(null);
      setActiveTab('frame');
      showSnackbar(
        prefs.locale === 'tr'
          ? `Kalibre çerçeve kaydedildi: ${trimmed}`
          : `Saved calibrated frame: ${trimmed}`,
      );
    },
    [prefs.activePlatform, prefs.locale, pushUndoSnapshot, showSnackbar],
  );

  // Placement box handlers
  const handleTogglePlacementBox = useCallback(
    (kind: PlacementBoxKind) => {
      pushUndoSnapshot(0);
      setPlacementBoxes((prev) => {
        const existing = prev.find((b) => b.kind === kind);
        if (existing) {
          const next = prev.filter((b) => b.id !== existing.id);
          setSelectedBoxId((curr) => (curr === existing.id ? next[next.length - 1]?.id ?? null : curr));
          return next;
        }
        const id = `box_${kind.toLowerCase()}_${Date.now()}`;
        const box: PlacementTestBox = {
          id,
          kind,
          rect: defaultRectForBoxKind(kind),
          text: defaultTextForBox(kind, prefs.locale),
          fontSizeScale: kind === 'HOOK_TITLE' ? 1.15 : 1,
          hasBackdrop: kind === 'CAPTION_BLOCK',
        };
        setSelectedBoxId(id);
        return [...prev, box];
      });
    },
    [prefs.locale, pushUndoSnapshot],
  );

  const handleUpdateBoxRect = useCallback(
    (id: string, rect: NormalizedRect) => {
      pushUndoSnapshot(250);
      setPlacementBoxes((prev) => prev.map((b) => (b.id === id ? { ...b, rect } : b)));
      setSelectedBoxId(id);
    },
    [pushUndoSnapshot],
  );

  const handleUpdateBoxText = useCallback(
    (id: string, text: string) => {
      setPlacementBoxes((prev) => prev.map((b) => (b.id === id ? { ...b, text } : b)));
    },
    [],
  );

  const handleToggleBoxBackdrop = useCallback((id: string) => {
    setPlacementBoxes((prev) =>
      prev.map((b) => (b.id === id ? { ...b, hasBackdrop: !b.hasBackdrop } : b)),
    );
  }, []);

  const handleAutoFixBox = useCallback(
    (id: string) => {
      pushUndoSnapshot(0);
      setPlacementBoxes((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const fixed = autoFixBoxToSafeZone(b, activeProfile, collisionOptions);
          return { ...b, rect: fixed };
        }),
      );
      showSnackbar(
        prefs.locale === 'tr' ? 'Kutu güvenli alana oturtuldu.' : 'Snapped box inside safe zone.',
      );
    },
    [activeProfile, collisionOptions, prefs.locale, pushUndoSnapshot, showSnackbar],
  );

  const handleResetPlacementBoxes = useCallback(() => {
    pushUndoSnapshot(0);
    setPlacementBoxes([]);
    setSelectedBoxId(null);
    setSelectedBoxContrast(null);
  }, [pushUndoSnapshot]);

  const handleCopyCoordinates = useCallback(
    async (format: EditorCoordFormat) => {
      const box = selectedBox ?? placementBoxes[0];
      if (!box) {
        showSnackbar(strings.layoutSelectBoxHint);
        return;
      }
      const metrics = computeBoxPixelMetrics(box, activeProfile);
      const result = collisionResults[box.id];
      const text = formatEditorCoordinates(
        format,
        box.text || box.kind,
        activeProfile.name ?? strings.platformFull[activeProfile.mode],
        metrics,
        result?.isSafe !== false ? strings.badgeSafe : strings.badgeCollision,
      );
      try {
        await navigator.clipboard.writeText(text);
        showSnackbar(
          prefs.locale === 'tr'
            ? `${format.toUpperCase()} koordinatları kopyalandı.`
            : `Copied ${format.toUpperCase()} coordinates.`,
        );
      } catch {
        showSnackbar(strings.errorShareFailed);
      }
    },
    [
      activeProfile,
      collisionResults,
      placementBoxes,
      prefs.locale,
      selectedBox,
      showSnackbar,
      strings,
    ],
  );

  // Brand kits
  const handleSaveBrandKit = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `kit_${Date.now()}`;
      const kit: BrandKit = {
        id,
        name: trimmed,
        safeAccentColor: personalization.safeAccentColor,
        dangerTintColor: personalization.dangerTintColor,
        watermarkText: personalization.watermarkText,
        targetPlatforms: personalization.activeTargetPlatforms,
        customFrameId: prefs.activeCustomFrameId,
      };
      setPersonalization((prev) => ({
        ...prev,
        brandKits: [...prev.brandKits, kit],
        activeBrandKitId: id,
      }));
      showSnackbar(
        prefs.locale === 'tr' ? `Marka kiti kaydedildi: ${trimmed}` : `Saved brand kit: ${trimmed}`,
      );
    },
    [personalization, prefs.activeCustomFrameId, prefs.locale, showSnackbar],
  );

  const handleApplyBrandKit = useCallback(
    (kit: BrandKit) => {
      setPersonalization((prev) => ({
        ...prev,
        safeAccentColor: kit.safeAccentColor,
        dangerTintColor: kit.dangerTintColor,
        watermarkText: kit.watermarkText,
        activeTargetPlatforms:
          kit.targetPlatforms.length > 0 ? kit.targetPlatforms : DEFAULT_COMMON_TARGETS,
        activeBrandKitId: kit.id,
      }));
      if (kit.customFrameId && prefs.customFrames.some((f) => f.id === kit.customFrameId)) {
        setPrefs((prev) => ({
          ...prev,
          activeCustomFrameId: kit.customFrameId!,
          activePlatform: PlatformMode.CUSTOM_PRESET,
        }));
      }
    },
    [prefs.customFrames],
  );

  const handleDeleteBrandKit = useCallback((id: string) => {
    setPersonalization((prev) => ({
      ...prev,
      brandKits: prev.brandKits.filter((k) => k.id !== id),
      activeBrandKitId: prev.activeBrandKitId === id ? null : prev.activeBrandKitId,
    }));
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod) return;

      switch (e.key.toLowerCase()) {
        case ' ': {
          const v = videoRef.current;
          if (!v || selectedMedia.kind !== 'video') return;
          e.preventDefault();
          if (v.paused) v.play().catch(() => {});
          else v.pause();
          break;
        }
        case 'arrowleft': {
          const v = videoRef.current;
          if (!v || selectedMedia.kind !== 'video') return;
          e.preventDefault();
          v.pause();
          v.currentTime = Math.max(0, v.currentTime - 0.1);
          break;
        }
        case 'arrowright': {
          const v = videoRef.current;
          if (!v || selectedMedia.kind !== 'video') return;
          e.preventDefault();
          v.pause();
          v.currentTime = Math.min(videoDurationSec || Infinity, v.currentTime + 0.1);
          break;
        }
        case 'h': {
          const v = videoRef.current;
          if (!v || selectedMedia.kind !== 'video') return;
          e.preventDefault();
          v.currentTime = Math.min(3, videoDurationSec || 3);
          setHasCheckedHook3s(true);
          break;
        }
        case 'e': {
          e.preventDefault();
          setIsFrameEditMode((curr) => {
            if (!curr) setActiveTab('frame');
            return !curr;
          });
          break;
        }
        case 'b': {
          e.preventDefault();
          setIsBeforeAfterPeekActive((curr) => !curr);
          break;
        }
        case 'm': {
          e.preventDefault();
          setPrefs((prev) => ({
            ...prev,
            viewMode: prev.viewMode === 'single' ? 'matrix' : 'single',
          }));
          break;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo, selectedMedia.kind, videoDurationSec]);

  // Export builders & handlers
  const buildOverlayConfig = useCallback(
    (includeBoxes: boolean): ExportOverlayConfig => {
      const dims = resolutionDimensions(prefs.exportResolution);
      return {
        profile: activeProfile,
        allTargetProfiles: activeTargetProfiles,
        width: dims.width,
        height: dims.height,
        showUiSimulation: prefs.showUiSimulation,
        visualMode: prefs.visualMode,
        showFeed45Guide: prefs.showFeed45Guide,
        showGrid34Guide: prefs.showGrid34Guide,
        showCenterAxis: prefs.showCenterAxis,
        showRuleOfThirds: prefs.showRuleOfThirds,
        showSplit5050: prefs.showSplit5050,
        showDeviceCrop: prefs.showDeviceCrop,
        showDangerHeatmap: prefs.showDangerHeatmap,
        placementBoxes: includeBoxes ? placementBoxes : [],
        collisionResults: includeBoxes ? collisionResults : {},
        personalization,
        customLabel: activeCustomFrame?.name,
        uiSkinMode: prefs.uiSkinMode,
        liveSkinData: prefs.liveSkinData,
        activeSubtitle,
        reframeMode: prefs.reframeMode,
        reframeColor: prefs.reframeColor,
        isRtlLayout: prefs.isRtlLayout,
      };
    },
    [
      activeCustomFrame?.name,
      activeProfile,
      activeSubtitle,
      activeTargetProfiles,
      collisionResults,
      personalization,
      placementBoxes,
      prefs,
    ],
  );

  // FrameSafe 4.0 Pro Handlers
  const handleAutoLiftSubtitles = useCallback(() => {
    if (subtitleCues.length === 0) return;
    const lifted = autoLiftSubtitleStyle(
      subtitleCues,
      subtitleStyle,
      activeTargetProfiles,
      collisionOptions,
    );
    setSubtitleStyle(lifted);
    showSnackbar(
      prefs.locale === 'tr'
        ? `Altyazılar güvenli alana alındı (%${Math.round(lifted.yBottomNorm * 100)}).`
        : `Lifted subtitles into safe zone (${Math.round(lifted.yBottomNorm * 100)}%).`,
    );
  }, [activeTargetProfiles, collisionOptions, prefs.locale, showSnackbar, subtitleCues, subtitleStyle]);

  const handleSeekVideoTo = useCallback((sec: number) => {
    const v = videoRef.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(videoDurationSec || Infinity, sec));
    v.currentTime = clamped;
    setCurrentVideoTimeSec(clamped);
  }, [videoDurationSec]);

  const handleRunTemporalScan = useCallback(async () => {
    if (selectedMedia.kind !== 'video' || isScanningTimeline) return;
    const dur = videoDurationSec || selectedMedia.duration || 0;
    if (dur <= 0) return;
    setIsScanningTimeline(true);
    setTimelineScanProgress(0);
    try {
      const report = await scanVideoTimeline(
        selectedMedia.url,
        dur,
        activeProfile,
        placementBoxes,
        prefs.fillViewport,
        12,
        (pct) => setTimelineScanProgress(pct),
      );
      setTemporalScanReport(report);
      showSnackbar(
        prefs.locale === 'tr'
          ? `Zaman çizelgesi tarandı: ${report.riskFrameCount} riskli kare.`
          : `Timeline scanned: ${report.riskFrameCount} risk frame(s).`,
      );
    } catch {
      showSnackbar(strings.errorFrameCapture);
    } finally {
      setIsScanningTimeline(false);
    }
  }, [
    activeProfile,
    isScanningTimeline,
    placementBoxes,
    prefs.fillViewport,
    prefs.locale,
    selectedMedia,
    showSnackbar,
    strings.errorFrameCapture,
    videoDurationSec,
  ]);

  const handleFillAuditWithRiskFrames = useCallback(() => {
    if (!temporalScanReport || temporalScanReport.topRiskTimestampsSec.length === 0) return;
    const top4 = [...temporalScanReport.topRiskTimestampsSec.slice(0, 4)];
    while (top4.length < 4) {
      top4.push(auditTimestampsSec[top4.length] ?? 0);
    }
    setHasUserEditedAuditTs(true);
    setAuditTimestampsSec(top4.map((t) => Number(t.toFixed(1))));
    setExportStudioSection('audit');
  }, [auditTimestampsSec, temporalScanReport]);

  const handleRunBatchAudit = useCallback(
    async (files: File[]) => {
      if (files.length === 0 || isAuditingBatch) return;
      setIsAuditingBatch(true);
      setBatchProgress({ completed: 0, total: files.length });
      try {
        await auditMediaFilesBatch(files, activeProfile, (item, completed, total) => {
          setBatchProgress({ completed, total });
          setBatchItems((prev) => [...prev, item]);
        });
      } finally {
        setIsAuditingBatch(false);
        setBatchProgress(null);
      }
    },
    [activeProfile, isAuditingBatch],
  );

  const handleExportNleAfterEffects = useCallback(() => {
    const dims = resolutionDimensions(prefs.exportResolution);
    const jsx = generateAfterEffectsJsx(activeProfile, placementBoxes, {
      width: dims.width,
      height: dims.height,
      brandName: personalization.watermarkText || 'FrameSafe',
      platformLabel: activeProfile.name ?? strings.platformFull[activeProfile.mode],
    });
    triggerFileDownload(
      new Blob([jsx], { type: 'text/javascript;charset=utf-8' }),
      `framesafe_${activeProfile.slug}_${dims.width}x${dims.height}.jsx`,
    );
    showSnackbar('After Effects .jsx downloaded.');
  }, [activeProfile, personalization.watermarkText, placementBoxes, prefs.exportResolution, showSnackbar, strings]);

  const handleExportNleDaVinci = useCallback(() => {
    const dims = resolutionDimensions(prefs.exportResolution);
    const macro = generateDaVinciFusionMacro(activeProfile, {
      width: dims.width,
      height: dims.height,
      platformLabel: activeProfile.name ?? strings.platformFull[activeProfile.mode],
    });
    triggerFileDownload(
      new Blob([macro], { type: 'text/plain;charset=utf-8' }),
      `framesafe_${activeProfile.slug}_${dims.width}x${dims.height}.setting`,
    );
    showSnackbar('DaVinci Resolve .setting downloaded.');
  }, [activeProfile, prefs.exportResolution, showSnackbar, strings]);

  const handleExportNlePremiereXml = useCallback(() => {
    const dims = resolutionDimensions(prefs.exportResolution);
    const markers: Array<{ timeSec: number; name: string; comment: string; color?: string }> = [];
    if (temporalScanReport) {
      for (const f of temporalScanReport.frames) {
        if (f.level !== 'safe') {
          markers.push({
            timeSec: f.timeSec,
            name: `Risk ${f.riskScore}/100 (${f.spill.hotZone})`,
            comment: `Danger spill top=${f.spill.topSpill} bottom=${f.spill.bottomSpill} right=${f.spill.rightSpill}`,
            color: f.level === 'risk' ? 'red' : 'yellow',
          });
        }
      }
    }
    for (const a of subtitleScanReport.cueAudits) {
      if (!a.isSafeEverywhere) {
        markers.push({
          timeSec: a.cue.startSec,
          name: `Subtitle Collision`,
          comment: `${a.cue.text} (${a.collidingPlatforms.join(', ')})`,
          color: 'red',
        });
      }
    }
    const xml = generatePremiereMarkerXml(activeProfile, markers, {
      fps: 30,
      width: dims.width,
      height: dims.height,
      platformLabel: activeProfile.name ?? strings.platformFull[activeProfile.mode],
    });
    triggerFileDownload(
      new Blob([xml], { type: 'application/xml;charset=utf-8' }),
      `framesafe_${activeProfile.slug}_markers.xml`,
    );
    showSnackbar('Premiere Pro .xml downloaded.');
  }, [activeProfile, prefs.exportResolution, showSnackbar, strings, subtitleScanReport.cueAudits, temporalScanReport]);

  const handleExportNleFigmaJson = useCallback(() => {
    const dims = resolutionDimensions(prefs.exportResolution);
    const json = generateFigmaDesignTokensJson(activeProfile, placementBoxes, personalization, {
      width: dims.width,
      height: dims.height,
    });
    triggerFileDownload(
      new Blob([json], { type: 'application/json;charset=utf-8' }),
      `framesafe_${activeProfile.slug}_figma_tokens.json`,
    );
    showSnackbar('Figma Design Tokens .json downloaded.');
  }, [activeProfile, personalization, placementBoxes, prefs.exportResolution, showSnackbar]);

  const handleExportBurnedInVideo = useCallback(async () => {
    if (selectedMedia.kind !== 'video' || !videoRef.current || isExportingVideo) return;
    const abort = new AbortController();
    videoAbortRef.current = abort;
    setIsExportingVideo(true);
    setVideoExportProgress(0);
    try {
      const result = await exportBurnedInReviewVideo({
        videoElement: videoRef.current,
        config: buildOverlayConfig(true),
        strings,
        subtitleCues,
        subtitleStyle,
        onProgress: (pct) => setVideoExportProgress(pct),
        signal: abort.signal,
      });
      setExportStudioSection(null);
      triggerPngDownload(result);
      window.setTimeout(() => URL.revokeObjectURL(result.objectUrl), 60_000);
      showSnackbar(
        prefs.locale === 'tr' ? 'Kılavuzlu onay videosu indirildi.' : 'Burned-in review video downloaded.',
      );
    } catch (err) {
      if (abort.signal.aborted) {
        showSnackbar(prefs.locale === 'tr' ? 'Video dışa aktarım iptal edildi.' : 'Video export cancelled.');
      } else {
        showSnackbar(err instanceof Error ? err.message : strings.errorExportFailed);
      }
    } finally {
      videoAbortRef.current = null;
      setIsExportingVideo(false);
      setVideoExportProgress(null);
    }
  }, [buildOverlayConfig, isExportingVideo, prefs.locale, selectedMedia.kind, showSnackbar, strings, subtitleCues, subtitleStyle]);

  const handleCancelVideoExport = useCallback(() => {
    videoAbortRef.current?.abort();
  }, []);

  const buildExportSource = useCallback(
    (isTemplate: boolean): ExportSource => {
      if (isTemplate) return { kind: 'transparent' };
      if (selectedMedia.kind === 'sample') return { kind: 'sample' };
      if (selectedMedia.kind === 'image') {
        return { kind: 'image', url: selectedMedia.url, fillViewport: prefs.fillViewport };
      }
      return {
        kind: 'video',
        videoElement: videoRef.current,
        fillViewport: prefs.fillViewport,
      };
    },
    [prefs.fillViewport, selectedMedia],
  );

  const finishExport = useCallback(
    (result: ExportResult) => {
      if (exportResult) {
        URL.revokeObjectURL(exportResult.objectUrl);
      }
      setExportResult(result);
      setExportStudioSection(null);
      triggerPngDownload(result);
    },
    [exportResult],
  );

  const runAsyncExport = useCallback(
    async (task: () => Promise<ExportResult>) => {
      if (isExporting) return;
      setIsExporting(true);
      try {
        const result = await task();
        finishExport(result);
      } catch (err) {
        if (err instanceof FrameCaptureError) {
          showSnackbar(strings.errorFrameCapture);
        } else {
          showSnackbar(strings.errorExportFailed);
        }
      } finally {
        setIsExporting(false);
      }
    },
    [finishExport, isExporting, showSnackbar, strings.errorExportFailed, strings.errorFrameCapture],
  );

  const handleShareExport = async () => {
    if (!exportResult) return;
    try {
      const file = new File([exportResult.blob], exportResult.fileName, {
        type: exportResult.mimeType,
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: strings.exportShareChooser, files: [file] });
      } else {
        triggerPngDownload(exportResult);
      }
    } catch (err) {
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

  const hasRegistryUpdate = syncResult?.status === 'update_available';

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0B0C0E] text-[#F4F6F9]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Studio Header Bar */}
      <header className="flex shrink-0 items-center justify-between border-b border-[#2D323E]/70 bg-[#0B0C0E]/95 px-3 py-2 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="h-3 w-3 shrink-0 rounded-[4px]"
            style={{ backgroundColor: personalization.safeAccentColor }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[15px] font-bold tracking-tight text-[#F4F6F9] sm:text-[16px]">
                {strings.appName}
              </span>
              <span className="hidden rounded-md border border-[#2D323E] bg-[#1A1D23] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#9BA3B0] sm:inline">
                4.0
              </span>
              <span
                className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider ${
                  isStandaloneApp
                    ? 'border-[#00E5B0]/50 bg-[#00E5B0]/14 text-[#00E5B0]'
                    : 'border-[#7DD3FC]/50 bg-[#7DD3FC]/14 text-[#7DD3FC]'
                }`}
              >
                {isStandaloneApp ? 'APP' : 'WEB'}
              </span>
            </div>
            <div
              className="truncate font-mono text-[10px] tracking-wider"
              style={{ color: personalization.safeAccentColor }}
            >
              {sceneBadge}
              {personalization.watermarkText && personalization.watermarkText !== 'FRAMESAFE'
                ? ` • ${personalization.watermarkText}`
                : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isStandaloneApp && deferredInstallPrompt && (
            <button
              type="button"
              onClick={handleInstallPwa}
              title={prefs.locale === 'tr' ? 'Uygulama Olarak Yükle' : 'Install as App'}
              aria-label={prefs.locale === 'tr' ? 'Uygulama Olarak Yükle' : 'Install as App'}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#00E5B0]/50 bg-[#00E5B0]/14 px-2.5 text-[11px] font-semibold text-[#00E5B0] hover:bg-[#00E5B0]/22 transition-colors cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">
                {prefs.locale === 'tr' ? 'Yükle' : 'Install'}
              </span>
              <Download className="h-3.5 w-3.5 shrink-0 md:hidden" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setSyncModalTab('sync')}
            title={strings.syncModalTitle}
            className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer sm:flex ${
              hasRegistryUpdate
                ? 'border-[#FFB703]/60 bg-[#FFB703]/14 text-[#FFB703]'
                : 'border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:border-[#3E4556] hover:text-[#F4F6F9]'
            }`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCheckingSync ? 'animate-spin' : ''}`} />
            <span>v{registry.registryVersion}</span>
            {hasRegistryUpdate && (
              <span className="h-1.5 w-1.5 rounded-full bg-[#FFB703]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSyncModalTab('calibrator')}
            title={strings.syncTabCalibrator}
            className="hidden items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#14161A] px-2.5 py-1.5 text-[12px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer md:flex"
          >
            <ScanLine className="h-3.5 w-3.5" style={{ color: personalization.safeAccentColor }} />
            <span>{strings.frameCalibrateShortcut}</span>
          </button>

          {selectedMedia.kind !== 'sample' && (
            <button
              type="button"
              onClick={handleUseSample}
              className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-[12px] font-semibold hover:bg-[#1A1D23] transition-colors cursor-pointer"
              style={{ color: personalization.safeAccentColor }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{strings.actionUseSample}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={strings.cdPickMedia}
            className="flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#22262F] px-2.5 py-1.5 text-[12px] font-semibold text-[#F4F6F9] hover:border-[#3E4556] transition-colors cursor-pointer sm:px-3 sm:py-2 sm:text-[13px]"
          >
            <ImagePlus
              className="h-4 w-4 shrink-0"
              style={{ color: personalization.safeAccentColor }}
            />
            <span className="hidden xs:inline sm:inline">{strings.actionPickMedia}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPersonalizationSheet(true)}
            aria-label={strings.personalizationTitle}
            title={strings.personalizationTitle}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2D323E] bg-[#14161A] text-[#9BA3B0] hover:border-[#3E4556] hover:text-[#F4F6F9] transition-colors cursor-pointer"
          >
            <Palette className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Adaptive Workspace */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 min-h-0 flex-col gap-2 px-2.5 pb-2.5 pt-2 md:flex-row md:items-stretch md:gap-4 md:px-4 md:pb-4 lg:gap-5 lg:px-5">
        <section className="flex flex-1 min-h-0 w-full items-center justify-center md:h-full md:flex-[1.08]">
          <VideoPreviewStage
            selectedMedia={selectedMedia}
            profile={activeProfile}
            allTargetProfiles={activeTargetProfiles}
            viewMode={prefs.viewMode}
            onChangeViewMode={(viewMode: StudioViewMode) =>
              setPrefs((prev) => ({ ...prev, viewMode }))
            }
            onSelectPlatformFromMatrix={(mode) => {
              setPrefs((prev) => ({
                ...prev,
                activePlatform: mode,
                viewMode: 'single',
                showDangerHeatmap: false,
              }));
            }}
            showUiSimulation={prefs.showUiSimulation}
            visualMode={prefs.visualMode}
            showFeed45Guide={prefs.showFeed45Guide}
            showGrid34Guide={prefs.showGrid34Guide}
            showCenterAxis={prefs.showCenterAxis}
            showRuleOfThirds={prefs.showRuleOfThirds}
            showSplit5050={prefs.showSplit5050}
            showDeviceCrop={prefs.showDeviceCrop}
            showDangerHeatmap={prefs.showDangerHeatmap}
            showWipeSlider={prefs.showWipeSlider}
            wipeFraction={prefs.wipeFraction}
            onWipeFractionChanged={(wipeFraction) =>
              setPrefs((prev) => ({ ...prev, wipeFraction }))
            }
            isBeforeAfterPeekActive={isBeforeAfterPeekActive}
            onToggleBeforeAfterPeek={() => setIsBeforeAfterPeekActive((c) => !c)}
            fillViewport={prefs.fillViewport}
            personalization={personalization}
            isFrameEditMode={isFrameEditMode}
            selectedChromeId={selectedChromeId}
            onSelectChromeElement={setSelectedChromeId}
            onUpdateSafeRect={handleUpdateSafeRect}
            onUpdateChromeRect={handleUpdateChromeRect}
            placementBoxes={placementBoxes}
            selectedBoxId={selectedBoxId}
            collisionResults={collisionResults}
            multiPlatformMatrix={multiPlatformMatrix}
            collisionOptions={collisionOptions}
            onSelectBox={setSelectedBoxId}
            onUpdateBoxRect={handleUpdateBoxRect}
            onUpdateBoxText={handleUpdateBoxText}
            onAutoFixBox={handleAutoFixBox}
            videoRef={videoRef}
            onVideoProgress={handleVideoProgress}
            onHook3sChecked={() => setHasCheckedHook3s(true)}
            strings={strings}
            onMediaLoadError={handleMediaLoadError}
            onDropFile={handleFileSelected}
            uiSkinMode={prefs.uiSkinMode}
            onToggleUiSkinMode={() =>
              setPrefs((prev) => ({
                ...prev,
                uiSkinMode: prev.uiSkinMode === 'realistic' ? 'wireframe' : 'realistic',
              }))
            }
            liveSkinData={prefs.liveSkinData}
            deviceVariant={prefs.deviceVariant}
            isRtlLayout={prefs.isRtlLayout}
            onToggleRtlLayout={() =>
              setPrefs((prev) => ({ ...prev, isRtlLayout: !prev.isRtlLayout }))
            }
            reframeMode={prefs.reframeMode}
            reframeColor={prefs.reframeColor}
            activeSubtitle={activeSubtitle}
            subtitleCollisionTimesSec={subtitleCollisionTimesSec}
            temporalScanReport={temporalScanReport}
            audioAnalysis={audioAnalysis}
            onSeekVideoTo={handleSeekVideoTo}
          />
        </section>

        <section className="flex max-h-[46dvh] shrink-0 flex-col min-h-0 md:h-full md:max-h-full md:flex-[0.92] md:min-w-[390px] md:max-w-[520px]">
          <StudioControlPanel
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            selectedMedia={selectedMedia}
            activePlatform={prefs.activePlatform}
            activeProfile={activeProfile}
            effectiveProfiles={effectiveProfiles}
            activeCustomFrameId={prefs.activeCustomFrameId}
            customFrames={prefs.customFrames}
            hasPlatformOverride={hasPlatformOverride}
            isFrameEditMode={isFrameEditMode}
            selectedChromeId={selectedChromeId}
            onToggleFrameEditMode={() => setIsFrameEditMode((c) => !c)}
            onUpdateSafeRect={handleUpdateSafeRect}
            onUpdateRightColumnTop={handleUpdateRightColumnTop}
            onSelectChromeElement={setSelectedChromeId}
            onToggleChromeVisibility={handleToggleChromeVisibility}
            onAddChromeElement={handleAddChromeElement}
            onDeleteChromeElement={handleDeleteChromeElement}
            onAutoFitSafeRectToChrome={handleAutoFitSafeRectToChrome}
            onResetPlatformOverride={handleResetPlatformOverride}
            onSaveAsCustomFrame={handleSaveAsCustomFrame}
            onSelectCustomFrame={handleSelectCustomFrame}
            onDeleteCustomFrame={handleDeleteCustomFrame}
            onShareActiveFrame={handleShareActiveFrame}
            onExportFramesJson={handleExportFramesJson}
            onImportFramesJson={handleImportFramesJson}
            onOpenCalibratorModal={() => setSyncModalTab('calibrator')}
            onOpenSyncModal={() => setSyncModalTab('sync')}
            registryVersion={registry.registryVersion}
            hasRegistryUpdate={hasRegistryUpdate}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            auditReport={auditReport}
            showUiSimulation={prefs.showUiSimulation}
            visualMode={prefs.visualMode}
            showFeed45Guide={prefs.showFeed45Guide}
            showGrid34Guide={prefs.showGrid34Guide}
            showCenterAxis={prefs.showCenterAxis}
            showRuleOfThirds={prefs.showRuleOfThirds}
            showSplit5050={prefs.showSplit5050}
            showDeviceCrop={prefs.showDeviceCrop}
            showDangerHeatmap={prefs.showDangerHeatmap}
            showWipeSlider={prefs.showWipeSlider}
            fillViewport={prefs.fillViewport}
            viewMode={prefs.viewMode}
            personalization={personalization}
            placementBoxes={placementBoxes}
            selectedBoxId={selectedBoxId}
            collisionResults={collisionResults}
            multiPlatformMatrix={multiPlatformMatrix}
            selectedBoxContrast={selectedBoxContrast}
            onPlatformSelected={(mode) => {
              setPrefs((prev) => ({
                ...prev,
                activePlatform: mode,
                showDangerHeatmap: false,
              }));
            }}
            onToggleUiSimulation={() =>
              setPrefs((prev) => ({ ...prev, showUiSimulation: !prev.showUiSimulation }))
            }
            onCycleVisualMode={() =>
              setPrefs((prev) => ({ ...prev, visualMode: nextVisualMode(prev.visualMode) }))
            }
            onToggleFeed45={() =>
              setPrefs((prev) => ({ ...prev, showFeed45Guide: !prev.showFeed45Guide }))
            }
            onToggleGrid34={() =>
              setPrefs((prev) => ({ ...prev, showGrid34Guide: !prev.showGrid34Guide }))
            }
            onToggleCenterAxis={() =>
              setPrefs((prev) => ({ ...prev, showCenterAxis: !prev.showCenterAxis }))
            }
            onToggleRuleOfThirds={() =>
              setPrefs((prev) => ({ ...prev, showRuleOfThirds: !prev.showRuleOfThirds }))
            }
            onToggleSplit5050={() =>
              setPrefs((prev) => ({ ...prev, showSplit5050: !prev.showSplit5050 }))
            }
            onToggleDeviceCrop={() =>
              setPrefs((prev) => ({ ...prev, showDeviceCrop: !prev.showDeviceCrop }))
            }
            onToggleDangerHeatmap={() =>
              setPrefs((prev) => ({ ...prev, showDangerHeatmap: !prev.showDangerHeatmap }))
            }
            onToggleWipeSlider={() =>
              setPrefs((prev) => ({ ...prev, showWipeSlider: !prev.showWipeSlider }))
            }
            onToggleFillViewport={() =>
              setPrefs((prev) => ({ ...prev, fillViewport: !prev.fillViewport }))
            }
            onChangeViewMode={(viewMode) =>
              setPrefs((prev) => ({ ...prev, viewMode }))
            }
            onTogglePlacementBox={handleTogglePlacementBox}
            onResetPlacementBoxes={handleResetPlacementBoxes}
            onAutoFixSelectedBox={() => {
              if (selectedBoxId) handleAutoFixBox(selectedBoxId);
            }}
            onCopyCoordinates={handleCopyCoordinates}
            onToggleBoxBackdrop={handleToggleBoxBackdrop}
            onUpdateBoxText={handleUpdateBoxText}
            onOpenExportStudio={setExportStudioSection}
            isExporting={isExporting}
            deviceVariant={prefs.deviceVariant}
            onChangeDeviceVariant={(deviceVariant) =>
              setPrefs((prev) => ({ ...prev, deviceVariant }))
            }
            isRtlLayout={prefs.isRtlLayout}
            onToggleRtlLayout={() =>
              setPrefs((prev) => ({ ...prev, isRtlLayout: !prev.isRtlLayout }))
            }
            uiSkinMode={prefs.uiSkinMode}
            onToggleUiSkinMode={() =>
              setPrefs((prev) => ({
                ...prev,
                uiSkinMode: prev.uiSkinMode === 'realistic' ? 'wireframe' : 'realistic',
              }))
            }
            liveSkinData={prefs.liveSkinData}
            onChangeLiveSkinData={(liveSkinData) =>
              setPrefs((prev) => ({ ...prev, liveSkinData }))
            }
            reframeMode={prefs.reframeMode}
            onChangeReframeMode={(reframeMode) =>
              setPrefs((prev) => ({ ...prev, reframeMode }))
            }
            reframeColor={prefs.reframeColor}
            onChangeReframeColor={(reframeColor) =>
              setPrefs((prev) => ({ ...prev, reframeColor }))
            }
            subtitleCueCount={subtitleCues.length}
            subtitleCollisionCount={subtitleScanReport.collidingCueCount}
            onOpenSubtitleLab={() => setShowSubtitleLab(true)}
            temporalScanReport={temporalScanReport}
            isScanningTimeline={isScanningTimeline}
            timelineScanProgress={timelineScanProgress}
            onRunTemporalScan={handleRunTemporalScan}
            onFillAuditWithRiskFrames={handleFillAuditWithRiskFrames}
            onOpenProfileGrid={() => setShowProfileGrid(true)}
            onOpenTeleprompter={() => setShowTeleprompter(true)}
            onOpenBatchAudit={() => setShowBatchAudit(true)}
            strings={strings}
          />
        </section>
      </main>

      <Suspense fallback={null}>
        {/* Auto-Sync & Screenshot Auto-Calibrator Modal */}
        {syncModalTab && (
          <AutoSyncAndCalibratorModal
            initialTab={syncModalTab}
            registry={registry}
            syncResult={syncResult}
            isCheckingSync={isCheckingSync}
            autoSyncEnabled={prefs.autoSyncEnabled}
            remoteRegistryUrl={prefs.remoteRegistryUrl}
            activePlatform={prefs.activePlatform}
            activePlatformLabel={
              activeProfile.name ?? strings.platformShort[activeProfile.mode]
            }
            activeProfile={rawActiveProfile}
            onToggleAutoSync={() =>
              setPrefs((prev) => ({ ...prev, autoSyncEnabled: !prev.autoSyncEnabled }))
            }
            onChangeRemoteUrl={(remoteRegistryUrl) =>
              setPrefs((prev) => ({ ...prev, remoteRegistryUrl }))
            }
            onCheckUpdates={() => runSyncCheck(false)}
            onApplyRemoteUpdate={handleApplyRemoteUpdate}
            onApplyCalibratedOverride={handleApplyCalibratedOverride}
            onSaveCalibratedAsPreset={handleSaveCalibratedAsPreset}
            onDismiss={() => setSyncModalTab(null)}
            strings={strings}
          />
        )}

        {/* Personalization & Brand Kits Sheet */}
        {showPersonalizationSheet && (
          <PersonalizationSheet
            personalization={personalization}
            locale={prefs.locale}
            customFrames={prefs.customFrames}
            activeCustomFrameId={prefs.activeCustomFrameId}
            onChangePersonalization={setPersonalization}
            onResetPersonalization={() => {
              setPersonalization(resetPersonalization());
              showSnackbar(
                prefs.locale === 'tr' ? 'Görünüm varsayılana sıfırlandı.' : 'Reset appearance to defaults.',
              );
            }}
            onChangeLocale={(locale: AppLocale) =>
              setPrefs((prev) => ({ ...prev, locale }))
            }
            onApplyBrandKit={handleApplyBrandKit}
            onSaveBrandKit={handleSaveBrandKit}
            onDeleteBrandKit={handleDeleteBrandKit}
            isStandaloneApp={isStandaloneApp}
            canInstallPwa={Boolean(deferredInstallPrompt)}
            onInstallPwa={handleInstallPwa}
            onDismiss={() => setShowPersonalizationSheet(false)}
            strings={strings}
          />
        )}

        {/* Unified Export Studio Modal */}
        {exportStudioSection && (
          <ExportStudioModal
            initialSection={exportStudioSection}
            activePlatform={prefs.activePlatform}
            activeProfile={activeProfile}
            allTargetProfiles={activeTargetProfiles}
            selectedMedia={selectedMedia}
            auditTimestampsSec={auditTimestampsSec}
            currentVideoTimeSec={currentVideoTimeSec}
            auditReport={auditReport}
            isExporting={isExporting}
            exportResolution={prefs.exportResolution}
            onChangeExportResolution={(exportResolution) =>
              setPrefs((prev) => ({ ...prev, exportResolution }))
            }
            onSetAuditTimestampToCurrent={(idx) => {
              setHasUserEditedAuditTs(true);
              setAuditTimestampsSec((prev) =>
                prev.map((t, i) => (i === idx ? Number(currentVideoTimeSec.toFixed(1)) : t)),
              );
            }}
            onChangeAuditTimestamp={(idx, sec) => {
              setHasUserEditedAuditTs(true);
              setAuditTimestampsSec((prev) =>
                prev.map((t, i) => (i === idx ? Math.max(0, sec) : t)),
              );
            }}
            onExportRasterTemplate={(format: ExportImageFormat) =>
              runAsyncExport(() =>
                exportRasterTemplate(
                  buildExportSource(true),
                  buildOverlayConfig(false),
                  strings,
                  { format },
                ),
              )
            }
            onExportSvgTemplate={() => {
              const result = exportSvgTemplate(buildOverlayConfig(false), strings);
              finishExport(result);
            }}
            onExportMarkedFrame={(format, opts) =>
              runAsyncExport(() =>
                exportRasterTemplate(
                  buildExportSource(false),
                  buildOverlayConfig(opts.includeBoxes),
                  strings,
                  { format, beforeAfterSplit: opts.beforeAfterSplit },
                ),
              )
            }
            onExportAuditSheet={() =>
              runAsyncExport(() =>
                exportAuditContactSheet(
                  buildExportSource(false),
                  buildOverlayConfig(true),
                  activeTargetProfiles,
                  auditTimestampsSec,
                  strings,
                  auditReport.score,
                ),
              )
            }
            onExportZipBundle={(includeSvg, includeNleScripts) =>
              runAsyncExport(() => {
                const dims = resolutionDimensions(prefs.exportResolution);
                return exportAllPlatformsZipBundle(
                  activeTargetProfiles,
                  buildOverlayConfig(false),
                  strings,
                  {
                    includeSvg,
                    includeNleScripts,
                    width: dims.width,
                    height: dims.height,
                  },
                );
              })
            }
            onExportNleAfterEffects={handleExportNleAfterEffects}
            onExportNleDaVinci={handleExportNleDaVinci}
            onExportNlePremiereXml={handleExportNlePremiereXml}
            onExportNleFigmaJson={handleExportNleFigmaJson}
            onExportBurnedInVideo={handleExportBurnedInVideo}
            onCancelVideoExport={handleCancelVideoExport}
            videoExportProgress={videoExportProgress}
            isExportingVideo={isExportingVideo}
            hasRiskMarkers={Boolean(
              (temporalScanReport && temporalScanReport.riskFrameCount > 0) ||
                subtitleCollisionTimesSec.length > 0,
            )}
            onCopyCoordinates={handleCopyCoordinates}
            onShareFrameUrl={handleShareActiveFrame}
            onExportFramesJson={handleExportFramesJson}
            onDismiss={() => setExportStudioSection(null)}
            strings={strings}
          />
        )}

        {/* FrameSafe 4.0 Pro Modals */}
        {showSubtitleLab && (
          <SubtitleLabModal
            cues={subtitleCues}
            styleConfig={subtitleStyle}
            scanReport={subtitleScanReport}
            targetProfiles={activeTargetProfiles}
            locale={prefs.locale}
            currentVideoTimeSec={currentVideoTimeSec}
            isVideo={selectedMedia.kind === 'video'}
            onChangeCues={setSubtitleCues}
            onChangeStyle={setSubtitleStyle}
            onAutoLift={handleAutoLiftSubtitles}
            onJumpToTimestamp={handleSeekVideoTo}
            onDismiss={() => setShowSubtitleLab(false)}
            strings={strings}
          />
        )}

        {showBatchAudit && (
          <BatchAuditModal
            items={batchItems}
            activeProfile={activeProfile}
            activePlatformLabel={activeProfile.name ?? strings.platformFull[activeProfile.mode]}
            brandName={personalization.watermarkText || 'FrameSafe'}
            isAuditing={isAuditingBatch}
            progress={batchProgress}
            onRunBatchAudit={handleRunBatchAudit}
            onClearItems={() => setBatchItems([])}
            onLoadFileOnStage={(file) => {
              handleFileSelected(file);
              setShowBatchAudit(false);
            }}
            onDismiss={() => setShowBatchAudit(false)}
            strings={strings}
          />
        )}

        {showProfileGrid && (
          <ProfileGridPreviewModal
            selectedMedia={selectedMedia}
            liveSkinData={prefs.liveSkinData}
            accentColor={personalization.safeAccentColor}
            onDismiss={() => setShowProfileGrid(false)}
            strings={strings}
          />
        )}

        {showTeleprompter && (
          <TeleprompterModal
            activeProfile={activeProfile}
            locale={prefs.locale}
            accentColor={personalization.safeAccentColor}
            onDismiss={() => setShowTeleprompter(false)}
            strings={strings}
          />
        )}
      </Suspense>

      {/* Export Success Dialog */}
      {exportResult && (
        <ExportSuccessDialog
          result={exportResult}
          strings={strings}
          onDownloadAgain={() => triggerPngDownload(exportResult)}
          onShare={handleShareExport}
          onDismiss={() => {
            URL.revokeObjectURL(exportResult.objectUrl);
            setExportResult(null);
          }}
        />
      )}

      {/* Snackbar Toast */}
      {snackbarMessage && (
        <div
          role="status"
          aria-live="polite"
          className="snackbar-enter fixed bottom-4 left-1/2 z-50 rounded-xl border border-[#2D323E] bg-[#22262F] px-4 py-2.5 text-[13px] font-medium text-[#F4F6F9] shadow-2xl"
        >
          {snackbarMessage}
        </div>
      )}
    </div>
  );
}

export default App;
