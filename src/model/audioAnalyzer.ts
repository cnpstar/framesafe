export interface AudioAnalysisResult {
  durationSec: number;
  peaks: number[];
  hasIntroSilence: boolean;
  introSilenceMs: number;
  hookEnergyScore: number;
  avgRms: number;
  peakAmplitude: number;
}

const SILENCE_THRESHOLD = 0.015;
const INTRO_SILENCE_WARN_MS = 650;
const HOOK_WINDOW_SEC = 3.0;
const HOOK_RMS_FULL_SCALE = 0.35;

export function computeWaveformPeaks(
  channelData: Float32Array,
  sampleRate: number,
  buckets = 96,
): AudioAnalysisResult {
  const safeBuckets = Math.max(1, Math.floor(Number.isFinite(buckets) ? buckets : 96));

  if (!channelData || channelData.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return {
      durationSec: 0,
      peaks: new Array<number>(safeBuckets).fill(0),
      hasIntroSilence: false,
      introSilenceMs: 0,
      hookEnergyScore: 0,
      avgRms: 0,
      peakAmplitude: 0,
    };
  }

  const len = channelData.length;
  const durationSec = len / sampleRate;

  let sumSq = 0;
  let peakAmplitude = 0;
  let firstActiveIndex = -1;

  for (let i = 0; i < len; i++) {
    const sample = Number.isFinite(channelData[i]) ? channelData[i] : 0;
    const abs = Math.abs(sample);
    sumSq += sample * sample;
    if (abs > peakAmplitude) {
      peakAmplitude = abs;
    }
    if (firstActiveIndex === -1 && abs >= SILENCE_THRESHOLD) {
      firstActiveIndex = i;
    }
  }

  const avgRms = Math.sqrt(sumSq / len);
  const leadingSilentSamples = firstActiveIndex === -1 ? len : firstActiveIndex;
  const introSilenceMs = Math.round((leadingSilentSamples / sampleRate) * 1000);
  const hasIntroSilence = introSilenceMs >= INTRO_SILENCE_WARN_MS;

  const hookSampleCount = Math.min(len, Math.max(1, Math.round(sampleRate * HOOK_WINDOW_SEC)));
  let hookSumSq = 0;
  for (let i = 0; i < hookSampleCount; i++) {
    const sample = Number.isFinite(channelData[i]) ? channelData[i] : 0;
    hookSumSq += sample * sample;
  }
  const hookRms = Math.sqrt(hookSumSq / hookSampleCount);
  const hookEnergyScore = Math.min(100, Math.round((hookRms / HOOK_RMS_FULL_SCALE) * 100));

  const peaks: number[] = new Array<number>(safeBuckets);
  for (let b = 0; b < safeBuckets; b++) {
    const start = Math.floor((b * len) / safeBuckets);
    const end = Math.max(start + 1, Math.floor(((b + 1) * len) / safeBuckets));
    let bucketPeak = 0;

    for (let i = start; i < end && i < len; i++) {
      const sample = Number.isFinite(channelData[i]) ? channelData[i] : 0;
      const abs = Math.abs(sample);
      if (abs > bucketPeak) {
        bucketPeak = abs;
      }
    }

    peaks[b] = peakAmplitude > 0 ? Math.min(1, bucketPeak / peakAmplitude) : 0;
  }

  return {
    durationSec,
    peaks,
    hasIntroSilence,
    introSilenceMs,
    hookEnergyScore,
    avgRms,
    peakAmplitude,
  };
}

function mixToMono(audioBuffer: AudioBuffer): Float32Array {
  const { numberOfChannels, length } = audioBuffer;
  if (numberOfChannels <= 1) {
    return audioBuffer.getChannelData(0);
  }

  const mono = new Float32Array(length);
  for (let ch = 0; ch < numberOfChannels; ch++) {
    const channel = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += channel[i] / numberOfChannels;
    }
  }
  return mono;
}

export async function analyzeMediaFileAudio(
  source: File | string,
): Promise<AudioAnalysisResult | null> {
  if (typeof window === 'undefined') return null;

  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return null;

  let ctx: AudioContext | null = null;

  try {
    let arrayBuffer: ArrayBuffer;
    if (typeof source === 'string') {
      const response = await fetch(source);
      if (!response.ok) return null;
      arrayBuffer = await response.arrayBuffer();
    } else {
      arrayBuffer = await source.arrayBuffer();
    }

    if (arrayBuffer.byteLength === 0) return null;

    ctx = new AudioContextCtor();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const mono = mixToMono(audioBuffer);
    return computeWaveformPeaks(mono, audioBuffer.sampleRate, 96);
  } catch {
    return null;
  } finally {
    if (ctx && ctx.state !== 'closed') {
      await ctx.close().catch(() => undefined);
    }
  }
}
