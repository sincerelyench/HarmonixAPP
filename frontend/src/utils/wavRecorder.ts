/** PCM → WAV helpers for Doubao file ASR (not browser webm). */

export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export type WavSession = {
  stream: MediaStream;
  stop: () => Promise<Blob>;
  /** Take the audio gathered so far and keep the mic open. */
  cutWav: () => Blob;
};

export async function startWavSession(
  stream: MediaStream,
  onSamples?: (samples: Float32Array, sampleRate: number) => void,
): Promise<WavSession> {
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Ctx = window.AudioContext || w.webkitAudioContext;
  if (!Ctx) throw new Error("AudioContext unavailable");

  const ctx = new Ctx({ sampleRate: 16000 });
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      /* ignore */
    }
  }
  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  let chunks: Float32Array[] = [];

  const mergeChunks = () => {
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const merged = new Float32Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return merged;
  };

  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    const copy = new Float32Array(input);
    chunks.push(copy);
    onSamples?.(copy, ctx.sampleRate || 16000);
  };
  source.connect(processor);
  processor.connect(mute);
  mute.connect(ctx.destination);

  return {
    stream,
    cutWav: () => {
      const sampleRate = ctx.sampleRate || 16000;
      const merged = mergeChunks();
      chunks = [];
      return encodeWav(merged, sampleRate);
    },
    stop: async () => {
      try {
        processor.disconnect();
        source.disconnect();
        mute.disconnect();
      } catch {
        /* ignore */
      }
      const sampleRate = ctx.sampleRate || 16000;
      try {
        await ctx.close();
      } catch {
        /* ignore */
      }
      stream.getTracks().forEach((t) => t.stop());
      return encodeWav(mergeChunks(), sampleRate);
    },
  };
}
