// utils/logger.ts — dual-layer logging
//
// Layer 1: wx.getRealtimeLogManager() → viewable in real-time at
//   mp.weixin.qq.com → 运维中心 → 实时日志
// Layer 2: wx.getLogManager({ level: 0 }) → local device persistence
//   accessible via wx.getLogManager().log(...)

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

// Lazily initialise managers to avoid crashing in non-wx environments
let realtimeLog: WechatMiniprogram.RealtimeLogManager | null = null
let localLog: WechatMiniprogram.LogManager | null = null

function getRealtimeLog() {
  if (!realtimeLog) {
    try {
      realtimeLog = wx.getRealtimeLogManager?.() ?? null
    } catch {
      realtimeLog = null
    }
  }
  return realtimeLog
}

function getLocalLog() {
  if (!localLog) {
    try {
      localLog = wx.getLogManager?.({ level: 0 }) ?? null
    } catch {
      localLog = null
    }
  }
  return localLog
}

function emit(level: LogLevel, tag: string, message: string) {
  const line = `[${tag}] ${message}`
  const rt = getRealtimeLog()
  const ll = getLocalLog()

  switch (level) {
    case 'debug':
      rt?.debug(line)
      ll?.debug(line)
      break
    case 'info':
      rt?.info(line)
      ll?.log(line)
      break
    case 'warn':
      rt?.warn(line)
      ll?.warn(line)
      break
    case 'error':
      rt?.error(line)
      ll?.warn(`ERROR: ${line}`)
      break
  }

  // Also emit to devtools console
  if (level === 'error' || level === 'warn') {
    console.warn(`[Harmonix][${level.toUpperCase()}][${tag}] ${message}`)
  } else {
    console.log(`[Harmonix][${level.toUpperCase()}][${tag}] ${message}`)
  }
}

export const logger = {
  debug: (tag: string, msg: string) => emit('debug', tag, msg),
  info:  (tag: string, msg: string) => emit('info',  tag, msg),
  warn:  (tag: string, msg: string) => emit('warn',  tag, msg),
  error: (tag: string, msg: string) => emit('error', tag, msg),
}
