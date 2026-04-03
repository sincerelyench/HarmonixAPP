// api/client.ts — wx.request wrapper (mirrors frontend/src/api/client.ts)
//
// API_BASE_URL is driven by config.ts (dev / trial / release).
// All authenticated requests are queued behind waitForLogin so that pages
// that fire API calls before wx.login completes don't silently get 401s.

import { store } from '../store/store'
import { logger } from '../utils/logger'
import { API_BASE_URL as _CONFIGURED_BASE } from '../config'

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

// ── Core request ──────────────────────────────────────────────────────────────

export function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    data?: Record<string, unknown> | string
    headers?: Record<string, string>
    skipLoginQueue?: boolean   // set true for auth endpoints (wx_login itself)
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

  return new Promise((resolve, reject) => {
    const requestTask = wx.request({
      url,
      method: 'GET',
      header: { ...authHeader },
      enableChunked: true,
      responseType: 'text',
      success() {
        resolve()
      },
      fail(err) {
        logger.error('api', `stream error: ${err.errMsg}`)
        reject(new ApiError(0, { message: '流式请求失败' }, err.errMsg))
      },
    })

    requestTask.onChunkReceived((res) => {
      const chunk = arrayBufferToString(res.data)
      buffer += chunk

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

// ── Shared buffer util ────────────────────────────────────────────────────────

export function arrayBufferToString(buffer: ArrayBuffer): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(buffer)
  }
  const bytes = new Uint8Array(buffer)
  let str = ''
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i])
  }
  return str
}
