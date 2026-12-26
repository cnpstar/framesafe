import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  FlipHorizontal2,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import type { AppLocale, AppStrings } from '../i18n/strings';
import { rectPixelHeight, rectPixelWidth, type SafeZoneProfile } from '../model/safeZoneProfiles';

export interface TeleprompterModalProps {
  activeProfile: SafeZoneProfile;
  locale: AppLocale;
  accentColor: string;
  onDismiss: () => void;
  strings: AppStrings;
}

const DEFAULT_SCRIPT_EN = `Stop losing half your views to buttons you forgot were there!

Every time you edit a vertical video without safe-zone guides, your hook line slides behind the right rail and your subtitle hides under the caption box.

Here is the fast three-step workflow:
1. Lock your framing inside the green eye-line box.
2. Scan your SRT captions for platform collisions before export.
3. Preview your 3:4 profile grid so your cover face never gets cropped.

Tap save so you keep this checklist handy on your next shoot, and drop a comment if you want the free safe-zone pack.`;

const DEFAULT_SCRIPT_TR = `İzlenmelerinin yarısını gizli arayüz butonlarına kaptırmayı bırak!

Dikey videoyu güvenli alan kılavuzu olmadan kurguladığında kanca cümlen sağ sütunun arkasına, altyazıların ise açıklama kutusunun altına gizleniyor.

İşte hızlı üç adımlı kontrol akışı:
1. Kadrajını yeşil göz hizası kutusunun içinde kilitle.
2. Dışa aktarmadan önce SRT altyazılarını tüm platformlarda tara.
3. Profil kapağında yüzün kesilmemesi için 3:4 grid önizlemesini aç.

Bir sonraki çekimde elinin altında olması için bu videoyu kaydet ve ücretsiz şablon paketi için yorumlara yaz.`;

function readString(strings: AppStrings, key: string, fallback: string): string {
  const s = strings as unknown as Record<string, string | undefined>;
  const val = s[key];
  return typeof val === 'string' && val.length > 0 ? val : fallback;
}

