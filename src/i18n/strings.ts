import type { AuditCheckId } from '../model/prePublishAudit';
import {
  OverlayVisualMode,
  PlatformMode,
  type DeviceVariant,
  type ReframeBackdropMode,
} from '../model/safeZoneProfiles';

export type AppLocale = 'en' | 'tr';

export interface AppStrings {
  appName: string;
  appTagline: string;
  actionPickMedia: string;
  actionUseSample: string;
  actionPrivacySettings: string;
  actionClose: string;
  actionShare: string;
  actionDownload: string;
  actionDismiss: string;
  actionCancel: string;
  actionSave: string;
  actionDelete: string;
  actionReset: string;
  actionCopy: string;
  actionApply: string;
  cdPickMedia: string;
  cdPrivacySettings: string;
  cdSamplePreview: string;
  cdSelectedImage: string;
  cdPlayVideo: string;
  cdPauseVideo: string;
  cdMuteVideo: string;
  cdUnmuteVideo: string;
  cdJumpStart: string;
  platformShort: Record<PlatformMode, string>;
  platformFull: Record<PlatformMode, string>;
  platformTips: Record<PlatformMode, string>;
  badgeSampleScene: string;
  badgeImageScene: string;
  badgeVideoScene: string;
  badgeCustomized: string;
  badgeVerified: string;
  badgeEstimated: string;
  badgeSafe: string;
  badgeCollision: string;
  labelSafeZoneBox: (w: number, h: number) => string;
  labelCommonSafeZone: (w: number, h: number) => string;
  labelFeed45: string;
  labelGrid34: string;
  labelHook3s: string;
  labelSponsoredCta: string;
  labelCanvasWatermark: (platformName: string) => string;
  sectionPlatforms: string;
  sectionGuides: string;
  sectionExport: string;
  // Studio 3.0 tabs
  tabPlatforms: string;
  tabFrameEdit: string;
  tabGuides: string;
  tabLayout: string;
  tabExport: string;
  // Header & undo/redo & sync status
  actionUndo: string;
  actionRedo: string;
  labelReadinessScore: string;
  labelUpdateAvailable: string;
  labelRegistryPrefix: string;
  labelAllSafeDynamic: (count: number) => string;
  labelNewFrame: string;
  labelCustomFrames: string;
  labelNoCustomFrames: string;
  labelVerifiedDate: (date: string) => string;
  // Guides
  toggleUiChrome: string;
  toggleFeed45: string;
  toggleGrid34: string;
  toggleCenterAxis: string;
  toggleRuleOfThirds: string;
  toggleSplit5050: string;
  toggleDeviceCrop: string;
  toggleDangerHeatmap: string;
  toggleWipeSlider: string;
  toggleMatrixView: string;
  visualModeLabel: Record<OverlayVisualMode, string>;
  toggleFitFill: string;
  toggleFitContain: string;
  // Frame customizer
  frameEditStageToggle: string;
  frameEditStageHint: string;
  frameMarginTop: string;
  frameMarginBottom: string;
  frameMarginLeft: string;
  frameMarginRight: string;
  frameRightRailTop: string;
  frameSafeDimensions: string;
  frameChromeTitle: string;
  frameChromeEmpty: string;
  frameChromeAddAction: string;
  frameChromeAddCta: string;
  frameChromeAddCaption: string;
  frameChromeAddTopPill: string;
  frameAutoFitChrome: string;
  frameResetOfficial: string;
  frameSaveAsCustom: string;
  frameCustomNamePlaceholder: string;
  frameCalibrateShortcut: string;
  frameCopyShareLink: string;
  frameExportJson: string;
  frameImportJson: string;
  // Layout & Placement Lab
  layoutAddHook: string;
  layoutAddCaption: string;
  layoutAddLogo: string;
  layoutAddCustomText: string;
  layoutResetBoxes: string;
  layoutSelectBoxHint: string;
  layoutBoxTextPlaceholder: string;
  layoutToggleBackdrop: string;
  layoutAutoFixSafe: string;
  layoutPixelHudTitle: string;
  layoutCopyCoordsTitle: string;
  layoutCoordCapcut: string;
  layoutCoordPremiere: string;
  layoutCoordAfterEffects: string;
  layoutCoordCss: string;
  layoutWcagTitle: string;
  layoutWcagBusyWarning: string;
  layoutWcagExcellent: string;
  layoutWcagGoodShadow: string;
  layoutWcagPoor: string;
  layoutMultiPlatformMatrix: string;
  layoutHitsLabel: (count: number) => string;
  // Auto-Sync & Calibrator modal
  syncModalTitle: string;
  syncTabFeed: string;
  syncTabCalibrator: string;
  syncCurrentVersion: string;
  syncUpdatedAt: string;
  syncVerifiedCount: string;
  syncAutoSyncToggle: string;
  syncFeedUrlLabel: string;
  syncResetOfficialUrl: string;
  syncCheckButton: string;
  syncChecking: string;
  syncStatusUpToDate: string;
  syncStatusUpdateAvailable: (ver: string) => string;
  syncStatusError: string;
  syncDiffTableTitle: string;
  syncDiffPlatformCol: string;
  syncDiffTopCol: string;
  syncDiffBottomCol: string;
  syncDiffLeftCol: string;
  syncDiffRightCol: string;
  syncChangelogTitle: string;
  syncApplyUpdateCta: string;
  calModePair: string;
  calModeSingle: string;
  calDropShotA: string;
  calDropShotB: string;
  calPickHint: string;
  calRunButton: string;
  calRunning: string;
  calConfidenceLabel: (pct: number) => string;
  calDetectedChromeCount: (count: number) => string;
  calFineTuneTitle: string;
  calApplyToPlatform: (label: string) => string;
  calSaveNewPreset: string;
  calPresetNamePlaceholder: string;
  calPreviewEmpty: string;
  calErrorDecode: string;
  // Personalization & Brand Kits sheet
  personalizationTitle: string;
  persSafeAccentTitle: string;
  persDangerTintTitle: string;
  persDangerOpacityTitle: string;
  persPatternTitle: string;
  persPatternSolid: string;
  persPatternHatch: string;
  persBracketTitle: string;
  persBracketViewfinder: string;
  persBracketFull: string;
  persBracketCorners: string;
  persBracketCrosshair: string;
  persThicknessTitle: string;
  persThicknessThin: string;
  persThicknessStandard: string;
  persThicknessBold: string;
  persUnitsTitle: string;
  persUnitsPx: string;
  persUnitsPct: string;
  persUnitsBoth: string;
  persWatermarkTitle: string;
  persWatermarkPlaceholder: string;
  persTargetsTitle: string;
  persTargetsMinNote: string;
  persBrandKitsTitle: string;
  persBrandKitPlaceholder: string;
  persBrandKitEmpty: string;
  persResetButton: string;
  // Export & Audit
  exportTransparentPngTitle: string;
  exportTransparentPngSubtitle: string;
  exportMarkedFrameTitle: string;
  exportMarkedFrameSubtitle: string;
  exportAuditSheetTitle: string;
  exportAuditSheetSubtitle: string;
  exportZipPackTitle: string;
  exportZipPackSubtitle: string;
  exportCoordsRowTitle: string;
  exportCoordsRowSubtitle: string;
  exportInProgress: string;
  exportSuccessTitle: string;
  exportShareChooser: string;
  exportStudioTitle: string;
  exportSecTemplate: string;
  exportSecFrame: string;
  exportSecAudit: string;
  exportSecZip: string;
  exportSecCoords: string;
  exportTemplatePngDesc: string;
  exportTemplateWebpDesc: string;
  exportTemplateSvgDesc: string;
  exportFrameBeforeAfter: string;
  exportFrameIncludeBoxes: string;
  exportFrameFormatLabel: string;
  exportFrameDownloadCta: (fmt: string) => string;
  exportAuditVideoSlotsLabel: string;
  exportAuditPlatformsLabel: string;
  exportAuditUseCurrent: string;
  exportAuditDownloadCta: string;
  exportZipIncludeSvg: string;
  exportZipProfilesLabel: (count: number) => string;
  exportZipDownloadCta: string;
  exportCoordsDescription: string;
  exportShareFrameDesc: string;
  exportJsonDesc: string;
  // Audit checks
  auditChecklistTitle: string;
  auditCheckLabels: Record<AuditCheckId, string>;
  // Settings / Privacy
  settingsSheetTitle: string;
  settingsLanguageTitle: string;
  settingsLanguageSubtitle: string;
  settingsOfflineTitle: string;
  settingsOfflineSubtitle: string;
  settingsExportSpecTitle: string;
  settingsExportSpecSubtitle: string;
  // Errors
  errorMediaLoad: string;
  errorVideoPlayback: string;
  errorFrameCapture: string;
  errorExportFailed: string;
  errorShareFailed: string;
  // Stage & overlay labels
  viewSingle: string;
  viewMatrix: string;
  labelBefore: string;
  labelAfter: string;
  badgeEditFrame: string;
  actionEditText: string;
  actionSnapSafe: string;
  labelSafeShort: string;
  // FrameSafe 4.0: Platform filters, device variants, RTL & realistic UI skin
  platformFilterAll: (count: number) => string;
  platformFilterCore: string;
  platformFilterAds: string;
  platformFilterSocial: string;
  deviceVariantTitle: string;
  deviceVariantLabels: Record<DeviceVariant, string>;
  toggleRtlLayout: string;
  toggleRealUiSkin: string;
  toggleWireUiSkin: string;
  liveSkinHandleLabel: string;
  liveSkinCaptionLabel: string;
  liveSkinCtaLabel: string;
  // FrameSafe 4.0: Safe Auto-Reframe
  reframeTitle: string;
  reframeModes: Record<ReframeBackdropMode, string>;
  reframeColorLabel: string;
  // FrameSafe 4.0: Subtitle Lab
  subtitleLabTitle: string;
  subtitleLabOpenBtn: string;
  subtitleCueSummary: (total: number, colliding: number) => string;
  subtitleSafeBadge: string;
  subtitleAutoLiftCta: string;
  subtitleLoadSample: string;
  subtitleExportVtt: string;
  subtitleExportSrt: string;
  // FrameSafe 4.0: Temporal Scanner & Audio Waveform
  temporalScanTitle: string;
  temporalScanRunning: (pct: number) => string;
  temporalScanSummary: (riskCount: number, maxScore: number) => string;
  temporalScanFillAudit: string;
  temporalScanVideoOnly: string;
  audioIntroSilenceLabel: (sec: string) => string;
  audioHookEnergyLabel: (score: number) => string;
  audioWaveformTitle: string;
  // FrameSafe 4.0: Pro Tools & Modals
  proToolsTitle: string;
  proToolProfileGrid: string;
  proToolTeleprompter: string;
  proToolBatchAudit: string;
  batchAuditTitle: string;
  profileGridTitle: string;
  teleprompterTitle: string;
  // FrameSafe 4.0: Resolution, NLE Exports & Burned-In Review Video
  exportResolutionTitle: string;
  exportResHd: string;
  exportResUhd: string;
  exportSecNle: string;
  exportNleCardTitle: string;
  exportNleCardSubtitle: string;
  exportNleAeTitle: string;
  exportNleAeDesc: string;
  exportNleDaVinciTitle: string;
  exportNleDaVinciDesc: string;
  exportNlePremiereTitle: string;
  exportNlePremiereDesc: string;
  exportNleFigmaTitle: string;
  exportNleFigmaDesc: string;
  exportNleMarkersReady: string;
  exportZipIncludeNle: string;
  exportSecVideo: string;
  exportVideoCardTitle: string;
  exportVideoCardSubtitle: string;
  exportVideoDesc: string;
  exportVideoDownloadCta: string;
  exportVideoRendering: (pct: number) => string;
  exportVideoCancel: string;
  exportVideoRequiresVideo: string;
  // FrameSafe 4.0: Community Contribution
  contribCardTitle: string;
  contribPrivacyNote: string;
  contribCopyJsonBtn: string;
  contribCopiedBadge: string;
  contribGithubBtn: string;
  contribShowPreview: string;
  contribHidePreview: string;
}

