import { OverlayVisualMode, PlatformMode } from '../model/safeZoneProfiles';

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
  badgeSampleScene: string;
  badgeImageScene: string;
  badgeVideoScene: string;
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
  toggleUiChrome: string;
  toggleFeed45: string;
  toggleGrid34: string;
  toggleCenterAxis: string;
  visualModeLabel: Record<OverlayVisualMode, string>;
  toggleFitFill: string;
  toggleFitContain: string;
  exportTransparentPngTitle: string;
  exportTransparentPngSubtitle: string;
  exportMarkedFrameTitle: string;
  exportMarkedFrameSubtitle: string;
  exportInProgress: string;
  exportSuccessTitle: string;
  exportShareChooser: string;
  settingsSheetTitle: string;
  settingsLanguageTitle: string;
  settingsLanguageSubtitle: string;
  settingsOfflineTitle: string;
  settingsOfflineSubtitle: string;
  settingsExportSpecTitle: string;
  settingsExportSpecSubtitle: string;
  errorMediaLoad: string;
  errorVideoPlayback: string;
  errorFrameCapture: string;
  errorExportFailed: string;
  errorShareFailed: string;
}

const en: AppStrings = {
  appName: 'FrameSafe',
  appTagline: '9:16 Safe Zone Studio',
  actionPickMedia: 'Pick Media',
  actionUseSample: 'Sample',
  actionPrivacySettings: 'Privacy & Settings',
  actionClose: 'Close',
  actionShare: 'Share',
  actionDownload: 'Download',
  actionDismiss: 'Dismiss',
  actionCancel: 'Cancel',
  cdPickMedia: 'Pick a 9:16 photo or video',
  cdPrivacySettings: 'Open studio info and preferences',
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
    [PlatformMode.INSTAGRAM_REELS]: 'IG Reels',
    [PlatformMode.YOUTUBE_SHORTS]: 'YT Shorts',
    [PlatformMode.COMMON_ALL]: 'All Safe Box',
  },
  platformFull: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TikTok Organic',
    [PlatformMode.TIKTOK_AD]: 'TikTok Paid Ads',
    [PlatformMode.INSTAGRAM_REELS]: 'Instagram Reels',
    [PlatformMode.YOUTUBE_SHORTS]: 'YouTube Shorts',
    [PlatformMode.COMMON_ALL]: 'All Platforms (Common Safe Box)',
  },
  badgeSampleScene: 'SAMPLE 9:16',
  badgeImageScene: 'PHOTO',
  badgeVideoScene: 'VIDEO',
  labelSafeZoneBox: (w, h) => `SAFE ZONE • ${w}x${h}px`,
  labelCommonSafeZone: (w, h) => `COMMON SAFE BOX • ${w}x${h}px`,
  labelFeed45: '4:5 FEED',
  labelGrid34: '3:4 GRID',
  labelHook3s: '3s HOOK',
  labelSponsoredCta: 'SPONSORED CTA',
  labelCanvasWatermark: (platform) => `FRAMESAFE • ${platform} • 1080x1920`,
  sectionPlatforms: 'Platform Safe Zones',
  sectionGuides: 'Guides & View',
  sectionExport: '1080×1920 PNG Export',
  toggleUiChrome: 'UI Buttons',
  toggleFeed45: '4:5 Feed',
  toggleGrid34: '3:4 Grid',
  toggleCenterAxis: 'Center Axis',
  visualModeLabel: {
    [OverlayVisualMode.STANDARD]: 'Standard',
    [OverlayVisualMode.HIGH_CONTRAST]: 'High Contrast',
    [OverlayVisualMode.OUTLINE_ONLY]: 'Outline Only',
  },
  toggleFitFill: 'Fill 9:16',
  toggleFitContain: 'Fit Inside',
  exportTransparentPngTitle: 'Transparent PNG Guide',
  exportTransparentPngSubtitle: '1080×1920 • CapCut, Canva, Premiere',
  exportMarkedFrameTitle: 'Save Marked Frame',
  exportMarkedFrameSubtitle: '1080×1920 • With active guides',
  exportInProgress: 'Rendering 1080×1920 PNG…',
  exportSuccessTitle: '1080×1920 PNG Exported',
  exportShareChooser: 'Share FrameSafe PNG',
  settingsSheetTitle: 'Privacy & Studio Info',
  settingsLanguageTitle: 'Language',
  settingsLanguageSubtitle: 'Switch interface between English and Türkçe',
  settingsOfflineTitle: '100% On-Device Processing',
  settingsOfflineSubtitle:
    'Your videos and photos never leave your browser. All safe-zone rendering and 1080×1920 PNG exports run locally.',
  settingsExportSpecTitle: 'Output Specification',
  settingsExportSpecSubtitle: '1080×1920 RGBA PNG • Lossless 9:16 template',
  errorMediaLoad: 'Could not load this media file. Kept your current guide stage active.',
  errorVideoPlayback: 'Video playback failed on this file. Try another 9:16 clip.',
  errorFrameCapture: 'Could not capture the current frame safely. Please try another timestamp or media file.',
  errorExportFailed: 'PNG export failed. Please try again.',
  errorShareFailed: 'Could not open the share sheet for this file.',
};

