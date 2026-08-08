/**
 * Live speech recognition for WeChat mini program.
 * Prefers WechatSI plugin (interim + final). Falls back to null so callers
 * can use RecorderManager + /ai/speech-to-text without inventing fake text.
 */
import { logger } from './logger'
import { normalizeAsrTranscript } from './asrText'

export type LiveSpeechFinal = {
  text: string
  tempFilePath?: string
}

export type LiveSpeechCallbacks = {
  onStart?: () => void
  onInterim?: (text: string) => void
  onFinal?: (res: LiveSpeechFinal) => void
  onError?: (msg: string) => void
}

type RecoManager = {
  start: (opts: { duration?: number; lang?: string }) => void
  stop: () => void
  onStart: ((res: { msg?: string }) => void) | null
  onStop: ((res: { result?: string; tempFilePath?: string; duration?: number }) => void) | null
  onError: ((res: { msg?: string; retcode?: number }) => void) | null
  onRecognize?: ((res: { result?: string }) => void) | null
}

type WechatSIPlugin = {
  getRecordRecognitionManager: () => RecoManager
}

let cachedAvailable: boolean | null = null
let manager: RecoManager | null = null
let active = false

export function isLiveSpeechAvailable(): boolean {
  if (cachedAvailable !== null) return cachedAvailable
  try {
    if (typeof requirePlugin !== 'function') {
      cachedAvailable = false
      return false
    }
    const plugin = requirePlugin('WechatSI') as WechatSIPlugin
    if (!plugin || typeof plugin.getRecordRecognitionManager !== 'function') {
      cachedAvailable = false
      return false
    }
    manager = plugin.getRecordRecognitionManager() as RecoManager
    cachedAvailable = !!manager
    return cachedAvailable
  } catch (err) {
    logger.warn('liveSpeech', `WechatSI unavailable: ${String(err)}`)
    cachedAvailable = false
    return false
  }
}

/** Start streaming recognition. Returns false if plugin unavailable / start failed. */
export function startLiveSpeech(
  cbs: LiveSpeechCallbacks,
  opts?: { duration?: number },
): boolean {
  if (!isLiveSpeechAvailable() || !manager) return false
  const m = manager
  active = true

  m.onStart = () => {
    if (!active) return
    cbs.onStart?.()
  }

  // Undocumented but widely supported interim callback on WechatSI.
  m.onRecognize = (res) => {
    if (!active) return
    const text = normalizeAsrTranscript(res?.result || '')
    if (text) cbs.onInterim?.(text)
  }

  m.onStop = (res) => {
    active = false
    const text = normalizeAsrTranscript(res?.result || '')
    cbs.onFinal?.({ text, tempFilePath: res?.tempFilePath })
  }

  m.onError = (res) => {
    active = false
    const code = res?.retcode
    // -30012: stop with no active task — treat as quiet no-op
    if (code === -30012) {
      cbs.onFinal?.({ text: '' })
      return
    }
    cbs.onError?.(res?.msg || `语音识别失败${code != null ? ` (${code})` : ''}`)
  }

  try {
    m.start({ duration: opts?.duration ?? 60000, lang: 'zh_CN' })
    return true
  } catch (err) {
    active = false
    logger.warn('liveSpeech', `start failed: ${String(err)}`)
    cbs.onError?.(err instanceof Error ? err.message : '无法开始语音识别')
    return false
  }
}

export function stopLiveSpeech(): void {
  if (!manager) return
  try {
    manager.stop()
  } catch {
    /* ignore */
  }
}

export function isLiveSpeechActive(): boolean {
  return active
}
