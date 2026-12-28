/**
 * Doubao TTS for ha2 mini (`projects/miniprogram`).
 * Calls existing ha2 `POST /tts` (raw mp3), plays via InnerAudioContext.
 * Mirrors web `createReplySpeaker`: first clause speaks as soon as it arrives.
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

function authHeaders(): Record<string, string> {
  const token = store.get('token')
  if (!token) return {}
  return {
    Authorization: `Bearer ${token}`,
    'X-Ha2-Session': token,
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

function writeMp3Buffer(buf: ArrayBuffer): Promise<string> {
  const root = userDataPath()
  if (!root) return Promise.reject(new Error('no USER_DATA_PATH'))
  const path = `${root}/ha2_tts_${Date.now()}_${Math.floor(Math.random() * 1e6)}.mp3`
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().writeFile({
      filePath: path,
      data: buf,
      success: () => resolve(path),
      fail: (err: { errMsg?: string }) => reject(new Error(err.errMsg || 'writeFile failed')),
    })
  })
}

/** Fetch mp3 ArrayBuffer from ha2 `/tts`. Soft-fails → null. */
function fetchTtsBuffer(text: string, voice: string): Promise<ArrayBuffer | null> {
  const content = text.trim()
  if (!content) return Promise.resolve(null)
  return new Promise((resolve) => {
    wx.request({
      url: `${API_BASE_URL}/tts`,
      method: 'POST',
      timeout: 35000,
      responseType: 'arraybuffer',
      header: {
        'Content-Type': 'application/json',
        ...authHeaders(),
      },
      data: { text: content, voice },
      success(res: { statusCode?: number; data?: ArrayBuffer | string }) {
        const code = res.statusCode ?? 0
        if (code < 200 || code >= 300) {
          console.warn('[tts] upstream', code)
          resolve(null)
          return
        }
        const data = res.data
        if (data instanceof ArrayBuffer && data.byteLength > 16) {
          // JSON error bodies start with `{`
          const head = new Uint8Array(data.slice(0, 1))[0]
          if (head === 0x7b) {
            console.warn('[tts] got JSON error body')
            resolve(null)
            return
          }
          resolve(data)
          return
        }
        resolve(null)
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

export async function playDoubaoTts(
  text: string,
  opts: { voice?: string; isCancelled?: () => boolean } = {},
): Promise<void> {
  const voice = (opts.voice || '').trim() || IOS_DEFAULT_TTS_SPEAKER
  const isCancelled = opts.isCancelled || (() => false)
  const buf = await fetchTtsBuffer(text, voice)
  if (!buf || isCancelled()) return
  try {
    const path = await writeMp3Buffer(buf)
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

/** Speak first clause ASAP; queue the rest (same drain rules as ha2 web). */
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
    const ready = fetchTtsBuffer(text, voice)
    chain = chain.then(async () => {
      if (cancelled) return
      const audio = await ready
      if (!audio || cancelled) return
      try {
        const path = await writeMp3Buffer(audio)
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
