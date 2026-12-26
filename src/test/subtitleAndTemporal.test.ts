import { describe, expect, it } from 'vitest';
import { computeWaveformPeaks } from '../model/audioAnalyzer';
import type { CollisionOptions } from '../model/collisionEngine';
import {
  DEFAULT_COMMON_TARGETS,
  PlatformMode,
  getProfileForMode,
} from '../model/safeZoneProfiles';
import {
  DEFAULT_SUBTITLE_STYLE,
  SAMPLE_SRT_EN,
  SAMPLE_SRT_TR,
  autoLiftSubtitleStyle,
  exportSubtitlesAsSrt,
  exportSubtitlesAsVtt,
  getActiveSubtitleCue,
  parseSubtitleFile,
  scanSubtitlesAcrossPlatforms,
} from '../model/subtitleEngine';
import { analyzeFrameDangerSpill } from '../model/temporalScanner';

const DEFAULT_COLLISION_OPTS: CollisionOptions = {
  showFeed45Guide: false,
  showGrid34Guide: false,
  showDeviceCrop: false,
};

function makeSolidFrame(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const p = i * 4;
    data[p] = r;
    data[p + 1] = g;
    data[p + 2] = b;
    data[p + 3] = 255;
  }
  return data;
}

describe('subtitleEngine', () => {
  it('parses UTF-8 BOM, CRLF, SRT, VTT, Turkish chars, markup stripping, and skips malformed blocks', () => {
    const messySrt =
      '\uFEFF' +
      [
        '1',
        '00:00:00,500 --> 00:00:02,250',
        '<i>{\\an8}Şimdi</i> <b>izle &amp;</b> &quot;öğren&quot;!',
        'Çünkü güvenlik önemlidir: ğüşöçıİ',
        '',
        '2',
        '00:00:05,000 --> 00:00:03,000',
        'Invalid reversed timestamps must be skipped',
        '',
        '3',
        'not a timing line',
        'Missing timing must be skipped',
        '',
        '4',
        '00:00:02,500 --> 00:00:04,000',
        '   <font color="#ff0">{\\pos(540,960)}   </font>  ',
        '',
        '5',
        '00:01:62,000 --> 00:01:65,000',
        'Invalid seconds >= 60 must be skipped',
        '',
        '6',
        '00:00:03,000 --> 00:00:05,750',
        'İkinci satır &lt;test&gt; &#39;ok&#39;',
      ].join('\r\n');

    const srtCues = parseSubtitleFile(messySrt);
    expect(srtCues).toHaveLength(2);
    expect(srtCues[0]).toEqual({
      id: 'cue-1',
      index: 1,
      startSec: 0.5,
      endSec: 2.25,
      text: 'Şimdi izle & "öğren"!\nÇünkü güvenlik önemlidir: ğüşöçıİ',
    });
    expect(srtCues[1]).toEqual({
      id: 'cue-2',
      index: 2,
      startSec: 3,
      endSec: 5.75,
      text: "İkinci satır <test> 'ok'",
    });

    const messyVtt =
      '\uFEFFWEBVTT\r\n' +
      '00:00:00.200 --> 00:00:01.800 line:78% align:center\r\n' +
      'First inline VTT cue\r\n\r\n' +
      'NOTE comment block should be ignored\r\n' +
      '00:00:02.000 --> 00:00:03.000\r\n' +
      'Ignored note body\r\n\r\n' +
      'STYLE\r\n::cue { color: white; }\r\n\r\n' +
      '00:02.000 --> 00:04.500 align:left\r\n' +
      '<b>{\\b1}Türkçe</b>&nbsp;VTT\r\n';

    const vttCues = parseSubtitleFile(messyVtt);
    expect(vttCues).toHaveLength(2);
    expect(vttCues[0].startSec).toBeCloseTo(0.2, 6);
    expect(vttCues[0].endSec).toBeCloseTo(1.8, 6);
    expect(vttCues[0].text).toBe('First inline VTT cue');
    expect(vttCues[1].startSec).toBeCloseTo(2, 6);
    expect(vttCues[1].endSec).toBeCloseTo(4.5, 6);
    expect(vttCues[1].text).toBe('Türkçe VTT');
  });

  it('parses SAMPLE_SRT_EN and SAMPLE_SRT_TR and resolves active cues by time boundary', () => {
    const enCues = parseSubtitleFile(SAMPLE_SRT_EN);
    const trCues = parseSubtitleFile(SAMPLE_SRT_TR);

    expect(enCues).toHaveLength(4);
    expect(trCues).toHaveLength(4);
    expect(trCues[0].text).toContain('İzlenmelerini');
    expect(trCues[3].text).toContain("Otomatik Kaldır'a");

    expect(getActiveSubtitleCue(enCues, 0)?.index).toBe(1);
    expect(getActiveSubtitleCue(enCues, 2.79)?.index).toBe(1);
    expect(getActiveSubtitleCue(enCues, 2.8)?.index).toBe(2);
    expect(getActiveSubtitleCue(enCues, 12.0)).toBeNull();
    expect(getActiveSubtitleCue(enCues, -1)).toBeNull();
    expect(getActiveSubtitleCue(enCues, Number.NaN)).toBeNull();
    expect(getActiveSubtitleCue([], 1)).toBeNull();
  });

  it('detects collisions at default yBottomNorm 0.72 and auto-lifts EN and TR samples to zero collisions', () => {
    const profiles = DEFAULT_COMMON_TARGETS.map((mode) => getProfileForMode(mode));

    for (const rawSrt of [SAMPLE_SRT_EN, SAMPLE_SRT_TR]) {
      const cues = parseSubtitleFile(rawSrt);
      const initialScan = scanSubtitlesAcrossPlatforms(
        cues,
        DEFAULT_SUBTITLE_STYLE,
        profiles,
        DEFAULT_COLLISION_OPTS,
      );

      expect(DEFAULT_SUBTITLE_STYLE.yBottomNorm).toBe(0.72);
      expect(initialScan.totalCues).toBe(4);
      expect(initialScan.collidingCueCount).toBeGreaterThan(0);
      expect(initialScan.worstCue).not.toBeNull();
      expect(initialScan.recommendedYBottomNorm).toBeLessThan(DEFAULT_SUBTITLE_STYLE.yBottomNorm);

      const liftedStyle = autoLiftSubtitleStyle(
        cues,
        DEFAULT_SUBTITLE_STYLE,
        profiles,
        DEFAULT_COLLISION_OPTS,
      );
      const liftedScan = scanSubtitlesAcrossPlatforms(
        cues,
        liftedStyle,
        profiles,
        DEFAULT_COLLISION_OPTS,
      );

      expect(liftedScan.collidingCueCount).toBe(0);
      expect(liftedScan.worstCue).toBeNull();
      expect(liftedStyle.yBottomNorm).toBeCloseTo(initialScan.recommendedYBottomNorm, 6);
    }
  });

  it('round-trips cues via exportSubtitlesAsSrt and writes line positioning in exportSubtitlesAsVtt', () => {
    const cues = parseSubtitleFile(SAMPLE_SRT_TR);
    const exportedSrt = exportSubtitlesAsSrt(cues);
    const roundTripped = parseSubtitleFile(exportedSrt);

    expect(roundTripped).toEqual(cues);
    expect(exportSubtitlesAsSrt([])).toBe('');

    const style = { ...DEFAULT_SUBTITLE_STYLE, yBottomNorm: 0.63, align: 'left' as const };
    const exportedVtt = exportSubtitlesAsVtt(cues, style);

    expect(exportedVtt.startsWith('WEBVTT\n\n')).toBe(true);
    expect(exportedVtt).toContain('line:63% align:left');
    expect(parseSubtitleFile(exportedVtt)).toEqual(cues);
    expect(exportSubtitlesAsVtt([], style)).toBe('WEBVTT\n');
  });
});