const en: AppStrings = {
  appName: 'FrameSafe',
  appTagline: '9:16 Safe Zone Studio',
  actionPickMedia: 'Pick Media',
  actionUseSample: 'Sample',
  actionPrivacySettings: 'Personalization & Studio',
  actionClose: 'Close',
  actionShare: 'Share',
  actionDownload: 'Download',
  actionDismiss: 'Dismiss',
  actionCancel: 'Cancel',
  actionSave: 'Save',
  actionDelete: 'Delete',
  actionReset: 'Reset',
  actionCopy: 'Copy',
  actionApply: 'Apply',
  cdPickMedia: 'Pick a 9:16 photo or video',
  cdPrivacySettings: 'Open personalization and studio settings',
  cdSamplePreview: 'Built-in 9:16 creator studio sample preview',
  cdSelectedImage: 'Selected photo preview',
  cdPlayVideo: 'Play video',
  cdPauseVideo: 'Pause video',
  cdMuteVideo: 'Mute video',
  cdUnmuteVideo: 'Unmute video',
  cdJumpStart: 'Jump to first frame 00:00',
  platformShort: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TT Organic',
    [PlatformMode.TIKTOK_AD]: 'TT Paid Ad',
    [PlatformMode.TIKTOK_SHOP]: 'TT Shop',
    [PlatformMode.INSTAGRAM_REELS]: 'IG Reels',
    [PlatformMode.INSTAGRAM_REELS_AD]: 'IG Reels Ad',
    [PlatformMode.INSTAGRAM_STORIES]: 'IG Stories',
    [PlatformMode.YOUTUBE_SHORTS]: 'YT Shorts',
    [PlatformMode.YOUTUBE_SHORTS_AD]: 'YT Shorts Ad',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'Spotlight',
    [PlatformMode.FACEBOOK_REELS]: 'FB Reels',
    [PlatformMode.LINKEDIN_VERTICAL]: 'LinkedIn',
    [PlatformMode.X_VERTICAL]: 'X Video',
    [PlatformMode.COMMON_ALL]: 'All Safe Box',
    [PlatformMode.CUSTOM_PRESET]: 'Custom',
  },
  platformFull: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TikTok Organic',
    [PlatformMode.TIKTOK_AD]: 'TikTok Paid Ads',
    [PlatformMode.TIKTOK_SHOP]: 'TikTok Shop',
    [PlatformMode.INSTAGRAM_REELS]: 'Instagram Reels',
    [PlatformMode.INSTAGRAM_REELS_AD]: 'Instagram Reels Ads',
    [PlatformMode.INSTAGRAM_STORIES]: 'Instagram Stories',
    [PlatformMode.YOUTUBE_SHORTS]: 'YouTube Shorts',
    [PlatformMode.YOUTUBE_SHORTS_AD]: 'YouTube Shorts Ads',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'Snapchat Spotlight',
    [PlatformMode.FACEBOOK_REELS]: 'Facebook Reels',
    [PlatformMode.LINKEDIN_VERTICAL]: 'LinkedIn Vertical Video',
    [PlatformMode.X_VERTICAL]: 'X Vertical Video',
    [PlatformMode.COMMON_ALL]: 'All Platforms (Common Safe Box)',
    [PlatformMode.CUSTOM_PRESET]: 'Custom Frame Preset',
  },
  platformTips: {
    [PlatformMode.TIKTOK_ORGANIC]:
      'Reserve extra room at bottom-left for username, sound ticker, and 2–3 line captions.',
    [PlatformMode.TIKTOK_AD]:
      'Sponsored CTA button lifts the bottom caption band higher—keep hooks above y=62%.',
    [PlatformMode.TIKTOK_SHOP]:
      'Product anchor cards stack above the caption rail. Avoid placing prices or subtitles in the bottom third.',
    [PlatformMode.INSTAGRAM_REELS]:
      'Also enable 4:5 Feed or 3:4 Grid cover guides so profile thumbnails never clip faces or titles.',
    [PlatformMode.INSTAGRAM_REELS_AD]:
      'Reels ad CTAs expand the bottom bar significantly; keep key copy centered in the upper middle.',
    [PlatformMode.INSTAGRAM_STORIES]:
      'Keep stickers, links, and headlines clear of the top progress bar header and bottom reply strip.',
    [PlatformMode.YOUTUBE_SHORTS]:
      'Right-side thumbs stack rises high and the Subscribe pill sits directly above the title row.',
    [PlatformMode.YOUTUBE_SHORTS_AD]:
      'Keep key offers away from the lower sponsored card and right-edge action rail.',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]:
      'Spotlight trims side edges tightly on tall devices; keep text centered away from the bottom CTA.',
    [PlatformMode.FACEBOOK_REELS]:
      'Follows Meta 14% top / 35% bottom clearance; leave room for the right reaction rail and Page caption.',
    [PlatformMode.LINKEDIN_VERTICAL]:
      'Reserve bottom space for author headline & Follow pill while keeping key stats clear of the right rail.',
    [PlatformMode.X_VERTICAL]:
      'Keep focal text centered above the post caption and scrubber bar, clear of the right engagement buttons.',
    [PlatformMode.COMMON_ALL]:
      'Mathematical intersection of your selected target platforms—safe everywhere in one master edit.',
    [PlatformMode.CUSTOM_PRESET]:
      'User-defined safe frame. Drag edges directly on stage or fine-tune exact pixel margins.',
  },
  badgeSampleScene: 'SAMPLE 9:16',
  badgeImageScene: 'PHOTO',
  badgeVideoScene: 'VIDEO',
  badgeCustomized: 'CUSTOMIZED',
  badgeVerified: 'VERIFIED',
  badgeEstimated: 'ESTIMATED',
  badgeSafe: 'SAFE',
  badgeCollision: 'HIT',
  labelSafeZoneBox: (w, h) => `SAFE ZONE • ${w}x${h}px`,
  labelCommonSafeZone: (w, h) => `COMMON SAFE BOX • ${w}x${h}px`,
  labelFeed45: '4:5 FEED',
  labelGrid34: '3:4 GRID',
  labelHook3s: '3s HOOK',
  labelSponsoredCta: 'SPONSORED CTA',
  labelCanvasWatermark: (platform) => `FRAMESAFE • ${platform} • 1080x1920`,
  sectionPlatforms: 'Platform Safe Zones',
  sectionGuides: 'Guides & View',
  sectionExport: 'Export & Client Audit',
  tabPlatforms: 'Platforms',
  tabFrameEdit: 'Frame Edit',
  tabGuides: 'Guides',
  tabLayout: 'Layout',
  tabExport: 'Export',
  actionUndo: 'Undo',
  actionRedo: 'Redo',
  labelReadinessScore: 'Readiness',
  labelUpdateAvailable: 'Update',
  labelRegistryPrefix: 'v',
  labelAllSafeDynamic: (count) => `All Safe (${count})`,
  labelNewFrame: '+ New Frame',
  labelCustomFrames: 'Saved Custom Frames',
  labelNoCustomFrames: 'No custom frames yet. Adjust margins below and save one.',
  labelVerifiedDate: (date) => `Verified ${date}`,
  toggleUiChrome: 'UI Buttons',
  toggleFeed45: '4:5 Feed',
  toggleGrid34: '3:4 Grid',
  toggleCenterAxis: 'Center Axis',
  toggleRuleOfThirds: '3×3 Thirds',
  toggleSplit5050: '50/50 Split',
  toggleDeviceCrop: '20:9 Cutout',
  toggleDangerHeatmap: 'Heatmap',
  toggleWipeSlider: 'A/B Wipe',
  toggleMatrixView: '4-Up Matrix',
  visualModeLabel: {
    [OverlayVisualMode.STANDARD]: 'Standard',
    [OverlayVisualMode.HIGH_CONTRAST]: 'High Contrast',
    [OverlayVisualMode.OUTLINE_ONLY]: 'Outline Only',
  },
  toggleFitFill: 'Fill 9:16',
  toggleFitContain: 'Fit Inside',
  frameEditStageToggle: 'Edit Directly on Stage',
  frameEditStageHint: 'Drag safe-zone edges or UI chrome blocks directly over your preview.',
  frameMarginTop: 'Top Margin',
  frameMarginBottom: 'Bottom Margin',
  frameMarginLeft: 'Left Margin',
  frameMarginRight: 'Right Margin',
  frameRightRailTop: 'Right Rail Top',
  frameSafeDimensions: 'Safe Canvas',
  frameChromeTitle: 'UI Chrome Elements',
  frameChromeEmpty: 'No UI chrome elements on this frame.',
  frameChromeAddAction: '+ Action',
  frameChromeAddCta: '+ CTA',
  frameChromeAddCaption: '+ Caption',
  frameChromeAddTopPill: '+ Top Pill',
  frameAutoFitChrome: 'Auto-Fit Safe Box to UI Chrome',
  frameResetOfficial: 'Reset to Official Spec',
  frameSaveAsCustom: 'Save as Custom Frame',
  frameCustomNamePlaceholder: 'e.g. Agency Reels Master',
  frameCalibrateShortcut: 'Calibrate from Screenshot',
  frameCopyShareLink: 'Copy Share Link',
  frameExportJson: 'Export JSON',
  frameImportJson: 'Import JSON',
  layoutAddHook: 'Hook',
  layoutAddCaption: 'Caption',
  layoutAddLogo: 'Logo',
  layoutAddCustomText: 'Custom Text',
  layoutResetBoxes: 'Reset Boxes',
  layoutSelectBoxHint: 'Add or select an overlay box on stage to inspect margins, contrast, and snap.',
  layoutBoxTextPlaceholder: 'Overlay label text…',
  layoutToggleBackdrop: 'Backdrop Pill',
  layoutAutoFixSafe: 'Auto-Fix Safe',
  layoutPixelHudTitle: 'Pixel HUD (1080×1920)',
  layoutCopyCoordsTitle: 'Copy Editor Coords',
  layoutCoordCapcut: 'CapCut',
  layoutCoordPremiere: 'Premiere',
  layoutCoordAfterEffects: 'After Effects',
  layoutCoordCss: 'CSS',
  layoutWcagTitle: 'WCAG 2.1 Contrast',
  layoutWcagBusyWarning: 'Busy background detected — enable backdrop pill or drop shadow.',
  layoutWcagExcellent: 'AAA / AA Readable',
  layoutWcagGoodShadow: 'OK w/ Shadow',
  layoutWcagPoor: 'Low Contrast',
  layoutMultiPlatformMatrix: 'Multi-Platform Check',
  layoutHitsLabel: (count) => `${count} hit${count === 1 ? '' : 's'}`,
  syncModalTitle: 'Registry Sync & Screenshot Calibrator',
  syncTabFeed: 'Auto-Sync Feed',
  syncTabCalibrator: 'Screenshot Auto-Calibrator',
  syncCurrentVersion: 'Current Version',
  syncUpdatedAt: 'Last Updated',
  syncVerifiedCount: 'Verified Profiles',
  syncAutoSyncToggle: 'Auto-Sync on Launch',
  syncFeedUrlLabel: 'Registry JSON Feed URL',
  syncResetOfficialUrl: 'Reset to Official',
  syncCheckButton: 'Check for UI Updates',
  syncChecking: 'Checking feed…',
  syncStatusUpToDate: 'All platform safe-zone profiles are up to date.',
  syncStatusUpdateAvailable: (ver) => `New registry update available: v${ver}`,
  syncStatusError: 'Could not reach registry feed.',
  syncDiffTableTitle: 'Edge Pixel Diff (1080×1920)',
  syncDiffPlatformCol: 'Platform',
  syncDiffTopCol: 'Top',
  syncDiffBottomCol: 'Bottom',
  syncDiffLeftCol: 'Left',
  syncDiffRightCol: 'Right',
  syncChangelogTitle: 'Changelog',
  syncApplyUpdateCta: 'Apply Updates (Keep My Overrides)',
  calModePair: '2-Screenshot Diff',
  calModeSingle: '1-Screenshot Quick Scan',
  calDropShotA: 'Screenshot A (required)',
  calDropShotB: 'Screenshot B (different video)',
  calPickHint: 'PNG/JPG vertical capture • Processed 100% locally',
  calRunButton: 'Run Local Calibration',
  calRunning: 'Analyzing pixels…',
  calConfidenceLabel: (pct) => `${pct}% confidence`,
  calDetectedChromeCount: (count) => `${count} UI region${count === 1 ? '' : 's'} detected`,
  calFineTuneTitle: 'Fine-Tune Detected Edges',
  calApplyToPlatform: (label) => `Apply to ${label}`,
  calSaveNewPreset: 'Save as New Custom Frame',
  calPresetNamePlaceholder: 'Calibrated frame name…',
  calPreviewEmpty: 'Upload screenshot(s) to preview the detected UI mask and safe box.',
  calErrorDecode: 'Could not decode screenshot image(s). Please pick valid PNG/JPEG files.',
  personalizationTitle: 'Personalization & Brand Kits',
  persSafeAccentTitle: 'Safe Zone Accent',
  persDangerTintTitle: 'Danger Zone Tint',
  persDangerOpacityTitle: 'Danger Opacity',
  persPatternTitle: 'Danger Pattern',
  persPatternSolid: 'Solid',
  persPatternHatch: 'Diagonal Hatch',
  persBracketTitle: 'Frame Bracket Style',
  persBracketViewfinder: 'Viewfinder',
  persBracketFull: 'Full Box',
  persBracketCorners: 'Corners',
  persBracketCrosshair: 'Crosshair',
  persThicknessTitle: 'Line Thickness',
  persThicknessThin: 'Thin',
  persThicknessStandard: 'Standard',
  persThicknessBold: 'Bold',
  persUnitsTitle: 'Dimension Units',
  persUnitsPx: 'px',
  persUnitsPct: '%',
  persUnitsBoth: 'Both',
  persWatermarkTitle: 'Canvas Watermark',
  persWatermarkPlaceholder: 'e.g. ACME STUDIO',
  persTargetsTitle: 'Active Target Platforms (Common Safe Box)',
  persTargetsMinNote: 'At least 1 platform must stay selected.',
  persBrandKitsTitle: 'Brand Kits',
  persBrandKitPlaceholder: 'Kit name (e.g. Client X)',
  persBrandKitEmpty: 'Save your current colors, watermark, and target platforms as a reusable kit.',
  persResetButton: 'Reset Appearance',
  exportTransparentPngTitle: 'Template Guide',
  exportTransparentPngSubtitle: 'PNG • WebP • Vector SVG',
  exportMarkedFrameTitle: 'Marked Frame',
  exportMarkedFrameSubtitle: 'PNG / JPEG • Before/After',
  exportAuditSheetTitle: '2×2 Client Audit',
  exportAuditSheetSubtitle: '1080×2040 Approval Sheet',
  exportZipPackTitle: 'All-Platforms ZIP',
  exportZipPackSubtitle: 'Batch PNG + SVG + JSON',
  exportCoordsRowTitle: 'Coords & JSON',
  exportCoordsRowSubtitle: 'CapCut, Premiere, AE, CSS, Share URL',
  exportInProgress: 'Rendering export…',
  exportSuccessTitle: 'Export Ready',
  exportShareChooser: 'Share FrameSafe File',
  exportStudioTitle: 'Export Studio',
  exportSecTemplate: 'Template',
  exportSecFrame: 'Marked Frame',
  exportSecAudit: '2×2 Audit',
  exportSecZip: 'ZIP Pack',
  exportSecCoords: 'Coords & JSON',
  exportTemplatePngDesc: 'Lossless 1080×1920 RGBA PNG for CapCut, Canva & Premiere.',
  exportTemplateWebpDesc: 'Lightweight 1080×1920 transparent WebP overlay.',
  exportTemplateSvgDesc: 'Editable vector SVG layers for Figma, Illustrator & After Effects.',
  exportFrameBeforeAfter: 'Before / After Split',
  exportFrameIncludeBoxes: 'Include Placement Boxes',
  exportFrameFormatLabel: 'Output Format',
  exportFrameDownloadCta: (fmt) => `Export Marked ${fmt.toUpperCase()}`,
  exportAuditVideoSlotsLabel: 'Video Timeline Timestamps (sec)',
  exportAuditPlatformsLabel: 'Included Platforms (2×2 Grid)',
  exportAuditUseCurrent: 'Use Current',
  exportAuditDownloadCta: 'Export 2×2 Audit Sheet (PNG)',
  exportZipIncludeSvg: 'Include Vector SVGs',
  exportZipProfilesLabel: (count) => `Bundles ${count} target platform${count === 1 ? '' : 's'} + registry JSON snapshot.`,
  exportZipDownloadCta: 'Generate ZIP Bundle',
  exportCoordsDescription: 'Copy exact transform coordinates for the active placement box or safe zone.',
  exportShareFrameDesc: 'Share this exact custom frame via a zero-backend URL hash (#fs_frame=...).',
  exportJsonDesc: 'Download all custom frames and platform overrides as a backup JSON file.',
  auditChecklistTitle: 'Pre-Publish Readiness Audit',
  auditCheckLabels: {
    aspect_916: '9:16 Aspect',
    no_collisions: 'No Collisions',
    cross_platform_safe: 'Cross-Platform',
    hook_3s_checked: '3s Hook',
    cover_guides_checked: 'Cover Guides',
    wcag_contrast: 'WCAG Contrast',
  },
  settingsSheetTitle: 'Privacy & Studio Info',
  settingsLanguageTitle: 'Language',
  settingsLanguageSubtitle: 'Switch interface between English and Türkçe',
  settingsOfflineTitle: '100% On-Device Processing',
  settingsOfflineSubtitle:
    'Your videos, screenshots, and brand kits never leave your browser. All safe-zone rendering, calibration, and exports run locally.',
  settingsExportSpecTitle: 'Output Specification',
  settingsExportSpecSubtitle: '1080×1920 PNG/WebP/SVG • 1080×2040 Audit Sheet • ZIP Pack',
  errorMediaLoad: 'Could not load this media file. Kept your current guide stage active.',
  errorVideoPlayback: 'Video playback failed on this file. Try another 9:16 clip.',
  errorFrameCapture: 'Could not capture the current frame safely. Please try another timestamp or media file.',
  errorExportFailed: 'Export failed. Please try again.',
  errorShareFailed: 'Could not open the share sheet for this file.',
  viewSingle: 'SINGLE',
  viewMatrix: '4-UP MATRIX',
  labelBefore: 'BEFORE',
  labelAfter: 'AFTER',
  badgeEditFrame: 'EDIT FRAME',
  actionEditText: 'Edit text',
  actionSnapSafe: 'SNAP SAFE',
  labelSafeShort: 'SAFE ZONE',
  platformFilterAll: (count) => `All (${count})`,
  platformFilterCore: 'Core',
  platformFilterAds: 'Ads',
  platformFilterSocial: 'Social',
  deviceVariantTitle: 'Device & Layout',
  deviceVariantLabels: {
    STANDARD_9_16: '9:16',
    IPHONE_19_5_9: 'iPhone 19.5:9',
    ANDROID_20_9: 'Android 20:9',
    EXPANDED_CAPTION: '3-Line',
    CLEAN_MODE: 'Clean',
  },
  toggleRtlLayout: 'RTL',
  toggleRealUiSkin: 'Real UI',
  toggleWireUiSkin: 'Wire',
  liveSkinHandleLabel: 'Handle',
  liveSkinCaptionLabel: 'Caption',
  liveSkinCtaLabel: 'CTA',
  reframeTitle: 'Safe Auto-Reframe',
  reframeModes: {
    none: 'Off',
    blur: 'Blur Pad',
    obsidian: 'Obsidian',
    custom: 'Color',
  },
  reframeColorLabel: 'Backdrop Color',
  subtitleLabTitle: 'Subtitle Lab',
  subtitleLabOpenBtn: '.srt Subtitles',
  subtitleCueSummary: (total, colliding) =>
    `${total} cue${total === 1 ? '' : 's'} · ${colliding} hit${colliding === 1 ? '' : 's'}`,
  subtitleSafeBadge: 'All Safe',
  subtitleAutoLiftCta: 'Auto-Lift into Safe Zone',
  subtitleLoadSample: 'Load Sample Subtitles',
  subtitleExportVtt: 'Export Safe .vtt',
  subtitleExportSrt: 'Export .srt',
  temporalScanTitle: 'Timeline Risk Scan',
  temporalScanRunning: (pct) => `Scanning… ${pct}%`,
  temporalScanSummary: (riskCount, maxScore) =>
    `${riskCount} risk frame${riskCount === 1 ? '' : 's'} · peak ${maxScore}`,
  temporalScanFillAudit: 'Fill 2×2 Audit with Riskiest Frames',
  temporalScanVideoOnly: 'Load a video to scan timeline spill risk.',
  audioIntroSilenceLabel: (sec) => `0–${sec}s SILENCE`,
  audioHookEnergyLabel: (score) => `3s HOOK ${score}`,
  audioWaveformTitle: 'Audio Waveform & Hook Energy',
  proToolsTitle: 'Pro Tools',
  proToolProfileGrid: 'Grid 3:4',
  proToolTeleprompter: 'Prompter',
  proToolBatchAudit: 'Batch Audit',
  batchAuditTitle: 'Batch Multi-Clip Audit',
  profileGridTitle: 'Profile Grid & 4:5 Feed',
  teleprompterTitle: 'Safe-Zone Teleprompter',
  exportResolutionTitle: 'Output Resolution',
  exportResHd: '1080×1920 HD',
  exportResUhd: '2160×3840 4K UHD',
  exportSecNle: 'NLE Scripts',
  exportNleCardTitle: 'NLE & Figma',
  exportNleCardSubtitle: 'AE .jsx • DaVinci • XML • JSON',
  exportNleAeTitle: 'After Effects (.jsx)',
  exportNleAeDesc: 'Creates locked guide layers and UI reference nulls in active comp.',
  exportNleDaVinciTitle: 'DaVinci Resolve (.setting)',
  exportNleDaVinciDesc: 'Fusion MacroOperator with Y-up RectangleMask safe zone overlay.',
  exportNlePremiereTitle: 'Premiere Pro (.xml)',
  exportNlePremiereDesc: 'FCP7 marker sequence highlighting risky timestamps and cue hits.',
  exportNleFigmaTitle: 'Figma Design Tokens (.json)',
  exportNleFigmaDesc: 'Normalized coordinates, pixel insets, theme hexes & CSS variables.',
  exportNleMarkersReady: 'Risk markers included',
  exportZipIncludeNle: 'Include AE & DaVinci NLE Scripts',
  exportSecVideo: 'Review Video',
  exportVideoCardTitle: 'Review Video',
  exportVideoCardSubtitle: 'Burned-in .webm / .mp4',
  exportVideoDesc:
    'Renders your clip with live safe-zone overlay, auto-reframe, and subtitles burned in locally.',
  exportVideoDownloadCta: 'Export Burned-In Review Video',
  exportVideoRendering: (pct) => `Rendering video… ${pct}%`,
  exportVideoCancel: 'Cancel Render',
  exportVideoRequiresVideo: 'Load a video file on stage to export a burned-in review clip.',
  contribCardTitle: 'Community Living Frame Contribution',
  contribPrivacyNote:
    'Coordinate-only JSON snapshot — zero media, screenshots, filenames, or personal data are ever uploaded.',
  contribCopyJsonBtn: 'Copy Anonymized JSON',
  contribCopiedBadge: 'Copied!',
  contribGithubBtn: 'Propose Official Registry Update (GitHub)',
  contribShowPreview: 'Preview JSON',
  contribHidePreview: 'Hide JSON',
};

