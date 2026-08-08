import { asrFromBase64 } from '../api/ai'
import { toast } from './toast'
import { normalizeAsrTranscript } from './asrText'
import { isLiveSpeechAvailable, startLiveSpeech, stopLiveSpeech } from './liveSpeech'

export type VoiceRecorderCallbacks = {
  onTranscript: (text: string) => void
  /** Streaming interim text from WechatSI when available. Never invents text. */
  onInterim?: (text: string) => void
  onStart?: () => void
  onError?: (msg: string) => void
}

export type VoiceRecorder = {
  isRecording: () => boolean
  start: () => void
  stop: () => void
  /** true when WechatSI path is active for current take */
  usesLiveSpeech: () => boolean
}

/**
 * Voice capture with WechatSI interim when available;
 * otherwise RecorderManager → base64 → ha2 /api/asr (honest「正在聆听…」only).
 */
export function createVoiceRecorder(
  onTranscriptOrOpts: ((text: string) => void) | VoiceRecorderCallbacks,
): VoiceRecorder {
  const cbs: VoiceRecorderCallbacks =
    typeof onTranscriptOrOpts === 'function'
      ? { onTranscript: onTranscriptOrOpts }
      : onTranscriptOrOpts

  const recorder = wx.getRecorderManager()
  let recording = false
  let usingLive = false
  let busy = false
  let lastText = ''
  let lastAt = 0

  const emitTranscript = (text: string) => {
    const normalized = normalizeAsrTranscript(text || '')
    if (!normalized) {
      toast('未识别到语音，请重试或改用文字')
      cbs.onError?.('未识别到语音')
      return
    }
    const now = Date.now()
    if (normalized === lastText && now - lastAt < 2000) return
    lastText = normalized
    lastAt = now
    cbs.onTranscript(normalized)
  }

  const asrFromTempFile = (tempFilePath: string) => {
    if (busy) return
    busy = true
    wx.showLoading({ title: '识别中…', mask: true })
    wx.getFileSystemManager().readFile({
      filePath: tempFilePath,
      encoding: 'base64',
      success: async (fileRes) => {
        try {
          const base64 = typeof fileRes.data === 'string' ? fileRes.data : ''
          if (!base64) {
            toast('录音为空')
            return
          }
          const asr = await asrFromBase64(base64, 'mp3')
          const text = normalizeAsrTranscript(asr.text || '')
          if (!text) {
            toast(asr.error || '未识别到语音，请重试或改用文字')
            return
          }
          emitTranscript(text)
        } catch (e) {
          const msg = e instanceof Error ? e.message : '语音识别失败'
          toast(msg)
          cbs.onError?.(msg)
        } finally {
          busy = false
          wx.hideLoading()
        }
      },
      fail: () => {
        busy = false
        wx.hideLoading()
        toast('读取录音失败')
        cbs.onError?.('读取录音失败')
      },
    })
  }

  recorder.onStop((res) => {
    if (usingLive) return
    recording = false
    asrFromTempFile(res.tempFilePath)
  })

  recorder.onError((err) => {
    if (usingLive) return
    recording = false
    busy = false
    const msg = err.errMsg || '录音失败'
    toast(msg)
    cbs.onError?.(msg)
  })

  const startRecorderFallback = () => {
    usingLive = false
    recording = true
    cbs.onStart?.()
    // Honest placeholder only — no fake interim characters.
    cbs.onInterim?.('正在聆听…')
    recorder.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3',
    })
  }

  const startLive = (): boolean => {
    if (!isLiveSpeechAvailable()) return false
    usingLive = true
    recording = true
    const ok = startLiveSpeech(
      {
        onStart: () => {
          cbs.onStart?.()
          cbs.onInterim?.('正在聆听…')
        },
        onInterim: (text) => {
          if (!recording || !usingLive) return
          if (text) cbs.onInterim?.(text)
        },
        onFinal: (res) => {
          recording = false
          usingLive = false
          if (res.text) {
            emitTranscript(res.text)
          } else if (res.tempFilePath) {
            asrFromTempFile(res.tempFilePath)
          } else {
            toast('未识别到语音，请重试或改用文字')
          }
        },
        onError: (msg) => {
          recording = false
          usingLive = false
          // Fall back to file recorder for this take if live path fails mid-flight.
          console.warn('[voice] liveSpeech error, falling back to recorder:', msg)
          startRecorderFallback()
        },
      },
      { duration: 60000 },
    )
    if (!ok) {
      recording = false
      usingLive = false
      return false
    }
    return true
  }

  return {
    isRecording: () => recording,
    usesLiveSpeech: () => usingLive,
    start() {
      wx.getSetting({
        success(setting) {
          const ok = setting.authSetting['scope.record']
          const begin = () => {
            if (startLive()) return
            startRecorderFallback()
          }
          if (ok === false) {
            toast('请在设置中开启麦克风权限')
            wx.openSetting({})
            return
          }
          if (ok) {
            begin()
            return
          }
          wx.authorize({
            scope: 'scope.record',
            success: begin,
            fail: () => toast('需要麦克风权限才能语音输入'),
          })
        },
      })
    },
    stop() {
      if (!recording) return
      if (usingLive) {
        stopLiveSpeech()
        return
      }
      recorder.stop()
    },
  }
}