function splitWordsPreservingSpaces(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

export function TeleprompterModal({
  activeProfile,
  locale,
  accentColor,
  onDismiss,
  strings,
}: TeleprompterModalProps) {
  const isTr = locale === 'tr';
  const [script, setScript] = useState<string>(() =>
    locale === 'tr' ? DEFAULT_SCRIPT_TR : DEFAULT_SCRIPT_EN,
  );
  const [wpm, setWpm] = useState<number>(145);
  const [fontSize, setFontSize] = useState<number>(24);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMirrored, setIsMirrored] = useState<boolean>(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);

  const safeViewportRef = useRef<HTMLDivElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const scrollOffsetRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const safeAccent = accentColor && accentColor.trim() ? accentColor : '#00E5B0';

  const words = useMemo(() => splitWordsPreservingSpaces(script), [script]);
  const wordCount = words.length;
  const hookWordCount = Math.max(1, Math.round(wpm / 20));
  const estimatedReadSec = wordCount > 0 ? Math.max(1, Math.round((wordCount / wpm) * 60)) : 0;

  const hookWords = useMemo(() => words.slice(0, hookWordCount), [words, hookWordCount]);
  const bodyWords = useMemo(() => words.slice(hookWordCount), [words, hookWordCount]);

  const clearCountdownTimer = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastFrameTsRef.current = null;
  }, []);

  const applyScrollTransform = useCallback((offsetPx: number) => {
    const track = scrollTrackRef.current;
    if (track) {
      track.style.transform = `translate3d(0, ${-offsetPx}px, 0)`;
    }
  }, []);

  const getMaxScroll = useCallback((): number => {
    const viewport = safeViewportRef.current;
    const track = scrollTrackRef.current;
    if (!viewport || !track) return 0;
    return Math.max(0, track.scrollHeight - viewport.clientHeight * 0.65);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onDismiss]);

  useEffect(() => {
    return () => {
      clearCountdownTimer();
      stopRaf();
    };
  }, [clearCountdownTimer, stopRaf]);

  useEffect(() => {
    if (!isPlaying) {
      stopRaf();
      return;
    }

    let lastUiUpdate = 0;

    const tick = (now: number) => {
      if (lastFrameTsRef.current === null) {
        lastFrameTsRef.current = now;
      }
      const deltaSec = Math.min(0.1, Math.max(0, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      const maxScroll = getMaxScroll();
      if (maxScroll <= 0) {
        setIsPlaying(false);
        return;
      }

      const durationSec = Math.max(3, estimatedReadSec);
      const pxPerSec = maxScroll / durationSec;
      const nextOffset = Math.min(maxScroll, scrollOffsetRef.current + pxPerSec * deltaSec);
      scrollOffsetRef.current = nextOffset;
      applyScrollTransform(nextOffset);

      if (now - lastUiUpdate > 120 || nextOffset >= maxScroll) {
        setProgressPct(Math.round((nextOffset / maxScroll) * 100));
        lastUiUpdate = now;
      }

      if (nextOffset >= maxScroll) {
        setIsPlaying(false);
        rafRef.current = null;
        lastFrameTsRef.current = null;
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => stopRaf();
  }, [isPlaying, estimatedReadSec, getMaxScroll, applyScrollTransform, stopRaf]);

  const handleReset = useCallback(() => {
    clearCountdownTimer();
    stopRaf();
    setCountdown(null);
    setIsPlaying(false);
    scrollOffsetRef.current = 0;
    applyScrollTransform(0);
    setProgressPct(0);
  }, [applyScrollTransform, clearCountdownTimer, stopRaf]);

  const handleStartWithCountdown = useCallback(() => {
    clearCountdownTimer();
    stopRaf();
    setIsPlaying(false);
    if (progressPct >= 100) {
      scrollOffsetRef.current = 0;
      applyScrollTransform(0);
      setProgressPct(0);
    }
    let current = 3;
    setCountdown(current);
    countdownTimerRef.current = setInterval(() => {
      current -= 1;
      if (current <= 0) {
        clearCountdownTimer();
        setCountdown(null);
        setIsPlaying(true);
      } else {
        setCountdown(current);
      }
    }, 1000);
  }, [applyScrollTransform, clearCountdownTimer, progressPct, stopRaf]);

  const handleTogglePlay = () => {
    if (countdown !== null) {
      clearCountdownTimer();
      setCountdown(null);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (progressPct >= 100) {
      scrollOffsetRef.current = 0;
      applyScrollTransform(0);
      setProgressPct(0);
    }
    setIsPlaying(true);
  };

  const title = readString(
    strings,
    'teleprompterTitle',
    isTr ? 'Güvenli Alan Teleprompter' : 'Safe-Zone Teleprompter',
  );

  const r = activeProfile.safeRect;
  const safeLeftPct = r.left * 100;
  const safeTopPct = r.top * 100;
  const safeWidthPct = (r.right - r.left) * 100;
  const safeHeightPct = (r.bottom - r.top) * 100;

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
              <ScrollText className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[17px] font-bold tracking-tight text-[#F4F6F9]">
                {title}
              </h2>
              <div className="truncate font-mono text-[10px] text-[#9BA3B0]">
                {isTr ? 'Göz hizası güvenli alan' : 'Eye-line safe bounds'}:{' '}
                {rectPixelWidth(activeProfile.safeRect)}×{rectPixelHeight(activeProfile.safeRect)}px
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
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(260px,330px)]">
            {/* Left Column: Script & Controls */}
            <div className="min-w-0 space-y-4">
              {/* Metrics Strip */}
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2.5 py-1 text-[#F4F6F9]">
                  <Clock className="h-3.5 w-3.5 text-[#7DD3FC]" />
                  <span>~{estimatedReadSec}s</span>
                </span>
                <span className="rounded-lg border border-[#2D323E] bg-[#1A1D23] px-2.5 py-1 text-[#9BA3B0]">
                  <strong className="text-[#F4F6F9]">{wordCount}</strong>{' '}
                  {isTr ? 'kelime' : 'words'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFB703]/45 bg-[#FFB703]/12 px-2.5 py-1 text-[#FFB703]">
                  <Sparkles className="h-3 w-3" />
                  {isTr
                    ? `İlk 3sn Kanca: ilk ${hookWordCount} kelime`
                    : `First 3s Hook Zone: ${hookWordCount} words`}
                </span>
              </div>

              {/* Editable Script */}
              <div className="space-y-2 rounded-2xl border border-[#2D323E] bg-[#1A1D23] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="teleprompter-script"
                    className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9BA3B0]"
                  >
                    {isTr ? 'Çekim Metni (Kanca + Gövde + CTA)' : 'Script (Hook + Body + CTA)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      handleReset();
                      setScript(isTr ? DEFAULT_SCRIPT_TR : DEFAULT_SCRIPT_EN);
                    }}
                    className="font-mono text-[10px] font-semibold text-[#7DD3FC] hover:underline cursor-pointer"
                  >
                    {isTr ? 'Şablonu Yükle' : 'Load Template'}
                  </button>
                </div>

                <textarea
                  id="teleprompter-script"
                  value={script}
                  onChange={(e) => {
                    setScript(e.target.value);
                    if (scrollOffsetRef.current > 0) {
                      scrollOffsetRef.current = 0;
                      applyScrollTransform(0);
                      setProgressPct(0);
                    }
                  }}
                  rows={8}
                  className="w-full resize-y rounded-xl border border-[#2D323E] bg-[#0B0C0E] p-3 text-[13px] leading-relaxed text-[#F4F6F9] placeholder:text-[#6B7380]"
                  placeholder={
                    isTr
                      ? 'Teleprompter metninizi buraya yazın...'
                      : 'Write or paste your creator script here...'
                  }
                />

                {/* First 3s Hook Highlight Preview */}
                {hookWords.length > 0 && (
                  <div className="rounded-xl border border-[#FFB703]/35 bg-[#FFB703]/8 px-3 py-2 text-[11.5px] leading-snug">
                    <span className="mr-2 rounded bg-[#FFB703] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0B0C0E]">
                      3s HOOK
                    </span>
                    <span className="font-semibold text-[#FFB703]">{hookWords.join(' ')}</span>
                    {bodyWords.length > 0 && (
                      <span className="ml-1 text-[#9BA3B0]">
                        {bodyWords.slice(0, 5).join(' ')}
                        {bodyWords.length > 5 ? '…' : ''}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Sliders */}
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#2D323E] bg-[#1A1D23] p-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F6F9]">
                      {isTr ? 'Okuma Hızı (WPM)' : 'Pace (WPM)'}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#00E5B0]">
                      {wpm} WPM
                    </span>
                  </div>
                  <input
                    type="range"
                    min={110}
                    max={200}
                    step={5}
                    value={wpm}
                    onChange={(e) => setWpm(Number(e.target.value))}
                    className="studio-slider w-full"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#F4F6F9]">
                      {isTr ? 'Yazı Boyutu' : 'Font Size'}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#7DD3FC]">
                      {fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={40}
                    step={1}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="studio-slider w-full"
                  />
                </label>
              </div>

              {/* Playback Toolbar */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={wordCount === 0}
                  onClick={handleStartWithCountdown}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5B0] px-4 py-2.5 text-[12px] font-bold text-[#052019] transition-opacity hover:opacity-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Timer className="h-4 w-4" />
                  {isTr ? '3-2-1 Başlat' : '3-2-1 Start'}
                </button>

                <button
                  type="button"
                  disabled={wordCount === 0}
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#22262F] px-3.5 py-2.5 text-[12px] font-semibold text-[#F4F6F9] transition-colors hover:border-[#00E5B0] hover:text-[#00E5B0] cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {countdown !== null
                    ? isTr
                      ? 'İptal'
                      : 'Cancel'
                    : isPlaying
                      ? isTr
                        ? 'Duraklat'
                        : 'Pause'
                      : isTr
                        ? 'Oynat'
                        : 'Play'}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2D323E] bg-[#1A1D23] px-3.5 py-2.5 text-[12px] font-semibold text-[#9BA3B0] transition-colors hover:text-[#F4F6F9] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  {strings.actionReset}
                </button>

                <button
                  type="button"
                  aria-pressed={isMirrored}
                  onClick={() => setIsMirrored((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                    isMirrored
                      ? 'border-[#7DD3FC]/55 bg-[#7DD3FC]/14 text-[#7DD3FC]'
                      : 'border-[#2D323E] bg-[#1A1D23] text-[#9BA3B0] hover:text-[#F4F6F9]'
                  }`}
                >
                  <FlipHorizontal2 className="h-4 w-4" />
                  {isTr ? 'Ayna Modu' : 'Mirror Flip'}
                </button>
              </div>
            </div>

            {/* Right Column: Live 9:16 Safe-Zone Scrolling Viewport */}
            <div className="flex flex-col items-center">
              <div className="mb-2 flex w-full max-w-[310px] items-center justify-between font-mono text-[10px] text-[#9BA3B0]">
                <span>{isTr ? '9:16 CANLI VİZÖR' : '9:16 LIVE VIEWPORT'}</span>
                <span className="flex items-center gap-1.5">
                  {isMirrored && (
                    <span className="rounded bg-[#7DD3FC]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#7DD3FC]">
                      MIRROR
                    </span>
                  )}
                  <span>{progressPct}%</span>
                </span>
              </div>

              <div className="relative aspect-[9/16] w-full max-w-[310px] overflow-hidden rounded-2xl border border-[#2D323E] bg-[#0B0C0E] shadow-2xl">
                {/* Danger band tints outside safeRect */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 bg-[#FF4D6D]/12"
                  style={{ height: `${safeTopPct}%` }}
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#FF4D6D]/12"
                  style={{ height: `${(1 - r.bottom) * 100}%` }}
                />
                <div
                  className="pointer-events-none absolute left-0 bg-[#FF4D6D]/12"
                  style={{
                    top: `${safeTopPct}%`,
                    height: `${safeHeightPct}%`,
                    width: `${safeLeftPct}%`,
                  }}
                />
                <div
                  className="pointer-events-none absolute right-0 bg-[#FF4D6D]/12"
                  style={{
                    top: `${safeTopPct}%`,
                    height: `${safeHeightPct}%`,
                    width: `${(1 - r.right) * 100}%`,
                  }}
                />

                {/* Active Safe Rect Boundary Box */}
                <div
                  ref={safeViewportRef}
                  className="absolute overflow-hidden rounded-lg border-2 border-dashed"
                  style={{
                    left: `${safeLeftPct}%`,
                    top: `${safeTopPct}%`,
                    width: `${safeWidthPct}%`,
                    height: `${safeHeightPct}%`,
                    borderColor: safeAccent,
                  }}
                >
                  {/* Eye-line Marker */}
                  <div
                    className="pointer-events-none absolute inset-x-0 z-10 flex items-center justify-end border-t border-dotted px-1.5"
                    style={{
                      top: '22%',
                      borderColor: `${safeAccent}80`,
                    }}
                  >
                    <span
                      className="rounded bg-[#0B0C0E]/85 px-1 py-0.5 font-mono text-[8px] font-bold"
                      style={{ color: safeAccent }}
                    >
                      {isTr ? 'GÖZ HİZASI' : 'EYE-LINE'}
                    </span>
                  </div>

                  {/* Top & Bottom Edge Fade */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-[#0B0C0E]/85 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-12 bg-gradient-to-t from-[#0B0C0E]/90 to-transparent" />

                  {/* Scrolling Script Track */}
                  <div
                    ref={scrollTrackRef}
                    className="w-full px-2.5 will-change-transform"
                    style={{
                      paddingTop: '24%',
                      paddingBottom: '65%',
                    }}
                  >
                    <div
                      className="font-semibold leading-snug text-[#F4F6F9]"
                      style={{
                        fontSize: `${fontSize}px`,
                        transform: isMirrored ? 'scaleX(-1)' : 'none',
                        transformOrigin: 'center center',
                      }}
                    >
                      {wordCount === 0 ? (
                        <span className="text-[14px] text-[#9BA3B0]">
                          {isTr ? 'Metin girin…' : 'Enter a script…'}
                        </span>
                      ) : (
                        <>
                          <span
                            className="inline rounded px-1 py-0.5 text-[#FFB703]"
                            style={{
                              backgroundColor: 'rgba(255, 183, 3, 0.16)',
                              boxDecorationBreak: 'clone',
                              WebkitBoxDecorationBreak: 'clone',
                            }}
                          >
                            {hookWords.join(' ')}
                          </span>
                          {bodyWords.length > 0 && <span> {bodyWords.join(' ')}</span>}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Scroll Progress Bar */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-1 bg-white/10">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${progressPct}%`,
                        backgroundColor: safeAccent,
                      }}
                    />
                  </div>
                </div>

                {/* Safe Box Badge */}
                <div
                  className="pointer-events-none absolute left-2 top-2 rounded border border-[#2D323E] bg-[#0B0C0E]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold"
                  style={{ color: safeAccent }}
                >
                  SAFE ZONE
                </div>

                {/* 3-2-1 Countdown Overlay */}
                {countdown !== null && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/70 backdrop-blur-xs">
                    <div
                      className="font-mono text-[84px] font-bold leading-none tabular-nums"
                      style={{ color: safeAccent }}
                    >
                      {countdown}
                    </div>
                    <div className="mt-2 font-mono text-[11px] uppercase tracking-widest text-[#F4F6F9]">
                      {isTr ? 'Kayıt Başlıyor…' : 'Get Ready…'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
