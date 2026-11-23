/**
 * Doubao TTS playback for root miniprogram (InnerAudioContext).
 * Mirrors ha2 `createReplySpeaker` / `playHa2Tts`: speak first clause as soon
 * as stream text arrives; queue the rest. Fail soft — text UI still works.
 */
import { API_BASE_URL } from '../api/client'
import { store } from '../store/store'
import { IOS_DEFAULT_TTS_SPEAKER } from './ttsSpeaker'

type InnerAudio = {
  src: string
  autoplay: boolean
  stop: () => void
  destroy: () => void
  onEnded: (cb: () => void) => void
  onError: (cb: (err: { errMsg?: string }) => void) => void
  onStop: (cb: () => void) => void
}

let activeAudio: InnerAudio | null = null
let activeTempPath: string | null = null

function userDataPath(): string {
  try {
    const env = (wx as { env?: { USER_DATA_PATH?: string } }).env
    return env?.USER_DATA_PATH || ''
  } catch {
    return ''
  }
}

function stopActiveAudio() {
  try {
    activeAudio?.stop()
  } catch {
    /* ignore */
  }
  try {
    activeAudio?.destroy()
  } catch {
    /* ignore */
  }
  activeAudio = null
  if (activeTempPath) {
    try {
      wx.getFileSystemManager().unlink({ filePath: activeTempPath })
    } catch {
      /* ignore */
    }
    activeTempPath = null
  }
}

export function stopAllTtsPlayback() {
  stopActiveAudio()
}

function writeBase64Mp3(audioBase64: string): Promise<string> {
  const root = userDataPath()
  if (!root) return Promise.reject(new Error('no USER_DATA_PATH'))
  const path = `${root}/hx_tts_${Date.now()}_${Math.floor(Math.random() * 1e6)}.mp3`
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath: path,
      data: audioBase64,
      encoding: 'base64',
      success: () => resolve(path),
      fail: (err: { errMsg?: string }) => reject(new Error(err.errMsg || 'writeFile failed')),
    })
  })
}

async function fetchTtsBase64(text: string, voice: string): Promise<string | null> {
  const content = text.trim()
  if (!content) return null
  const token = store.get('token') as string | undefined
  return new Promise((resolve) => {
    wx.request({
      url: `${API_BASE_URL}/ai/text-to-speech`,
      method: 'POST',
      timeout: 35000,
      header: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      data: { text: content, voice, format: 'mp3' },
      success(res: { statusCode?: number; data?: { audio_base64?: string; detail?: { message?: string } } }) {
        if ((res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
          console.warn('[tts] upstream', res.statusCode, res.data?.detail?.message)
          resolve(null)
          return
        }
        const b64 = res.data?.audio_base64
        resolve(typeof b64 === 'string' && b64 ? b64 : null)
      },
      fail(err: { errMsg?: string }) {
        console.warn('[tts] request fail', err?.errMsg)
        resolve(null)
      },
    })
  })
}

function playFileUntilEnded(path: string, isCancelled: () => boolean): Promise<void> {
  stopActiveAudio()
  activeTempPath = path
  return new Promise((resolve) => {
    let settled = false
    const done = () => {
      if (settled) return
      settled = true
      try {
        activeAudio?.destroy()
      } catch {
        /* ignore */
      }
      activeAudio = null
      if (activeTempPath === path) {
        try {
          wx.getFileSystemManager().unlink({ filePath: path })
        } catch {
          /* ignore */
        }
        activeTempPath = null
      }
      resolve()
    }
    try {
      const audio = wx.createInnerAudioContext() as InnerAudio
      activeAudio = audio
      audio.autoplay = true
      audio.onEnded(() => done())
      audio.onStop(() => {
        if (isCancelled()) done()
      })
      audio.onError(() => done())
      audio.src = path
      if (isCancelled()) done()
    } catch {
      done()
    }
  })
}

/** Play one utterance; soft-fails (resolves) when TTS unavailable. */
export async function playDoubaoTts(
  text: string,
  opts: { voice?: string; isCancelled?: () => boolean } = {},
): Promise<void> {
  const voice = (opts.voice || '').trim() || IOS_DEFAULT_TTS_SPEAKER
  const isCancelled = opts.isCancelled || (() => false)
  const b64 = await fetchTtsBase64(text, voice)
  if (!b64 || isCancelled()) return
  try {
    const path = await writeBase64Mp3(b64)
    if (isCancelled()) {
      try {
        wx.getFileSystemManager().unlink({ filePath: path })
      } catch {
        /* ignore */
      }
      return
    }
    await playFileUntilEnded(path, isCancelled)
  } catch (err) {
    console.warn('[tts] play failed', err)
  }
}

/**
 * Start speaking as soon as the first clause arrives, then queue the rest.
 * Same drain rules as ha2 `createReplySpeaker`.
 */
export function createReplySpeaker(opts: { voice?: string }): {
  push: (chunk: string) => void
  finish: () => Promise<void>
  cancel: () => void
} {
  let buf = ''
  let chain = Promise.resolve()
  let cancelled = false
  const voice = (opts.voice || '').trim() || IOS_DEFAULT_TTS_SPEAKER

  const enqueue = (sentence: string) => {
    const text = sentence.trim()
    if (!text || cancelled) return
    const ready = fetchTtsBase64(text, voice)
    chain = chain.then(async () => {
      if (cancelled) return
      const b64 = await ready
      if (!b64 || cancelled) return
      try {
        const path = await writeBase64Mp3(b64)
        if (cancelled) {
          try {
            wx.getFileSystemManager().unlink({ filePath: path })
          } catch {
            /* ignore */
          }
          return
        }
        await playFileUntilEnded(path, () => cancelled)
      } catch (err) {
        console.warn('[tts] clause play failed', err)
      }
    })
  }

  const drain = (force: boolean) => {
    while (buf.trim()) {
      const end = /[。！？!?]/.exec(buf)
      if (end) {
        enqueue(buf.slice(0, end.index + 1))
        buf = buf.slice(end.index + 1)
        continue
      }
      const comma = /[，、；;]/.exec(buf)
      if (comma && comma.index >= 6) {
        enqueue(buf.slice(0, comma.index + 1))
        buf = buf.slice(comma.index + 1)
        continue
      }
      if (!force && buf.length < 28) return
      enqueue(buf)
      buf = ''
    }
  }

  return {
    push(chunk: string) {
      if (cancelled || !chunk) return
      buf += chunk
      drain(false)
    },
    async finish() {
      drain(true)
      await chain
    },
    cancel() {
      cancelled = true
      buf = ''
      stopAllTtsPlayback()
    },
  }
}
