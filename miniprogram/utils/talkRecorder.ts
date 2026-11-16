/** One take of speech for dialogue mode. Not a live caption / voice-to-text composer. */

type Recorder = {
  start: (opts: Record<string, unknown>) => void
  stop: () => void
  onStop: (cb: (res: { tempFilePath?: string }) => void) => void
  onError: (cb: (err: { errMsg?: string }) => void) => void
}

type Pending = {
  resolve: (path: string) => void
  reject: (err: Error) => void
  cancelled: boolean
}

let recorder: Recorder | null = null
let pending: Pending | null = null

function getRecorder(): Recorder {
  if (!recorder) {
    recorder = wx.getRecorderManager() as unknown as Recorder
    recorder.onStop((res) => {
      const current = pending
      pending = null
      if (!current || current.cancelled) return
      if (!res.tempFilePath) current.reject(new Error('没有录到声音'))
      else current.resolve(res.tempFilePath)
    })
    recorder.onError((err) => {
      const current = pending
      pending = null
      if (!current || current.cancelled) return
      current.reject(new Error(err.errMsg || '录音失败'))
    })
  }
  return recorder
}

export function recordOneTake(): {
  start: () => void
  stop: () => Promise<string>
  cancel: () => void
} {
  const rec = getRecorder()
  let promise: Promise<string> | null = null

  return {
    start() {
      if (pending && !pending.cancelled) {
        pending.cancelled = true
        try { rec.stop() } catch { /* ignore */ }
      }
      promise = new Promise((resolve, reject) => {
        pending = { resolve, reject, cancelled: false }
      })
      rec.start({
        duration: 60000,
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
        format: 'mp3',
      })
    },
    stop() {
      try { rec.stop() } catch { /* already stopped */ }
      return promise ?? Promise.reject(new Error('还没有开始说'))
    },
    cancel() {
      if (pending) pending.cancelled = true
      try { rec.stop() } catch { /* ignore */ }
    },
  }
}
