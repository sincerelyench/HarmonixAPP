/** Always-on mic: a short pause sends one phrase; speech can start while the assistant is talking. */

export type DuplexTalk = {
  start: () => void
  stop: () => void
  isRunning: () => boolean
  setAssistantSpeaking: (speaking: boolean) => void
}

type Handlers = {
  onSpeechStart?: () => void
  onUtterance: (filePath: string) => void
  onError?: (message: string) => void
}

type FrameRecorder = {
  start: (opts: Record<string, unknown>) => void
  stop: () => void
  onFrameRecorded: (cb: (res: { frameBuffer: ArrayBuffer }) => void) => void
  onStop: (cb: () => void) => void
  onError: (cb: (err: { errMsg?: string }) => void) => void
}

const SAMPLE_RATE = 16000

function pcmToFloat(buffer: ArrayBuffer): Float32Array {
  const view = new DataView(buffer)
  const count = Math.floor(buffer.byteLength / 2)
  const out = new Float32Array(count)
  for (let i = 0; i < count; i++) out[i] = view.getInt16(i * 2, true) / 32768
  return out
}

function rmsOf(samples: Float32Array): number {
  if (!samples.length) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

function concatFloat(parts: Float32Array[]): Float32Array {
  let total = 0
  for (const part of parts) total += part.length
  const out = new Float32Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const dataSize = samples.length * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i))
  }
  write(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, dataSize, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i] || 0))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }
  return buffer
}

function writeWav(samples: Float32Array): Promise<string> {
  const path = `${wx.env.USER_DATA_PATH}/duplex-${Date.now()}.wav`
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath: path,
      data: encodeWav(samples, SAMPLE_RATE),
      success: () => resolve(path),
      fail: () => reject(new Error('保存语音失败')),
    })
  })
}

export function createDuplexTalk(handlers: Handlers): DuplexTalk {
  let running = false
  let assistantSpeaking = false
  let recorder: FrameRecorder | null = null
  let openedAt = 0
  let phase: 'wait' | 'talk' = 'wait'
  let speechMs = 0
  let silenceMs = 0
  let noise = 0.008
  let preroll: Float32Array[] = []
  let phrase: Float32Array[] = []
  let phraseSamples = 0

  const resetPhrase = () => {
    phase = 'wait'
    speechMs = 0
    silenceMs = 0
    preroll = []
    phrase = []
    phraseSamples = 0
  }

  const pushPreroll = (frame: Float32Array) => {
    preroll.push(frame)
    let total = 0
    for (const part of preroll) total += part.length
    const keep = Math.floor(0.24 * SAMPLE_RATE)
    while (preroll.length > 1 && total - preroll[0].length >= keep) {
      total -= preroll[0].length
      preroll.shift()
    }
  }

  const finishPhrase = () => {
    const audio = concatFloat(phrase)
    resetPhrase()
    if (audio.length < SAMPLE_RATE * 0.2) return
    void writeWav(audio)
      .then((path) => {
        if (running) handlers.onUtterance(path)
      })
      .catch((err: Error) => handlers.onError?.(err.message || '保存语音失败'))
  }

  const onFrame = (frameBuffer: ArrayBuffer) => {
    if (!running || !frameBuffer || frameBuffer.byteLength < 2) return
    const frame = pcmToFloat(frameBuffer)
    const rms = rmsOf(frame)
    const dt = (frame.length / SAMPLE_RATE) * 1000
    if (phase === 'wait' && Date.now() - openedAt < 400) {
      pushPreroll(frame)
      return
    }
    const talking = phase === 'talk'
    if (!talking && !assistantSpeaking) noise = noise * 0.98 + rms * 0.02
    const floor = Math.max(0.018, noise * 3)
    const loud = assistantSpeaking && !talking
    const level = loud ? Math.max(0.06, floor * 1.8) : floor
    const minSpeech = loud ? 420 : 260
    if (!talking) {
      pushPreroll(frame)
      if (rms >= level) speechMs += dt
      else speechMs = 0
      if (speechMs >= minSpeech) {
        phase = 'talk'
        silenceMs = 0
        phrase = preroll.slice()
        phraseSamples = phrase.reduce((n, part) => n + part.length, 0)
        preroll = []
        handlers.onSpeechStart?.()
      }
      return
    }
    phrase.push(frame)
    phraseSamples += frame.length
    if (rms >= floor) silenceMs = 0
    else silenceMs += dt
    const elapsed = (phraseSamples / SAMPLE_RATE) * 1000
    if (silenceMs >= 680 || elapsed >= 22000) finishPhrase()
  }

  const openRecorder = () => {
    const rec = wx.getRecorderManager() as unknown as FrameRecorder
    recorder = rec
    rec.onFrameRecorded((res) => onFrame(res.frameBuffer))
    rec.onStop(() => {
      if (!running) return
      try {
        rec.start({
          duration: 600000,
          sampleRate: SAMPLE_RATE,
          numberOfChannels: 1,
          encodeBitRate: 48000,
          format: 'pcm',
          frameSize: 2,
        })
      } catch (err) {
        running = false
        handlers.onError?.(err instanceof Error ? err.message : '录音中断')
      }
    })
    rec.onError((err) => {
      running = false
      handlers.onError?.(err.errMsg || '录音失败')
    })
    openedAt = Date.now()
    resetPhrase()
    rec.start({
      duration: 600000,
      sampleRate: SAMPLE_RATE,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'pcm',
      frameSize: 2,
    })
  }

  return {
    isRunning: () => running,
    setAssistantSpeaking(speaking: boolean) {
      assistantSpeaking = speaking
    },
    start() {
      if (running) return
      running = true
      wx.getSetting({
        success: (res) => {
          if (!running) return
          const allowed = !!res.authSetting['scope.record']
          if (allowed) {
            openRecorder()
            return
          }
          wx.authorize({
            scope: 'scope.record',
            success: () => {
              if (running) openRecorder()
            },
            fail: () => {
              running = false
              handlers.onError?.('需要麦克风权限才能对话')
            },
          })
        },
        fail: () => {
          running = false
          handlers.onError?.('无法确认麦克风权限')
        },
      })
    },
    stop() {
      running = false
      resetPhrase()
      try {
        recorder?.stop()
      } catch {
        /* already stopped */
      }
    },
  }
}
