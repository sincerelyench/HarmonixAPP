/** Window + safe-area metrics for chat shells (custom nav). */

export type WindowMetrics = {
  windowHeight: number
  statusBarHeight: number
  safeTop: number
  safeBottom: number
}

type WindowInfo = {
  windowHeight?: number
  statusBarHeight?: number
  safeArea?: { top?: number; bottom?: number }
}

type KeyboardApi = {
  getWindowInfo?: () => WindowInfo
  getSystemInfoSync?: () => WindowInfo
  onKeyboardHeightChange?: (cb: (res: { height: number }) => void) => void
  offKeyboardHeightChange?: (cb: (res: { height: number }) => void) => void
}

function wxExtra(): KeyboardApi {
  return wx as unknown as KeyboardApi
}

function readWxWindow(): WindowInfo {
  const api = wxExtra()
  try {
    if (typeof api.getWindowInfo === 'function') {
      return api.getWindowInfo() || {}
    }
    if (typeof api.getSystemInfoSync === 'function') {
      return api.getSystemInfoSync() || {}
    }
  } catch {
    /* ignore */
  }
  return {}
}

export function readWindowMetrics(): WindowMetrics {
  const info = readWxWindow()
  const windowHeight = Number(info.windowHeight) || 0
  const statusBarHeight = Number(info.statusBarHeight) || 0
  const safeTop = Number(info.safeArea?.top) || statusBarHeight
  const safeBottom = Math.max(
    0,
    windowHeight - (Number(info.safeArea?.bottom) || windowHeight),
  )
  return { windowHeight, statusBarHeight, safeTop, safeBottom }
}

/** Bottom inset for a composer: keyboard height wins; else home-indicator inset. */
export function composerBottomInset(keyboardHeight: number, safeBottom: number): number {
  return keyboardHeight > 0 ? keyboardHeight : safeBottom
}

export function bindKeyboardHeightChange(onHeight: (height: number) => void): () => void {
  const api = wxExtra()
  const listener = (res: { height: number }) => {
    onHeight(Number(res.height) || 0)
  }
  if (typeof api.onKeyboardHeightChange !== 'function') {
    return () => {}
  }
  api.onKeyboardHeightChange(listener)
  return () => {
    if (typeof api.offKeyboardHeightChange === 'function') {
      api.offKeyboardHeightChange(listener)
    }
  }
}
