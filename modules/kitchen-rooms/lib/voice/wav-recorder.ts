/**
 * Lightweight browser PCM-to-WAV voice recorder supporting WhatsApp-style
 * pause/resume, live waveform amplitude levels, and instant pre-send playback.
 */

export interface RecordedVoiceResult {
  blob: Blob;
  url: string;
  durationSec: number;
  peaks: number[];
}

function encodePcm16Wav(chunks: Float32Array[], sampleRate: number): Blob {
  const totalSamples = chunks.reduce((sum, c) => sum + c.length, 0);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, "WAVE");

  // fmt subchunk
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample

  // data subchunk
  writeStr(36, "data");
  view.setUint32(40, totalSamples * 2, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const clamped = Math.max(-1, Math.min(1, chunk[i]));
      view.setInt16(
        offset,
        clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
        true,
      );
      offset += 2;
    }
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export function normalizeWaveformPeaks(rawPeaks: number[], barCount = 28): number[] {
  if (rawPeaks.length === 0) {
    return Array.from({ length: barCount }, () => 0.18);
  }
  const result: number[] = [];
  for (let i = 0; i < barCount; i++) {
    const start = Math.floor((i * rawPeaks.length) / barCount);
    const end = Math.max(start + 1, Math.floor(((i + 1) * rawPeaks.length) / barCount));
    let maxVal = 0;
    for (let j = start; j < end && j < rawPeaks.length; j++) {
      if (rawPeaks[j] > maxVal) maxVal = rawPeaks[j];
    }
    result.push(Math.max(0.15, Math.min(1, maxVal)));
  }
  return result;
}

export class WavVoiceRecorder {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private chunks: Float32Array[] = [];
  private peaks: number[] = [];
  private sampleRate = 16000;
  private isPaused = false;
  private isClosed = false;
  private onLevel?: (peak: number, durationSec: number) => void;

  constructor(onLevel?: (peak: number, durationSec: number) => void) {
    this.onLevel = onLevel;
  }

  public async start(): Promise<void> {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window === "undefined"
    ) {
      throw new Error("Audio recording is not supported in this browser.");
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    this.stream = stream;
    this.audioCtx = ctx;
    this.sampleRate = ctx.sampleRate || 16000;
    this.chunks = [];
    this.peaks = [];
    this.isPaused = false;
    this.isClosed = false;

    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(2048, 1, 1);
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;

    processor.onaudioprocess = (event) => {
      if (this.isPaused || this.isClosed) return;
      const input = event.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(input));

      let sumSq = 0;
      for (let i = 0; i < input.length; i++) {
        sumSq += input[i] * input[i];
      }
      const rms = Math.sqrt(sumSq / Math.max(1, input.length));
      const peak = Math.max(0.12, Math.min(1, rms * 5.5));
      this.peaks.push(peak);
      this.onLevel?.(peak, this.getDurationSec());
    };

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(ctx.destination);

    this.source = source;
    this.processor = processor;
    this.silentGain = silentGain;
  }

  public getDurationSec(): number {
    const totalSamples = this.chunks.reduce((sum, c) => sum + c.length, 0);
    return totalSamples / Math.max(1, this.sampleRate);
  }

  public pause(): RecordedVoiceResult {
    this.isPaused = true;
    return this.buildResult();
  }

  public resume(): void {
    if (!this.isClosed) {
      this.isPaused = false;
    }
  }

  public buildResult(): RecordedVoiceResult {
    const blob = encodePcm16Wav(this.chunks, this.sampleRate);
    const url = URL.createObjectURL(blob);
    return {
      blob,
      url,
      durationSec: this.getDurationSec(),
      peaks: normalizeWaveformPeaks(this.peaks, 28),
    };
  }

  public stop(): RecordedVoiceResult {
    const result = this.buildResult();
    this.cleanup();
    return result;
  }

  public cancel(): void {
    this.chunks = [];
    this.peaks = [];
    this.cleanup();
  }

  private cleanup(): void {
    this.isClosed = true;
    try {
      this.processor?.disconnect();
    } catch {}
    try {
      this.source?.disconnect();
    } catch {}
    try {
      this.silentGain?.disconnect();
    } catch {}
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
    }
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {}
    }
    this.processor = null;
    this.source = null;
    this.silentGain = null;
    this.stream = null;
    this.audioCtx = null;
  }
}
