/**
 * Voice capture for root miniprogram.
 * Prefer WechatSI short chunks (~3s) for progressive chat-bubble captions.
 * Lazy-init RecorderManager only for fallback (singleton conflicts with plugin).
 */
import { speechToTextFromFile } from '../api/ai'
import { showError, showToast } from './toast'
import { normalizeAsrTranscript } from './asrText'
import {
  getLiveSpeechProbeDetail,
  isLiveSpeechAvailable,
  startLiveSpeech,
  stopLiveSpeech,
} from './liveSpeech'

export type VoiceRecorderCallbacks = {
  onTranscript: (text: string) => void
  /** Progressive text while capturing. Never invents speech content. */
  onInterim?: (text: string) => void
  onStart?: () => void
  onError?: (msg: string) => void
}

export type VoiceRecorder = {
  isRecording: () => boolean
  start: () => void
  stop: () => void
  /** Stop without emitting a transcript (drops in-progress take). */
  cancel: () => void
  usesLiveSpeech: () => boolean
}

/** WechatSI onRecognize is unreliable on 0.3.5+; use short auto-stop chunks. */
const LIVE_CHUNK_MS = 3000
const CHUNK_GAP_MS = 120

export function createVoiceRecorder(
  onTranscriptOrOpts: ((text: string) => void) | VoiceRecorderCallbacks,
): VoiceRecorder {
  const cbs: VoiceRecorderCallbacks =
    typeof onTranscriptOrOpts === 'function'
      ? { onTranscript: onTranscriptOrOpts }
      : onTranscriptOrOpts

  type FileRecorder = {
    start: (opts: Record<string, unknown>) => void
    stop: () => void
    onStop: (cb: (res: { tempFilePath: string; duration: number }) => void) => void
    onError: (cb: (err: { errMsg: string }) => void) => void
  }
  let fileRecorder: FileRecorder | null = null
  let recording = false
  let usingLive = false
  let wantRecording = false
  let busy = false
  let lastText = ''
  let lastAt = 0
  let warnedFallback = false
  let announcedLive = false
  let committed = ''
  let restartTimer: ReturnType<typeof setTimeout> | null = null
  let chunkAsrSeq = 0
  let cancelled = false

  const clearRestartTimer = () => {
    if (restartTimer) {
      clearTimeout(restartTimer)
      restartTimer = null
    }
  }

  const emitTranscript = (text: string) => {
    if (cancelled) return
    const normalized = normalizeAsrTranscript(text || '')
    if (!normalized) {
      showToast('未识别到语音，请重试或改用文字')
      cbs.onError?.('未识别到语音')
      return
    }
    const now = Date.now()
    if (normalized === lastText && now - lastAt < 2000) return
    lastText = normalized
    lastAt = now
    cbs.onTranscript(normalized)
  }

  const publishProgress = (chunkPartial: string) => {
    const show = chunkPartial
      ? committed
        ? `${committed}${chunkPartial}`
        : chunkPartial
      : committed || '正在聆听…'
    cbs.onInterim?.(show)
  }

  const asrFromTempFile = (tempFilePath: string) => {
    if (busy || cancelled) return
    busy = true
    wx.showLoading({ title: '识别中…', mask: true })
    void speechToTextFromFile(tempFilePath)
      .then((text) => {
        if (!cancelled) emitTranscript(text)
      })
      .catch((e) => {
        if (cancelled) return
        const msg = e instanceof Error ? e.message : '语音识别失败'
        showError(msg)
        cbs.onError?.(msg)
      })
      .finally(() => {
        busy = false
        wx.hideLoading()
      })
  }

  /** Background ASR for one live chunk when plugin onStop has no text. */
  const asrChunkQuiet = (tempFilePath: string): Promise<string> => {
    const seq = ++chunkAsrSeq
    return speechToTextFromFile(tempFilePath)
      .then((text) => (seq === chunkAsrSeq || wantRecording ? text : ''))
      .catch(() => '')
  }

  const ensureFileRecorder = () => {
    if (fileRecorder) return fileRecorder
    const recorder = wx.getRecorderManager()
    recorder.onStop((res) => {
      if (usingLive) return
      recording = false
      wantRecording = false
      if (cancelled) return
      asrFromTempFile(res.tempFilePath)
    })
    recorder.onError((err) => {
      if (usingLive) return
      recording = false
      wantRecording = false
      busy = false
      const msg = err.errMsg || '录音失败'
      showError(msg)
      cbs.onError?.(msg)
    })
    fileRecorder = recorder
    return recorder
  }

  const startRecorderFallback = () => {
    usingLive = false
    recording = true
    wantRecording = true
    committed = ''
    cbs.onStart?.()
    cbs.onInterim?.('正在聆听…')
    if (!warnedFallback) {
      warnedFallback = true
      const detail = getLiveSpeechProbeDetail()
      showToast(detail ? `实时插件不可用，松手后出字` : '实时识别不可用，松手后出字')
      console.warn('[voice] fallback recorder; probe=', detail)
    }
    ensureFileRecorder().start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    })
  }

  const finishLiveSession = (lastTempPath?: string) => {
    recording = false
    usingLive = false
    wantRecording = false
    clearRestartTimer()
    if (cancelled) {
      committed = ''
      return
    }
    const text = normalizeAsrTranscript(committed)
    if (text) {
      emitTranscript(text)
      committed = ''
      return
    }
    if (lastTempPath) {
      asrFromTempFile(lastTempPath)
      return
    }
    showToast('未识别到语音，请重试或改用文字')
    cbs.onError?.('未识别到语音')
  }

  const scheduleRestartOrFinish = (lastTempPath?: string) => {
    publishProgress('')
    if (wantRecording) {
      clearRestartTimer()
      restartTimer = setTimeout(() => {
        restartTimer = null
        if (!wantRecording) return
        if (!startLiveChunk()) {
          finishLiveSession(lastTempPath)
        }
      }, CHUNK_GAP_MS)
      return
    }
    finishLiveSession(lastTempPath)
  }

  const appendChunkText = (chunkText: string) => {
    const t = normalizeAsrTranscript(chunkText)
    if (t) {
      committed = committed ? `${committed}${t}` : t
    }
  }

  const startLiveChunk = (): boolean => {
    if (!wantRecording) return false
    usingLive = true
    recording = true
    const ok = startLiveSpeech(
      {
        onStart: () => {
          cbs.onStart?.()
          if (!committed) cbs.onInterim?.('正在聆听…')
          else publishProgress('')
        },
        onInterim: (partial) => {
          if (!wantRecording || !usingLive) return
          publishProgress(partial)
        },
        onFinal: (res) => {
          if (res.text) {
            appendChunkText(res.text)
            scheduleRestartOrFinish(res.tempFilePath)
            return
          }
          // Plugin often returns empty result on short chunks; ASR the file for progressive UI.
          if (res.tempFilePath && wantRecording) {
            void asrChunkQuiet(res.tempFilePath).then((t) => {
              appendChunkText(t)
              scheduleRestartOrFinish(res.tempFilePath)
            })
            return
          }
          scheduleRestartOrFinish(res.tempFilePath)
        },
        onError: (msg) => {
          console.warn('[voice] live chunk error:', msg)
          if (wantRecording && committed) {
            wantRecording = false
            finishLiveSession()
            return
          }
          usingLive = false
          recording = false
          wantRecording = false
          clearRestartTimer()
          startRecorderFallback()
        },
      },
      { duration: LIVE_CHUNK_MS },
    )
    return ok
  }

  const beginLive = (): boolean => {
    if (!isLiveSpeechAvailable()) return false
    wantRecording = true
    usingLive = true
    recording = true
    committed = ''
    chunkAsrSeq = 0
    cbs.onStart?.()
    cbs.onInterim?.('正在聆听…')
    if (!announcedLive) {
      announcedLive = true
      console.log('[voice] WechatSI chunked live', getLiveSpeechProbeDetail())
    }
    return startLiveChunk()
  }

  const beginCapture = () => {
    if (recording || wantRecording) return
    cancelled = false
    if (beginLive()) return
    startRecorderFallback()
  }

  return {
    isRecording: () => recording || wantRecording,
    usesLiveSpeech: () => usingLive,
    start() {
      wx.getSetting({
        success(setting) {
          const ok = setting.authSetting['scope.record']
          if (ok === false) {
            showToast('请在设置中开启麦克风权限')
            wx.openSetting({})
            return
          }
          if (ok) {
            beginCapture()
            return
          }
          wx.authorize({
            scope: 'scope.record',
            success: beginCapture,
            fail: () => showToast('需要麦克风权限才能语音输入'),
          })
        },
        fail: () => {
          wx.authorize({
            scope: 'scope.record',
            success: beginCapture,
            fail: () => beginCapture(),
          })
        },
      })
    },
    stop() {
      if (!recording && !wantRecording) return
      cancelled = false
      wantRecording = false
      if (usingLive) {
        clearRestartTimer()
        stopLiveSpeech()
        return
      }
      try {
        fileRecorder?.stop()
      } catch {
        /* ignore */
      }
    },
    cancel() {
      if (!recording && !wantRecording) return
      cancelled = true
      wantRecording = false
      committed = ''
      clearRestartTimer()
      if (usingLive) {
        try {
          stopLiveSpeech()
        } catch {
          /* ignore */
        }
        recording = false
        usingLive = false
        return
      }
      try {
        fileRecorder?.stop()
      } catch {
        /* ignore */
      }
      recording = false
    },
  }
}
