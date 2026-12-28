// api/client.ts — wx.request wrapper (mirrors frontend/src/api/client.ts)
//
// API_BASE_URL is driven by config.ts (dev / trial / release).
// All authenticated requests are queued behind waitForLogin so that pages
// that fire API calls before wx.login completes don't silently get 401s.
// On 401, silently re-run wx.login once and retry the request (P2-06).

import { store } from '../store/store'
import { logger } from '../utils/logger'
import { API_BASE_URL as _CONFIGURED_BASE } from '../config'
import { IS_DEV } from '../config'
import {
  clearStableOpenId,
  ensureDevOpenId,
  readStableOpenId,
  rememberIdentity,
} from '../utils/loginIdentity'

export { API_BASE_URL } from '../config'

// ── Error type ────────────────────────────────────────────────────────────────

export interface ApiErrorPayload {
  code?: string
  message?: string
  request_id?: string
  details?: unknown
}

export class ApiError extends Error {
  status: number
  code?: string
  requestId?: string
  details?: unknown

  constructor(status: number, payload: ApiErrorPayload | null, fallbackText: string) {
    const message = payload?.message ?? fallbackText ?? `API ${status} error`
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = payload?.code
    this.requestId = payload?.request_id
    this.details = payload?.details
  }
}

// ── Login queue ───────────────────────────────────────────────────────────────
// Calls made before wx_login completes are held here and flushed once the token
// is available (app._emitLoginDone → flushLoginQueue).

type QueuedFn = () => void
const _loginQueue: QueuedFn[] = []
let _loginReady = false
let _reloginPromise: Promise<boolean> | null = null

/** Called by app.ts after wx_login succeeds. */
export function flushLoginQueue() {
  _loginReady = true
  while (_loginQueue.length > 0) {
    const fn = _loginQueue.shift()
    fn?.()
  }
}

/** Wrap a function so it only executes once login is ready. */
function whenLoggedIn(fn: QueuedFn) {
  if (_loginReady) {
    fn()
  } else {
    _loginQueue.push(fn)
  }
}

function silentRelogin(): Promise<boolean> {
  if (_reloginPromise) return _reloginPromise
  _reloginPromise = new Promise((resolve) => {
    const finish = (ok: boolean) => {
      _reloginPromise = null
      resolve(ok)
    }
    const applyToken = (codeOrOpenId: string, canRetryWithWx: boolean) => {
      // Dynamic import avoids circular dependency with api/auth.ts
      const { wxLogin } = require('./auth') as typeof import('./auth')
      wxLogin(codeOrOpenId)
        .then((resp) => {
          rememberIdentity(codeOrOpenId, resp.identity_mode)
          store.set('currentUserId', resp.user_id)
          store.set('token', resp.access_token)
          finish(true)
        })
        .catch(() => {
          if (canRetryWithWx && !IS_DEV) {
            clearStableOpenId()
            wx.login({
              success: (res) => {
                if (res.code) applyToken(res.code, false)
                else finish(false)
              },
              fail: () => finish(false),
            })
            return
          }
          finish(false)
        })
    }
    const stable = readStableOpenId()
    if (stable) {
      applyToken(stable, true)
      return
    }
    if (IS_DEV) {
      applyToken(ensureDevOpenId(), false)
      return
    }
    wx.login({
      success: (res) => {
        if (res.code) applyToken(res.code, false)
        else finish(false)
      },
      fail: () => finish(false),
    })
  })
  return _reloginPromise
}

// ── Core request ──────────────────────────────────────────────────────────────

export function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    data?: Record<string, unknown> | string
    headers?: Record<string, string>
    skipLoginQueue?: boolean   // set true for auth endpoints (wx_login itself)
    _retried?: boolean
  } = {}
): Promise<T> {
  return new Promise((resolve, reject) => {
    const execute = () => {
      const token = store.get('token')
      const authHeader: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {}

      const url = `${_CONFIGURED_BASE}${path}`
      const method = options.method ?? 'GET'

      logger.debug('api', `${method} ${path}`)

      wx.request({
        url,
        method,
        data: options.data,
        header: {
          'Content-Type': 'application/json',
          ...authHeader,
          ...(options.headers ?? {}),
        },
        success(res) {
          if (res.statusCode === 204) {
            resolve({} as T)
            return
          }

          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res.data as T)
            return
          }

          // Silent re-login once on 401 for authenticated calls (P2-06).
          if (
            res.statusCode === 401 &&
            !options.skipLoginQueue &&
            !options._retried
          ) {
            silentRelogin().then((ok) => {
              if (!ok) {
                reject(new ApiError(401, { message: '登录状态失效，请重新进入小程序' }, 'unauthorized'))
                return
              }
              apiRequest<T>(path, { ...options, _retried: true })
                .then(resolve)
                .catch(reject)
            })
            return
          }

          // Error path: try to extract structured error payload
          let payload: ApiErrorPayload | null = null
          try {
            const body = res.data as { detail?: ApiErrorPayload | string }
            if (typeof body?.detail === 'string') {
              payload = { message: body.detail }
            } else if (body?.detail && typeof body.detail === 'object') {
              payload = body.detail as ApiErrorPayload
            }
          } catch {
            payload = null
          }

          const err = new ApiError(res.statusCode, payload, String(res.data))
          logger.warn('api', `${method} ${path} → ${res.statusCode}: ${err.message}`)
          reject(err)
        },
        fail(err) {
          logger.error('api', `${method} ${path} network error: ${JSON.stringify(err)}`)
          reject(new ApiError(0, { message: `网络错误，请检查连接 (${_CONFIGURED_BASE})` }, err.errMsg))
        },
      })
    }

    if (options.skipLoginQueue) {
      execute()
    } else {
      whenLoggedIn(execute)
    }
  })
}

