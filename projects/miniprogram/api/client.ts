// api/client.ts — wx.request wrapper for ha2 Next.js APIs
// Auth: Bearer token (returned by /auth/login) via Authorization + X-Ha2-Session.

import { store } from '../store/store'
import { logger } from '../utils/toast'
import { API_BASE_URL as _CONFIGURED_BASE } from '../config'

export { API_BASE_URL } from '../config'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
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

export function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    data?: Record<string, unknown> | string
    headers?: Record<string, string>
  } = {},
): Promise<T> {
  return new Promise((resolve, reject) => {
    const method = options.method ?? 'GET'
    const url = `${_CONFIGURED_BASE}${path.startsWith('/') ? path : `/${path}`}`
    logger.debug('api', `${method} ${path}`)

    wx.request({
      url,
      method,
      data: options.data,
      header: {
        'Content-Type': 'application/json',
        ...authHeaders(),
        ...(options.headers ?? {}),
      },
      success(res: { statusCode: number; data: unknown }) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data as T)
          return
        }
        let message = `请求失败 (${res.statusCode})`
        const body = res.data as { error?: string; message?: string } | string
        if (typeof body === 'string' && body) message = body.slice(0, 80)
        else if (body && typeof body === 'object') {
          message = body.error || body.message || message
        }
        logger.warn('api', `${method} ${path} → ${res.statusCode}: ${message}`)
        reject(new ApiError(res.statusCode, message))
      },
      fail(err: { errMsg?: string }) {
        const detail = err.errMsg || ''
        logger.error('api', `${method} ${path} network: ${detail}`)
        reject(
          new ApiError(
            0,
            `网络错误 (${_CONFIGURED_BASE})：${detail || '请检查本机 pnpm dev / 不校验合法域名'}`,
          ),
        )
      },
    })
  })
}

/**
 * Decode UTF-8 bytes to string without Latin-1 mojibake.
 * Never use String.fromCharCode on raw multi-byte UTF-8 (yields æå½¢…).
 */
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

/** One-shot UTF-8 decode for a complete ArrayBuffer. */
export function arrayBufferToString(buffer: ArrayBuffer): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8').decode(buffer)
  }
  return decodeUtf8Bytes(new Uint8Array(buffer)).text
}

/**
 * Streaming UTF-8 decoder: keeps incomplete trailing bytes across chunks
 * (Chinese chars are 3-byte UTF-8 and often split by wx.onChunkReceived).
 */
export function createUtf8StreamDecoder(): {
  decode: (buffer: ArrayBuffer) => string
  flush: () => string
} {
  const textDecoder =
    typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8') : null
  let pending: Uint8Array = new Uint8Array(0)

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

/** Parse ha2 SSE lines (`data: {"content":"..."}` / `data: {"error":"..."}`). */
function consumeSseLines(
  lines: string[],
  onChunk: (content: string) => void,
  onError: (message: string) => void,
): boolean {
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) continue
    const data = trimmed.slice(5).trim()
    if (!data || data === '[DONE]') continue
    try {
      const parsed = JSON.parse(data) as { content?: string; error?: string }
      if (parsed.error) {
        onError(parsed.error)
        return false
      }
      if (parsed.content) onChunk(parsed.content)
    } catch {
      // skip malformed
    }
  }
  return true
}

/**
 * Stream POST SSE (ha2 /llm/chat format: data: {"content":"..."}\\n\\n).
 * Uses enableChunked; abort via returned task.abort().
 * If onChunkReceived never fires (some base libs), falls back to parsing the final body.
 */
export function streamChat(
  path: string,
  body: Record<string, unknown>,
  onChunk: (content: string) => void,
): { promise: Promise<void>; abort: () => void } {
  let buffer = ''
  let aborted = false
  let gotChunk = false
  let settled = false
  const utf8 = createUtf8StreamDecoder()
  let requestTask: { abort?: () => void; onChunkReceived?: (cb: (res: { data: ArrayBuffer }) => void) => void } | null = null

  const promise = new Promise<void>((resolve, reject) => {
    const url = `${_CONFIGURED_BASE}${path.startsWith('/') ? path : `/${path}`}`
    logger.debug('api', `STREAM POST ${path}`)

    const finishOk = () => {
      if (settled || aborted) return
      settled = true
      resolve()
    }
    const finishErr = (err: Error) => {
      if (settled || aborted) return
      settled = true
      reject(err)
    }

    requestTask = wx.request({
      url,
      method: 'POST',
      data: body,
      header: {
        'Content-Type': 'application/json',
        ...authHeaders(),
      },
      enableChunked: true,
      // onChunkReceived always yields ArrayBuffer; keep arraybuffer for final body too
      responseType: 'arraybuffer',
      success(res: { statusCode: number; data?: ArrayBuffer }) {
        if (aborted) {
          finishOk()
          return
        }
        // Some runtimes never call onChunkReceived — parse full body once.
        if (!gotChunk && res.data) {
          buffer += arrayBufferToString(res.data)
        } else {
          buffer += utf8.flush()
        }
        const lines = buffer.split('\n')
        buffer = ''
        const ok = consumeSseLines(lines, onChunk, (msg) => {
          finishErr(new ApiError(500, msg))
        })
        if (!ok) return
        if (res.statusCode && res.statusCode >= 400) {
          finishErr(new ApiError(res.statusCode, `流式请求失败 (${res.statusCode})`))
          return
        }
        finishOk()
      },
      fail(err: { errMsg?: string }) {
        if (aborted) {
          finishOk()
          return
        }
        const detail = err.errMsg || '流式请求失败'
        finishErr(
          new ApiError(
            0,
            `${detail} @ ${_CONFIGURED_BASE}（本地请 pnpm dev :5001 + 不校验合法域名）`,
          ),
        )
      },
    })

    requestTask?.onChunkReceived?.((res) => {
      if (aborted || settled) return
      gotChunk = true
      buffer += utf8.decode(res.data)
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      consumeSseLines(lines, onChunk, (msg) => {
        finishErr(new ApiError(500, msg))
      })
    })
  })

  return {
    promise,
    abort() {
      aborted = true
      try {
        requestTask?.abort?.()
      } catch {
        // ignore
      }
    },
  }
}

export function uploadAuthenticityFile<T>(
  filePath: string,
  formData: Record<string, string>,
): Promise<T> {
  const url = `${_CONFIGURED_BASE}/profile/authenticity/upload`
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url,
      filePath,
      name: 'file',
      formData,
      header: authHeaders(),
      success(res) {
        let data: { error?: string } = {}
        try {
          data = JSON.parse(res.data) as { error?: string }
        } catch {
          reject(new ApiError(res.statusCode, '上传没有保存'))
          return
        }
        if (res.statusCode >= 400) {
          reject(new ApiError(res.statusCode, data.error || '上传没有保存'))
          return
        }
        resolve(data as T)
      },
      fail(err) {
        reject(new ApiError(0, err.errMsg || '上传没有保存'))
      },
    })
  })
}