const tr: AppStrings = {
  appName: 'FrameSafe',
  appTagline: '9:16 Güvenli Alan Stüdyosu',
  actionPickMedia: 'Medya Seç',
  actionUseSample: 'Örnek',
  actionPrivacySettings: 'Gizlilik ve Ayarlar',
  actionClose: 'Kapat',
  actionShare: 'Paylaş',
  actionDownload: 'İndir',
  actionDismiss: 'Tamam',
  actionCancel: 'İptal',
  cdPickMedia: '9:16 fotoğraf veya video seç',
  cdPrivacySettings: 'Stüdyo bilgilerini ve ayarları aç',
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
    [PlatformMode.INSTAGRAM_REELS]: 'IG Reels',
    [PlatformMode.YOUTUBE_SHORTS]: 'YT Shorts',
    [PlatformMode.COMMON_ALL]: 'Hepsi (Ortak)',
  },
  platformFull: {
    [PlatformMode.TIKTOK_ORGANIC]: 'TikTok Organik',
    [PlatformMode.TIKTOK_AD]: 'TikTok Sponsorlu Reklam',
    [PlatformMode.INSTAGRAM_REELS]: 'Instagram Reels',
    [PlatformMode.YOUTUBE_SHORTS]: 'YouTube Shorts',
    [PlatformMode.COMMON_ALL]: 'Tüm Platformlar (Ortak Güvenli Kutu)',
  },
  badgeSampleScene: 'ÖRNEK 9:16',
  badgeImageScene: 'GÖRSEL',
  badgeVideoScene: 'VİDEO',
  labelSafeZoneBox: (w, h) => `GÜVENLİ ALAN • ${w}x${h}px`,
  labelCommonSafeZone: (w, h) => `ORTAK GÜVENLİ KUTU • ${w}x${h}px`,
  labelFeed45: '4:5 AKIŞ',
  labelGrid34: '3:4 PROFİL',
  labelHook3s: '3sn HOOK',
  labelSponsoredCta: 'SPONSORLU CTA',
  labelCanvasWatermark: (platform) => `FRAMESAFE • ${platform} • 1080x1920`,
  sectionPlatforms: 'Platform Güvenli Alanları',
  sectionGuides: 'Kılavuzlar ve Görünüm',
  sectionExport: '1080×1920 PNG Dışa Aktar',
  toggleUiChrome: 'Arayüz Butonları',
  toggleFeed45: '4:5 Akış',
  toggleGrid34: '3:4 Grid',
  toggleCenterAxis: 'Merkez Ekseni',
  visualModeLabel: {
    [OverlayVisualMode.STANDARD]: 'Standart',
    [OverlayVisualMode.HIGH_CONTRAST]: 'Yüksek Kontrast',
    [OverlayVisualMode.OUTLINE_ONLY]: 'Sadece Çizgi',
  },
  toggleFitFill: '9:16 Doldur',
  toggleFitContain: 'İçe Sığdır',
  exportTransparentPngTitle: 'Şeffaf PNG Şablon',
  exportTransparentPngSubtitle: '1080×1920 • CapCut, Canva, Premiere',
  exportMarkedFrameTitle: 'İşaretli Kareyi Kaydet',
  exportMarkedFrameSubtitle: '1080×1920 • Aktif kılavuzlarla',
  exportInProgress: '1080×1920 PNG hazırlanıyor…',
  exportSuccessTitle: '1080×1920 PNG İndirildi',
  exportShareChooser: 'FrameSafe PNG Paylaş',
  settingsSheetTitle: 'Gizlilik ve Stüdyo Bilgisi',
  settingsLanguageTitle: 'Dil / Language',
  settingsLanguageSubtitle: 'Arayüz dilini Türkçe veya English olarak değiştirin',
  settingsOfflineTitle: '%100 Cihaz İçi İşleme',
  settingsOfflineSubtitle:
    'Video ve görselleriniz tarayıcınızdan dışarı çıkmaz. Tüm güvenli alan çizimleri ve 1080×1920 PNG dışa aktarımları yerel olarak yapılır.',
  settingsExportSpecTitle: 'Çıktı Standardı',
  settingsExportSpecSubtitle: '1080×1920 RGBA PNG • Kayıpsız 9:16 şablon',
  errorMediaLoad: 'Bu medya dosyası yüklenemedi. Mevcut kılavuz sahnesi korundu.',
  errorVideoPlayback: 'Bu video dosyası oynatılamadı. Başka bir 9:16 klip deneyin.',
  errorFrameCapture: 'Mevcut video karesi güvenle yakalanamadı. Farklı bir saniye veya dosya deneyin.',
  errorExportFailed: 'PNG dışa aktarma başarısız oldu. Lütfen tekrar deneyin.',
  errorShareFailed: 'Bu dosya için paylaşım menüsü açılamadı.',
};

export const STRINGS: Record<AppLocale, AppStrings> = { en, tr };

export function detectDefaultLocale(): AppLocale {
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('tr')) {
    return 'tr';
  }
  return 'en';
}
