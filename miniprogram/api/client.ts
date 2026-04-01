// api/client.ts — wx.request wrapper (mirrors frontend/src/api/client.ts)
//
// In dev mode (WeChat DevTools with "不校验合法域名" checked):
//   BASE_URL = 'http://127.0.0.1:8000/api/v1'
// In production, swap to your HTTPS domain.

import { store } from '../store/store'
import { logger } from '../utils/logger'

export const API_BASE_URL = 'http://127.0.0.1:8000/api/v1'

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

// ── Core request ──────────────────────────────────────────────────────────────

export function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
    data?: Record<string, unknown> | string
    headers?: Record<string, string>
  } = {}
): Promise<T> {
  const token = store.get('token')
  const authHeader: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : {}

  const url = `${API_BASE_URL}${path}`
  const method = options.method ?? 'GET'

  logger.debug('api', `${method} ${path}`)

  return new Promise((resolve, reject) => {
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
        reject(new ApiError(0, { message: `网络错误，请检查连接 (${API_BASE_URL})` }, err.errMsg))
      },
    })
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
  const url = `${API_BASE_URL}${path}?${qs}`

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
      // res.data is an ArrayBuffer; decode to string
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

function arrayBufferToString(buffer: ArrayBuffer): string {
  // Use TextDecoder when available (DevTools supports it)
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(buffer)
  }
  // Fallback: manual UTF-8 decode
  const bytes = new Uint8Array(buffer)
  let str = ''
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i])
  }
  return str
}
