/**
 * WechatSI speech recognition (ha2).
 *
 * Plugin id: wx069ba97219f66d99, alias `WechatSI` in app.json.
 *
 * Note: English docs list `onRecognize` for interim results, but WeChat community
 * reports it is broken on 0.3.5+ (only `onStop` returns text). Callers should use
 * short-duration chunks + restart for progressive UI; still wire `onRecognize` in
 * case a build still fires it.
 */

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
  onRecognize?: ((res: { result?: string } | string) => void) | null
}

type WechatSIPlugin = {
  getRecordRecognitionManager: () => RecoManager
}

let manager: RecoManager | null = null
let active = false
let probedOk: boolean | null = null
let lastProbeDetail = ''

export function getLiveSpeechProbeDetail(): string {
  return lastProbeDetail
}

function extractResult(res: unknown): string {
  if (res == null) return ''
  if (typeof res === 'string') return res.trim()
  if (typeof res === 'object') {
    const o = res as Record<string, unknown>
    for (const key of ['result', 'text', 'transcript', 'recognizeresult']) {
      const c = o[key]
      if (typeof c === 'string' && c.trim()) return c.trim()
    }
  }
  return ''
}

export function isLiveSpeechAvailable(): boolean {
  if (probedOk === true && manager) return true
  try {
    if (typeof requirePlugin !== 'function') {
      lastProbeDetail = 'requirePlugin missing'
      probedOk = false
      return false
    }
    const plugin = requirePlugin('WechatSI') as WechatSIPlugin
    if (!plugin || typeof plugin.getRecordRecognitionManager !== 'function') {
      lastProbeDetail = 'WechatSI loaded but getRecordRecognitionManager missing'
      probedOk = false
      return false
    }
    manager = plugin.getRecordRecognitionManager()
    probedOk = !!manager
    lastProbeDetail = probedOk
      ? `WechatSI ok; onRecognize=${typeof manager?.onRecognize}`
      : 'getRecordRecognitionManager returned null'
    console.log('[liveSpeech] probe', lastProbeDetail)
    return probedOk
  } catch (err) {
    lastProbeDetail = err instanceof Error ? err.message : String(err)
    console.warn('[liveSpeech] WechatSI unavailable:', err)
    probedOk = false
    manager = null
    return false
  }
}

export function resetLiveSpeechProbe(): void {
  probedOk = null
  manager = null
  lastProbeDetail = ''
}

/**
 * Start one recognition segment.
 * Prefer duration ≤ 5000 for progressive chunk UI when onRecognize is dead.
 */
export function startLiveSpeech(
  cbs: LiveSpeechCallbacks,
  opts?: { duration?: number },
): boolean {
  if (!isLiveSpeechAvailable() || !manager) {
    resetLiveSpeechProbe()
    if (!isLiveSpeechAvailable() || !manager) return false
  }
  const m = manager
  active = true
  let startedUi = false

  const notifyStart = () => {
    if (!active || startedUi) return
    startedUi = true
    cbs.onStart?.()
  }

  m.onStart = () => notifyStart()

  const onRecognizeHandler = (res: { result?: string } | string) => {
    if (!active) return
    notifyStart()
    const text = extractResult(res)
    if (text) {
      console.log('[liveSpeech] interim(onRecognize)', text.slice(0, 80))
      cbs.onInterim?.(text)
    }
  }
  m.onRecognize = onRecognizeHandler

  m.onStop = (res) => {
    active = false
    const text = extractResult(res)
    console.log('[liveSpeech] final(onStop)', text.slice(0, 80), 'file=', !!res?.tempFilePath)
    cbs.onFinal?.({ text, tempFilePath: res?.tempFilePath })
  }

  m.onError = (res) => {
    const code = res?.retcode
    console.warn('[liveSpeech] error', code, res?.msg)
    if (code === -30012) {
      active = false
      cbs.onFinal?.({ text: '' })
      return
    }
    if (code === -30011) {
      // already recognizing — keep session
      active = true
      notifyStart()
      return
    }
    active = false
    if (code === -30009 || code === -30010) resetLiveSpeechProbe()
    cbs.onError?.(res?.msg || `语音识别失败${code != null ? ` (${code})` : ''}`)
  }

  try {
    // Official max 60000; short chunks enable progressive captions without onRecognize.
    const duration = Math.min(Math.max(opts?.duration ?? 3000, 1000), 60000)
    m.start({ duration, lang: 'zh_CN' })
    notifyStart()
    return true
  } catch (err) {
    active = false
    resetLiveSpeechProbe()
    console.warn('[liveSpeech] start failed:', err)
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