// ── Chunked SSE stream helper ─────────────────────────────────────────────────
// WeChat does NOT support EventSource. We use wx.request with enableChunked:true.
// The backend SSE format is:  data: <token>\n\n
// We pass each token to the `onChunk` callback and resolve on stream end.

export function streamRequest(
  path: string,
  params: Record<string, string | number>,
  onChunk: (token: string) => void
): Promise<void> {
  const token = store.get('token')
  const authHeader: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : {}

  const queryParams: Record<string, string | number> = { ...params }
  // GET /chat/stream validates JWT via query param `token`.
  if (token && !('token' in queryParams)) {
    queryParams.token = token
  }

  const qs = Object.entries(queryParams)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&')
  const url = `${_CONFIGURED_BASE}${path}?${qs}`

  logger.debug('api', `STREAM GET ${path}`)

  let buffer = ''
  const utf8 = createUtf8StreamDecoder()

  return new Promise((resolve, reject) => {
    const requestTask = wx.request({
      url,
      method: 'GET',
      header: { ...authHeader },
      enableChunked: true,
      responseType: 'arraybuffer',
      success() {
        buffer += utf8.flush()
        resolve()
      },
      fail(err) {
        logger.error('api', `stream error: ${err.errMsg}`)
        reject(new ApiError(0, { message: '流式请求失败' }, err.errMsg))
      },
    })

    requestTask.onChunkReceived((res) => {
      buffer += utf8.decode(res.data)

      // Parse SSE lines: "data: <content>\n\n"
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? '' // keep incomplete line in buffer

      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed.startsWith('data:')) {
          const content = trimmed.slice(5).trim()
          if (content && content !== '[DONE]') {
            onChunk(content)
          }
        }
      }
    })
  })
}

// ── Shared UTF-8 buffer util ──────────────────────────────────────────────────
// Never String.fromCharCode raw UTF-8 bytes (Latin-1 mojibake: æå½¢…).

function decodeUtf8Bytes(bytes: Uint8Array): { text: string; rest: Uint8Array } {
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const c = bytes[i]
    if (c < 0x80) {
      out += String.fromCharCode(c)
      i += 1
      continue
    }
    const need =
      (c & 0xe0) === 0xc0 ? 2 : (c & 0xf0) === 0xe0 ? 3 : (c & 0xf8) === 0xf0 ? 4 : 0
    if (need === 0) {
      i += 1
      continue
    }
    if (i + need > bytes.length) break
    if (need === 2) {
      out += String.fromCharCode(((c & 0x1f) << 6) | (bytes[i + 1] & 0x3f))
    } else if (need === 3) {
      out += String.fromCharCode(
        ((c & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f),
      )
    } else {
      let cp =
        ((c & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f)
      cp -= 0x10000
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff))
    }
    i += need
  }
  return { text: out, rest: i < bytes.length ? bytes.subarray(i) : new Uint8Array(0) }
}

export function arrayBufferToString(buffer: ArrayBuffer): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(buffer)
  }
  return decodeUtf8Bytes(new Uint8Array(buffer)).text
}

export function createUtf8StreamDecoder(): {
  decode: (buffer: ArrayBuffer) => string
  flush: () => string
} {
  const textDecoder =
    typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null
  let pending = new Uint8Array(0)

  return {
    decode(buffer: ArrayBuffer): string {
      const chunk = new Uint8Array(buffer)
      if (textDecoder) {
        return textDecoder.decode(chunk, { stream: true })
      }
      const merged = new Uint8Array(pending.length + chunk.length)
      merged.set(pending, 0)
      merged.set(chunk, pending.length)
      const { text, rest } = decodeUtf8Bytes(merged)
      pending = rest
      return text
    },
    flush(): string {
      if (textDecoder) {
        return textDecoder.decode()
      }
      const { text } = decodeUtf8Bytes(pending)
      pending = new Uint8Array(0)
      return text
    },
  }
}
