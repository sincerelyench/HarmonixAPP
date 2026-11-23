/**
 * Speech-energy barge-in while the assistant is replying.
 * Uses RecorderManager PCM frames (not WechatSI) — start only after voice
 * capture for the user turn has stopped, and stop before resuming WechatSI.
 *
 * Thresholds mirror ha2 ImmersiveVoice (arm 500ms, hits≥3 over baseline).
 */

const BARGE_ARM_MS = 500
const FRAME_SIZE_KB = 4

export type BargeInMonitor = {
  start: () => void
  stop: () => void
  isActive: () => boolean
}

export function createBargeInMonitor(onBargeIn: () => void): BargeInMonitor {
  let active = false
  let startedAt = 0
  let baselineSum = 0
  let baselineN = 0
  let bargeHits = 0
  let recorder: WechatMiniprogram.RecorderManager | null = null
  let wired = false

  const rmsFromFrame = (buf: ArrayBuffer): number => {
    const view = new Int16Array(buf)
    if (view.length === 0) return 0
    let sum = 0
    for (let i = 0; i < view.length; i++) {
      const s = (view[i] ?? 0) / 32768
      sum += s * s
    }
    return Math.sqrt(sum / view.length)
  }

  const ensureWired = () => {
    if (wired) return
    wired = true
    recorder = wx.getRecorderManager()
    recorder.onFrameRecorded?.((res: { frameBuffer?: ArrayBuffer; isLastFrame?: boolean }) => {
      if (!active) return
      const frame = res.frameBuffer
      if (!frame || frame.byteLength < 2) return
      const rms = rmsFromFrame(frame)
      const now = Date.now()
      if (!startedAt || now - startedAt < BARGE_ARM_MS) {
        baselineSum += rms
        baselineN += 1
        return
      }
      const avg = baselineN > 0 ? baselineSum / baselineN : 0.02
      if (rms > Math.max(0.12, avg * 3.5)) bargeHits += 1
      else bargeHits = 0
      if (bargeHits >= 3) {
        bargeHits = 0
        active = false
        try {
          recorder?.stop()
        } catch {
          /* ignore */
        }
        try {
          onBargeIn()
        } catch {
          /* ignore */
        }
      }
    })
    recorder.onError((err) => {
      console.warn('[bargeIn] recorder error', err?.errMsg)
      active = false
    })
    // Swallow stop results — we only care about frames for energy.
    recorder.onStop(() => {
      /* ignore */
    })
  }

  return {
    start() {
      ensureWired()
      if (!recorder) return
      active = true
      startedAt = Date.now()
      baselineSum = 0
      baselineN = 0
      bargeHits = 0
      try {
        recorder.start({
          duration: 60000,
          sampleRate: 16000,
          numberOfChannels: 1,
          encodeBitRate: 48000,
          format: 'pcm',
          frameSize: FRAME_SIZE_KB,
        })
      } catch (err) {
        console.warn('[bargeIn] start failed', err)
        active = false
      }
    },
    stop() {
      if (!active && !recorder) return
      active = false
      bargeHits = 0
      try {
        recorder?.stop()
      } catch {
        /* ignore */
      }
    },
    isActive: () => active,
  }
}
