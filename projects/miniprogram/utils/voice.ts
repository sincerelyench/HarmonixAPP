import { asrFromBase64 } from '../api/ai'
import { toast } from './toast'
import { normalizeAsrTranscript } from './asrText'
import { createDuplexTalk, type DuplexTalk } from './duplexTalk'

export type VoiceRecorderCallbacks = {
  onTranscript: (text: string) => void
  /** Shown while the mic stays open. Does not invent speech. */
  onInterim?: (text: string) => void
  onStart?: () => void
  /** User started a phrase, including while the assistant is still replying. */
  onSpeechStart?: () => void
  onError?: (msg: string) => void
}

export type VoiceRecorder = {
  isRecording: () => boolean
  start: () => void
  stop: () => void
  /** The assistant's voice is playing, so barge-in uses a higher threshold. */
  setAssistantSpeaking: (speaking: boolean) => void
  usesLiveSpeech: () => boolean
}

function readBase64(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().readFile({
      filePath,
      encoding: 'base64',
      success: (res) => {
        const data = typeof res.data === 'string' ? res.data : ''
        if (!data) reject(new Error('录音为空'))
        else resolve(data)
      },
      fail: () => reject(new Error('读取录音失败')),
    })
  })
}

/**
 * One tap keeps the mic open. A pause of about 0.7s sends the phrase.
 * Talking again interrupts the in-flight reply via onSpeechStart.
 */
export function createVoiceRecorder(
  onTranscriptOrOpts: ((text: string) => void) | VoiceRecorderCallbacks,
): VoiceRecorder {
  const cbs: VoiceRecorderCallbacks =
    typeof onTranscriptOrOpts === 'function'
      ? { onTranscript: onTranscriptOrOpts }
      : onTranscriptOrOpts

  let lastText = ''
  let lastAt = 0
  let busy = false

  const talk: DuplexTalk = createDuplexTalk({
    onSpeechStart: () => cbs.onSpeechStart?.(),
    onError: (message) => {
      toast(message)
      cbs.onError?.(message)
    },
    onUtterance: (filePath) => {
      if (busy) return
      busy = true
      void readBase64(filePath)
        .then((base64) => asrFromBase64(base64, 'wav'))
        .then((asr) => {
          const text = normalizeAsrTranscript(asr.text || '')
          if (!text) return
          const now = Date.now()
          if (text === lastText && now - lastAt < 2000) return
          lastText = text
          lastAt = now
          cbs.onTranscript(text)
        })
        .catch((err: Error) => {
          const message = err.message || '语音识别失败'
          if (message.includes('未识别')) return
          toast(message)
          cbs.onError?.(message)
        })
        .finally(() => {
          busy = false
        })
    },
  })

  return {
    isRecording: () => talk.isRunning(),
    setAssistantSpeaking: (speaking) => talk.setAssistantSpeaking(speaking),
    usesLiveSpeech: () => false,
    start() {
      cbs.onStart?.()
      cbs.onInterim?.('正在聆听…')
      talk.start()
    },
    stop() {
      talk.stop()
    },
  }
}