const tr: AppStrings = {
  appName: 'FrameSafe',
  appTagline: '9:16 Güvenli Alan Stüdyosu',
  actionPickMedia: 'Medya Seç',
  actionUseSample: 'Örnek',
  actionPrivacySettings: 'Kişiselleştirme ve Stüdyo',
  actionClose: 'Kapat',
  actionShare: 'Paylaş',
  actionDownload: 'İndir',
  actionDismiss: 'Tamam',
  actionCancel: 'İptal',
  actionSave: 'Kaydet',
  actionDelete: 'Sil',
  actionReset: 'Sıfırla',
  actionCopy: 'Kopyala',
  actionApply: 'Uygula',
  cdPickMedia: '9:16 fotoğraf veya video seç',
  cdPrivacySettings: 'Kişiselleştirme ve stüdyo ayarlarını aç',
  cdSamplePreview: 'Dahili 9:16 stüdyo örnek görseli',
  cdSelectedImage: 'Seçilen fotoğraf önizlemesi',
  cdPlayVideo: 'Videoyu oynat',
  cdPauseVideo: 'Videoyu duraklat',
  cdMuteVideo: 'Sesi kapat',
  cdUnmuteVideo: 'Sesi aç',
  cdJumpStart: 'İlk kareye dön 00:00',
  platformShort: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TT Organik',
    [PlatformMode.TIKTOK_AD]: 'TT Reklam',
    [PlatformMode.TIKTOK_SHOP]: 'TT Shop',
    [PlatformMode.INSTAGRAM_REELS]: 'IG Reels',
    [PlatformMode.INSTAGRAM_REELS_AD]: 'IG Reels Ad',
    [PlatformMode.INSTAGRAM_STORIES]: 'IG Hikaye',
    [PlatformMode.YOUTUBE_SHORTS]: 'YT Shorts',
    [PlatformMode.YOUTUBE_SHORTS_AD]: 'YT Shorts Ad',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'Spotlight',
    [PlatformMode.FACEBOOK_REELS]: 'FB Reels',
    [PlatformMode.LINKEDIN_VERTICAL]: 'LinkedIn',
    [PlatformMode.X_VERTICAL]: 'X Video',
    [PlatformMode.COMMON_ALL]: 'Hepsi (Ortak)',
    [PlatformMode.CUSTOM_PRESET]: 'Özel',
  },
  platformFull: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TikTok Organik',
    [PlatformMode.TIKTOK_AD]: 'TikTok Sponsorlu Reklam',
    [PlatformMode.TIKTOK_SHOP]: 'TikTok Shop',
    [PlatformMode.INSTAGRAM_REELS]: 'Instagram Reels',
    [PlatformMode.INSTAGRAM_REELS_AD]: 'Instagram Reels Reklam',
    [PlatformMode.INSTAGRAM_STORIES]: 'Instagram Hikaye',
    [PlatformMode.YOUTUBE_SHORTS]: 'YouTube Shorts',
    [PlatformMode.YOUTUBE_SHORTS_AD]: 'YouTube Shorts Reklam',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]: 'Snapchat Spotlight',
    [PlatformMode.FACEBOOK_REELS]: 'Facebook Reels',
    [PlatformMode.LINKEDIN_VERTICAL]: 'LinkedIn Dikey Video',
    [PlatformMode.X_VERTICAL]: 'X Dikey Video',
    [PlatformMode.COMMON_ALL]: 'Tüm Platformlar (Ortak Güvenli Kutu)',
    [PlatformMode.CUSTOM_PRESET]: 'Özel Çerçeve Şablonu',
  },
  platformTips: {
    [PlatformMode.TIKTOK_ORGANIC]:
      'Alt solda kullanıcı adı, ses şeridi ve 2–3 satırlık açıklamalar için yeterli boşluk bırakın.',
    [PlatformMode.TIKTOK_AD]:
      'Sponsorlu CTA butonu alt açıklama bandını yukarı taşır; kanca metnini y=62% üzerinde tutun.',
    [PlatformMode.TIKTOK_SHOP]:
      'Ürün kartı açıklama şeridinin üstüne çıkar. Alt üçte birlik alana fiyat veya altyazı koymayın.',
    [PlatformMode.INSTAGRAM_REELS]:
      'Profil ve akış kapaklarının kesilmemesi için 4:5 Akış ve 3:4 Grid kılavuzlarını da açın.',
    [PlatformMode.INSTAGRAM_REELS_AD]:
      'Reels reklam CTA bandı alt alanı daraltır; ana mesajı orta-üst bölgede ortalayın.',
    [PlatformMode.INSTAGRAM_STORIES]:
      'Çıkartma, bağlantı ve başlıkları üst hikaye çubuğundan ve alt mesaj yanıtlama alanından uzak tutun.',
    [PlatformMode.YOUTUBE_SHORTS]:
      'Sağ etkileşim sütunu yükseğe çıkar ve Abone Ol butonu başlık satırının hemen üstünde yer alır.',
    [PlatformMode.YOUTUBE_SHORTS_AD]:
      'Önemli teklifleri alt sponsorlu karttan ve sağ kenar buton şeridinden uzak tutun.',
    [PlatformMode.SNAPCHAT_SPOTLIGHT]:
      'Spotlight uzun ekranlarda yanları daraltır; metni ortada ve alt CTA bandının üstünde tutun.',
    [PlatformMode.FACEBOOK_REELS]:
      'Meta’nın %14 üst / %35 alt kuralını izler; sağ etkileşim sütunu ve sayfa açıklamasına yer bırakın.',
    [PlatformMode.LINKEDIN_VERTICAL]:
      'Alt alanda yazar ünvanı ve Takip Et butonu için boşluk bırakın; verileri sağ şeritten uzak tutun.',
    [PlatformMode.X_VERTICAL]:
      'Ana metni gönderi açıklaması ve zaman çubuğunun üstünde, sağ butonlardan uzakta ortalayın.',
    [PlatformMode.COMMON_ALL]:
      'Seçili hedef platformlarınızın matematiksel kesişimi—tek kurguyla hepsinde güvenli.',
    [PlatformMode.CUSTOM_PRESET]:
      'Kullanıcı tanımlı özel çerçeve. Kenarları sahnede sürükleyin veya piksel marjinlerini ayarlayın.',
  },
  badgeSampleScene: 'ÖRNEK 9:16',
  badgeImageScene: 'GÖRSEL',
  badgeVideoScene: 'VİDEO',
  badgeCustomized: 'ÖZELLEŞTİRİLDİ',
  badgeVerified: 'DOĞRULANDI',
  badgeEstimated: 'TAHMİNİ',
  badgeSafe: 'GÜVENLİ',
  badgeCollision: 'ÇAKIŞMA',
  labelSafeZoneBox: (w, h) => `GÜVENLİ ALAN • ${w}x${h}px`,
  labelCommonSafeZone: (w, h) => `ORTAK GÜVENLİ KUTU • ${w}x${h}px`,
  labelFeed45: '4:5 AKIŞ',
  labelGrid34: '3:4 PROFİL',
  labelHook3s: '3sn HOOK',
  labelSponsoredCta: 'SPONSORLU CTA',
  labelCanvasWatermark: (platform) => `FRAMESAFE • ${platform} • 1080x1920`,
  sectionPlatforms: 'Platform Güvenli Alanları',
  sectionGuides: 'Kılavuzlar ve Görünüm',
  sectionExport: 'Dışa Aktar ve Müşteri Onayı',
  tabPlatforms: 'Platformlar',
  tabFrameEdit: 'Çerçeve Düzenle',
  tabGuides: 'Kılavuzlar',
  tabLayout: 'Yerleşim',
  tabExport: 'Dışa Aktar',
  actionUndo: 'Geri Al',
  actionRedo: 'Yinele',
  labelReadinessScore: 'Hazırlık',
  labelUpdateAvailable: 'Güncelleme',
  labelRegistryPrefix: 'v',
  labelAllSafeDynamic: (count) => `Hepsi (${count})`,
  labelNewFrame: '+ Yeni Çerçeve',
  labelCustomFrames: 'Kayıtlı Özel Çerçeveler',
  labelNoCustomFrames: 'Henüz özel çerçeve yok. Aşağıdaki marjinleri ayarlayıp kaydedin.',
  labelVerifiedDate: (date) => `Doğrulandı ${date}`,
  toggleUiChrome: 'Arayüz Butonları',
  toggleFeed45: '4:5 Akış',
  toggleGrid34: '3:4 Grid',
  toggleCenterAxis: 'Merkez Ekseni',
  toggleRuleOfThirds: '3×3 Üçte Bir',
  toggleSplit5050: '50/50 Bölme',
  toggleDeviceCrop: '20:9 Çentik',
  toggleDangerHeatmap: 'Isı Haritası',
  toggleWipeSlider: 'A/B Perde',
  toggleMatrixView: '4’lü Matris',
  visualModeLabel: {
    [OverlayVisualMode.STANDARD]: 'Standart',
    [OverlayVisualMode.HIGH_CONTRAST]: 'Yüksek Kontrast',
    [OverlayVisualMode.OUTLINE_ONLY]: 'Sadece Çizgi',
  },
  toggleFitFill: '9:16 Doldur',
  toggleFitContain: 'İçe Sığdır',
  frameEditStageToggle: 'Sahnede Doğrudan Düzenle',
  frameEditStageHint: 'Güvenli alan kenarlarını veya arayüz bloklarını doğrudan önizleme üzerinde sürükleyin.',
  frameMarginTop: 'Üst Marjin',
  frameMarginBottom: 'Alt Marjin',
  frameMarginLeft: 'Sol Marjin',
  frameMarginRight: 'Sağ Marjin',
  frameRightRailTop: 'Sağ Sütun Üstü',
  frameSafeDimensions: 'Güvenli Tuval',
  frameChromeTitle: 'Arayüz (UI) Elemanları',
  frameChromeEmpty: 'Bu çerçevede tanımlı UI elemanı yok.',
  frameChromeAddAction: '+ Buton',
  frameChromeAddCta: '+ CTA',
  frameChromeAddCaption: '+ Altyazı',
  frameChromeAddTopPill: '+ Üst Bar',
  frameAutoFitChrome: 'Güvenli Kutuyu UI’a Otomatik Sığdır',
  frameResetOfficial: 'Resmi Spesifikasyona Sıfırla',
  frameSaveAsCustom: 'Özel Çerçeve Olarak Kaydet',
  frameCustomNamePlaceholder: 'Örn. Ajans Reels Master',
  frameCalibrateShortcut: 'Ekran Görüntüsünden Kalibre Et',
  frameCopyShareLink: 'Paylaşım Bağlantısı',
  frameExportJson: 'JSON Dışa Aktar',
  frameImportJson: 'JSON İçe Aktar',
  layoutAddHook: 'Kanca',
  layoutAddCaption: 'Altyazı',
  layoutAddLogo: 'Logo',
  layoutAddCustomText: 'Özel Metin',
  layoutResetBoxes: 'Kutuları Sıfırla',
  layoutSelectBoxHint: 'Marjin, kontrast ve hizalama incelemek için bir yerleşim kutusu ekleyin veya seçin.',
  layoutBoxTextPlaceholder: 'Kutu metni…',
  layoutToggleBackdrop: 'Arka Plan Bandı',
  layoutAutoFixSafe: 'Güvenli Alana Sığdır',
  layoutPixelHudTitle: 'Piksel HUD (1080×1920)',
  layoutCopyCoordsTitle: 'Editör Koordinatlarını Kopyala',
  layoutCoordCapcut: 'CapCut',
  layoutCoordPremiere: 'Premiere',
  layoutCoordAfterEffects: 'After Effects',
  layoutCoordCss: 'CSS',
  layoutWcagTitle: 'WCAG 2.1 Kontrast',
  layoutWcagBusyWarning: 'Hareketli/karmaşık arka plan algılandı — arka plan bandı veya gölge ekleyin.',
  layoutWcagExcellent: 'AAA / AA Okunabilir',
  layoutWcagGoodShadow: 'Gölge ile İyi',
  layoutWcagPoor: 'Düşük Kontrast',
  layoutMultiPlatformMatrix: 'Çoklu Platform Kontrolü',
  layoutHitsLabel: (count) => `${count} çakışma`,
  syncModalTitle: 'Kayıt Eşitleme ve Kalibratör',
  syncTabFeed: 'Otomatik Eşitleme',
  syncTabCalibrator: 'Ekran Görüntüsü Kalibratörü',
  syncCurrentVersion: 'Mevcut Sürüm',
  syncUpdatedAt: 'Son Güncelleme',
  syncVerifiedCount: 'Doğrulanmış Profil',
  syncAutoSyncToggle: 'Açılışta Otomatik Kontrol',
  syncFeedUrlLabel: 'Kayıt JSON Besleme URL’si',
  syncResetOfficialUrl: 'Resmi URL’ye Dön',
  syncCheckButton: 'UI Güncellemelerini Kontrol Et',
  syncChecking: 'Kontrol ediliyor…',
  syncStatusUpToDate: 'Tüm platform güvenli alan profilleri güncel.',
  syncStatusUpdateAvailable: (ver) => `Yeni profil güncellemesi hazır: v${ver}`,
  syncStatusError: 'Uzak kayıt sunucusuna ulaşılamadı.',
  syncDiffTableTitle: 'Kenar Piksel Farkı (1080×1920)',
  syncDiffPlatformCol: 'Platform',
  syncDiffTopCol: 'Üst',
  syncDiffBottomCol: 'Alt',
  syncDiffLeftCol: 'Sol',
  syncDiffRightCol: 'Sağ',
  syncChangelogTitle: 'Değişiklik Notları',
  syncApplyUpdateCta: 'Güncellemeleri Uygula (Özel Ayarlarımı Koru)',
  calModePair: '2 Ekran Görüntüsü Farkı',
  calModeSingle: '1 Görüntü Hızlı Tarama',
  calDropShotA: 'Ekran Görüntüsü A (zorunlu)',
  calDropShotB: 'Ekran Görüntüsü B (farklı video)',
  calPickHint: 'PNG/JPG dikey ekran görüntüsü • %100 cihaz içi işlenir',
  calRunButton: 'Yerel Kalibrasyonu Çalıştır',
  calRunning: 'Pikseller analiz ediliyor…',
  calConfidenceLabel: (pct) => `%${pct} güven`,
  calDetectedChromeCount: (count) => `${count} UI bölgesi algılandı`,
  calFineTuneTitle: 'Algılanan Kenarları İnce Ayarla',
  calApplyToPlatform: (label) => `${label} Profiline Uygula`,
  calSaveNewPreset: 'Yeni Özel Çerçeve Olarak Kaydet',
  calPresetNamePlaceholder: 'Kalibre çerçeve adı…',
  calPreviewEmpty: 'Algılanan UI maskesini ve güvenli kutuyu görmek için ekran görüntüsü yükleyin.',
  calErrorDecode: 'Ekran görüntüleri okunamadı. Lütfen geçerli PNG/JPEG dosyası seçin.',
  personalizationTitle: 'Kişiselleştirme ve Marka Kitleri',
  persSafeAccentTitle: 'Güvenli Alan Rengi',
  persDangerTintTitle: 'Tehlike Alanı Rengi',
  persDangerOpacityTitle: 'Tehlike Opaklığı',
  persPatternTitle: 'Tehlike Deseni',
  persPatternSolid: 'Düz Dolgu',
  persPatternHatch: 'Çapraz Tarama',
  persBracketTitle: 'Çerçeve Köşe Stili',
  persBracketViewfinder: 'Vizör',
  persBracketFull: 'Tam Kutu',
  persBracketCorners: 'Köşeler',
  persBracketCrosshair: 'Nişangah',
  persThicknessTitle: 'Çizgi Kalınlığı',
  persThicknessThin: 'İnce',
  persThicknessStandard: 'Standart',
  persThicknessBold: 'Kalın',
  persUnitsTitle: 'Ölçü Birimi',
  persUnitsPx: 'px',
  persUnitsPct: '%',
  persUnitsBoth: 'İkisi',
  persWatermarkTitle: 'Tuval Filigranı',
  persWatermarkPlaceholder: 'Örn. AJANS STÜDYO',
  persTargetsTitle: 'Aktif Hedef Platformlar (Ortak Güvenli Kutu)',
  persTargetsMinNote: 'En az 1 platform seçili kalmalıdır.',
  persBrandKitsTitle: 'Marka Kitleri',
  persBrandKitPlaceholder: 'Kit adı (Örn. Müşteri X)',
  persBrandKitEmpty: 'Renkleri, filigranı ve hedef platformları tekrar kullanılabilir bir kit olarak kaydedin.',
  persResetButton: 'Görünümü Sıfırla',
  exportTransparentPngTitle: 'Şeffaf Şablon',
  exportTransparentPngSubtitle: 'PNG • WebP • Vektör SVG',
  exportMarkedFrameTitle: 'İşaretli Kare',
  exportMarkedFrameSubtitle: 'PNG / JPEG • Önce/Sonra',
  exportAuditSheetTitle: '2×2 Müşteri Onayı',
  exportAuditSheetSubtitle: '1080×2040 Denetim Sayfası',
  exportZipPackTitle: 'Tüm Platformlar ZIP',
  exportZipPackSubtitle: 'Toplu PNG + SVG + JSON',
  exportCoordsRowTitle: 'Koordinatlar ve JSON',
  exportCoordsRowSubtitle: 'CapCut, Premiere, AE, CSS, Paylaşım Linki',
  exportInProgress: 'Dışa aktarılıyor…',
  exportSuccessTitle: 'Dışa Aktarım Hazır',
  exportShareChooser: 'FrameSafe Dosyası Paylaş',
  exportStudioTitle: 'Dışa Aktarım Stüdyosu',
  exportSecTemplate: 'Şablon',
  exportSecFrame: 'İşaretli Kare',
  exportSecAudit: '2×2 Onay',
  exportSecZip: 'ZIP Paketi',
  exportSecCoords: 'Koordinat & JSON',
  exportTemplatePngDesc: 'CapCut, Canva ve Premiere için kayıpsız 1080×1920 RGBA PNG.',
  exportTemplateWebpDesc: 'Düşük boyutlu 1080×1920 şeffaf WebP katmanı.',
  exportTemplateSvgDesc: 'Figma, Illustrator ve After Effects için düzenlenebilir vektör SVG.',
  exportFrameBeforeAfter: 'Önce / Sonra Bölünmüş',
  exportFrameIncludeBoxes: 'Yerleşim Kutularını Dahil Et',
  exportFrameFormatLabel: 'Çıktı Formatı',
  exportFrameDownloadCta: (fmt) => `İşaretli ${fmt.toUpperCase()} İndir`,
  exportAuditVideoSlotsLabel: 'Video Zaman Damgaları (sn)',
  exportAuditPlatformsLabel: 'Dahil Platformlar (2×2 Grid)',
  exportAuditUseCurrent: 'Mevcut An',
  exportAuditDownloadCta: '2×2 Onay Sayfası İndir (PNG)',
  exportZipIncludeSvg: 'Vektör SVG’leri Dahil Et',
  exportZipProfilesLabel: (count) => `${count} hedef platform + kayıt JSON özetini paketler.`,
  exportZipDownloadCta: 'ZIP Paketi Oluştur',
  exportCoordsDescription: 'Aktif yerleşim kutusu veya güvenli alan için kesin dönüşüm koordinatlarını kopyalayın.',
  exportShareFrameDesc: 'Bu özel çerçeveyi sunucusuz URL bağlantısıyla (#fs_frame=...) paylaşın.',
  exportJsonDesc: 'Tüm özel çerçeveleri ve platform düzenlemelerini JSON yedeği olarak indirin.',
  auditChecklistTitle: 'Yayın Öncesi Hazırlık Denetimi',
  auditCheckLabels: {
    aspect_916: '9:16 Oran',
    no_collisions: 'Çakışma Yok',
    cross_platform_safe: 'Çoklu Platform',
    hook_3s_checked: '3sn Kanca',
    cover_guides_checked: 'Kapak Kılavuzu',
    wcag_contrast: 'WCAG Kontrast',
  },
  settingsSheetTitle: 'Gizlilik ve Stüdyo Bilgisi',
  settingsLanguageTitle: 'Dil / Language',
  settingsLanguageSubtitle: 'Arayüz dilini Türkçe veya English olarak değiştirin',
  settingsOfflineTitle: '%100 Cihaz İçi İşleme',
  settingsOfflineSubtitle:
    'Video, ekran görüntüsü ve marka kitleriniz tarayıcınızdan çıkmaz. Tüm güvenli alan çizimi, kalibrasyon ve dışa aktarımlar yerel yapılır.',
  settingsExportSpecTitle: 'Çıktı Standardı',
  settingsExportSpecSubtitle: '1080×1920 PNG/WebP/SVG • 1080×2040 Onay Sayfası • ZIP Paketi',
  errorMediaLoad: 'Bu medya dosyası yüklenemedi. Mevcut kılavuz sahnesi korundu.',
  errorVideoPlayback: 'Bu video dosyası oynatılamadı. Başka bir 9:16 klip deneyin.',
  errorFrameCapture: 'Mevcut video karesi güvenle yakalanamadı. Farklı bir saniye veya dosya deneyin.',
  errorExportFailed: 'Dışa aktarma başarısız oldu. Lütfen tekrar deneyin.',
  errorShareFailed: 'Bu dosya için paylaşım menüsü açılamadı.',
  viewSingle: 'TEKLİ',
  viewMatrix: '4\'LÜ MATRİS',
  labelBefore: 'ÖNCE',
  labelAfter: 'SONRA',
  badgeEditFrame: 'ÇERÇEVE DÜZENLE',
  actionEditText: 'Metni düzenle',
  actionSnapSafe: 'GÜVENLİYE AL',
  labelSafeShort: 'GÜVENLİ ALAN',
  platformFilterAll: (count) => `Tümü (${count})`,
  platformFilterCore: 'Temel',
  platformFilterAds: 'Reklam',
  platformFilterSocial: 'Sosyal',
  deviceVariantTitle: 'Cihaz ve Düzen',
  deviceVariantLabels: {
    STANDARD_9_16: '9:16',
    IPHONE_19_5_9: 'iPhone 19.5:9',
    ANDROID_20_9: 'Android 20:9',
    EXPANDED_CAPTION: '3 Satır',
    CLEAN_MODE: 'Temiz',
  },
  toggleRtlLayout: 'RTL',
  toggleRealUiSkin: 'Gerçek UI',
  toggleWireUiSkin: 'Tel Kafes',
  liveSkinHandleLabel: 'Kullanıcı',
  liveSkinCaptionLabel: 'Açıklama',
  liveSkinCtaLabel: 'CTA',
  reframeTitle: 'Güvenli Oto-Kadraj',
  reframeModes: {
    none: 'Kapalı',
    blur: 'Bulanık Dolgu',
    obsidian: 'Obsidyen',
    custom: 'Renk',
  },
  reframeColorLabel: 'Arka Plan Rengi',
  subtitleLabTitle: 'Altyazı Laboratuvarı',
  subtitleLabOpenBtn: '.srt Altyazı',
  subtitleCueSummary: (total, colliding) => `${total} satır · ${colliding} çakışma`,
  subtitleSafeBadge: 'Hepsi Güvenli',
  subtitleAutoLiftCta: 'Güvenli Alana Otomatik Kaldır',
  subtitleLoadSample: 'Örnek Altyazı Yükle',
  subtitleExportVtt: 'Güvenli .vtt İndir',
  subtitleExportSrt: '.srt İndir',
  temporalScanTitle: 'Zaman Çizelgesi Risk Taraması',
  temporalScanRunning: (pct) => `Taranıyor… %${pct}`,
  temporalScanSummary: (riskCount, maxScore) =>
    `${riskCount} riskli kare · tepe ${maxScore}`,
  temporalScanFillAudit: '2×2 Onayı En Riskli Karelerle Doldur',
  temporalScanVideoOnly: 'Zaman çizelgesi taraması için video yükleyin.',
  audioIntroSilenceLabel: (sec) => `0–${sec}sn SESSİZLİK`,
  audioHookEnergyLabel: (score) => `3sn KANCA ${score}`,
  audioWaveformTitle: 'Ses Dalgası ve Kanca Enerjisi',
  proToolsTitle: 'Pro Araçlar',
  proToolProfileGrid: 'Grid 3:4',
  proToolTeleprompter: 'Prompter',
  proToolBatchAudit: 'Toplu Denetim',
  batchAuditTitle: 'Toplu Çoklu Klip Denetimi',
  profileGridTitle: 'Profil Grid ve 4:5 Akış',
  teleprompterTitle: 'Güvenli Alan Teleprompter',
  exportResolutionTitle: 'Çıktı Çözünürlüğü',
  exportResHd: '1080×1920 HD',
  exportResUhd: '2160×3840 4K UHD',
  exportSecNle: 'NLE Betikleri',
  exportNleCardTitle: 'NLE ve Figma',
  exportNleCardSubtitle: 'AE .jsx • DaVinci • XML • JSON',
  exportNleAeTitle: 'After Effects (.jsx)',
  exportNleAeDesc: 'Aktif kompozisyonda kilitli kılavuz katmanları ve UI referans null’ları oluşturur.',
  exportNleDaVinciTitle: 'DaVinci Resolve (.setting)',
  exportNleDaVinciDesc: 'Fusion için Y-yukarı RectangleMask güvenli alan makrosu.',
  exportNlePremiereTitle: 'Premiere Pro (.xml)',
  exportNlePremiereDesc: 'Riskli zaman damgaları ve çakışmaları işaretleyen FCP7 işaretçi XML’i.',
  exportNleFigmaTitle: 'Figma Tasarım Token’ları (.json)',
  exportNleFigmaDesc: 'Normalize koordinatlar, piksel boşluklar, renk kodları ve CSS değişkenleri.',
  exportNleMarkersReady: 'Risk işaretçileri dahil',
  exportZipIncludeNle: 'AE ve DaVinci NLE Betiklerini Dahil Et',
  exportSecVideo: 'Onay Videosu',
  exportVideoCardTitle: 'Onay Videosu',
  exportVideoCardSubtitle: 'Gömülü kılavuz .webm / .mp4',
  exportVideoDesc:
    'Klibinizi canlı güvenli alan, oto-kadraj ve altyazı ile yerel olarak dışa aktarır.',
  exportVideoDownloadCta: 'Gömülü Onay Videosunu İndir',
  exportVideoRendering: (pct) => `Video işleniyor… %${pct}`,
  exportVideoCancel: 'İptal Et',
  exportVideoRequiresVideo: 'Gömülü onay videosu için sahneye bir video dosyası yükleyin.',
  contribCardTitle: 'Topluluk Yaşayan Çerçeve Katkısı',
  contribPrivacyNote:
    'Yalnızca koordinat JSON özeti — hiçbir medya, ekran görüntüsü, dosya adı veya kişisel veri yüklenmez.',
  contribCopyJsonBtn: 'Anonim JSON Kopyala',
  contribCopiedBadge: 'Kopyalandı!',
  contribGithubBtn: 'Resmi Kayıt Güncellemesi Öner (GitHub)',
  contribShowPreview: 'JSON Önizle',
  contribHidePreview: 'JSON Gizle',
};

export const STRINGS: Record<AppLocale, AppStrings> = { en, tr };

export function detectDefaultLocale(): AppLocale {
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('tr')) {
    return 'tr';
  }
  return 'en';
}