describe('temporalScanner', () => {
  it('returns zero spill for a flat dark frame and flags bottom hotZone on high-contrast bottom stripes', () => {
    const width = 90;
    const height = 160;
    const profile = getProfileForMode(PlatformMode.TIKTOK_AD);

    const flatDark = makeSolidFrame(width, height, 10, 10, 10);
    const flatMetrics = analyzeFrameDangerSpill(flatDark, width, height, profile);
    expect(flatMetrics).toEqual({
      topSpill: 0,
      bottomSpill: 0,
      rightSpill: 0,
      spillScore: 0,
      hotZone: 'none',
    });

    const bottomBusy = makeSolidFrame(width, height, 12, 12, 12);
    const bottomStartY = Math.round(profile.bottomDangerTop * height);
    for (let y = bottomStartY; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const isBright = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0;
        const val = isBright ? 255 : 0;
        const p = (y * width + x) * 4;
        bottomBusy[p] = val;
        bottomBusy[p + 1] = val;
        bottomBusy[p + 2] = val;
        bottomBusy[p + 3] = 255;
      }
    }

    const busyMetrics = analyzeFrameDangerSpill(bottomBusy, width, height, profile);
    expect(busyMetrics.hotZone).toBe('bottom');
    expect(busyMetrics.bottomSpill).toBeGreaterThanOrEqual(80);
    expect(busyMetrics.spillScore).toBe(busyMetrics.bottomSpill);
    expect(busyMetrics.topSpill).toBe(0);
    // Sobel 3x3 peeks 1px into the bottom danger band at y = rightColBottom - 1.
    expect(busyMetrics.rightSpill).toBeLessThan(20);
    expect(busyMetrics.rightSpill).toBeLessThan(busyMetrics.bottomSpill);
  });
});

describe('audioAnalyzer', () => {
  it('detects 1.0s leading silence and distinguishes low vs high hook energy', () => {
    const sampleRate = 8000;
    const durationSec = 3;
    const totalSamples = sampleRate * durationSec;

    const silentIntro = new Float32Array(totalSamples);
    for (let i = sampleRate; i < totalSamples; i += 1) {
      silentIntro[i] = 0.08 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const introResult = computeWaveformPeaks(silentIntro, sampleRate, 60);
    expect(introResult.durationSec).toBeCloseTo(durationSec, 6);
    expect(introResult.peaks).toHaveLength(60);
    expect(introResult.hasIntroSilence).toBe(true);
    expect(introResult.introSilenceMs).toBeGreaterThanOrEqual(900);
    expect(introResult.hookEnergyScore).toBeLessThan(20);

    const activeSine = new Float32Array(totalSamples);
    for (let i = 0; i < totalSamples; i += 1) {
      activeSine[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    }

    const activeResult = computeWaveformPeaks(activeSine, sampleRate, 60);
    expect(activeResult.hasIntroSilence).toBe(false);
    expect(activeResult.introSilenceMs).toBe(0);
    expect(activeResult.hookEnergyScore).toBeGreaterThan(40);
    expect(Math.max(...activeResult.peaks)).toBeCloseTo(1, 6);
  });
});
