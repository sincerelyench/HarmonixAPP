// Minimal WeChat typings for local `tsc` and DevTools TypeScript plugin.
// DevTools also injects fuller typings at compile time; this keeps CI/local checks green.

declare namespace WechatMiniprogram {
  interface IAnyObject {
    [key: string]: unknown
  }

  interface TouchEvent {
    currentTarget: { dataset: Record<string, string | number> }
  }

  interface Input {
    detail: { value: string }
  }

  interface CustomEvent<T = IAnyObject> {
    detail: T
  }

  interface RecorderManager {
    start: (opts: Record<string, unknown>) => void
    stop: () => void
    onStart: (cb: () => void) => void
    onStop: (cb: (res: { tempFilePath: string; duration: number }) => void) => void
    onError: (cb: (err: { errMsg: string }) => void) => void
    onFrameRecorded?: (cb: (res: { frameBuffer: ArrayBuffer; isLastFrame: boolean }) => void) => void
  }

  interface InnerAudioContext {
    src: string
    autoplay: boolean
    stop: () => void
    destroy: () => void
    onEnded: (cb: () => void) => void
    onError: (cb: (err: { errMsg?: string }) => void) => void
    onStop: (cb: () => void) => void
  }

  interface RealtimeLogManager {
    debug: (...args: unknown[]) => void
    info: (...args: unknown[]) => void
    warn: (...args: unknown[]) => void
    error: (...args: unknown[]) => void
  }

  interface LogManager {
    debug: (...args: unknown[]) => void
    log: (...args: unknown[]) => void
    warn: (...args: unknown[]) => void
  }

  interface WindowInfo {
    statusBarHeight?: number
    windowWidth?: number
    windowHeight?: number
    safeArea?: { top: number; bottom: number; left: number; right: number }
  }

  interface SystemInfo {
    statusBarHeight?: number
    platform?: string
    windowWidth?: number
    windowHeight?: number
  }
}

declare function App<T extends WechatMiniprogram.IAnyObject>(options: T): void
declare function Page<T extends WechatMiniprogram.IAnyObject>(options: T): void
declare function Component<T extends WechatMiniprogram.IAnyObject>(options: T): void
declare function getApp<T = IAppOption>(): T
declare function getCurrentPages(): Array<{
  getTabBar?: () => {
    setData: (d: object) => void
    init?: (i: number) => void
    setHeartbeat?: (v: boolean) => void
  }
}>

declare function requirePlugin(name: string): {
  getRecordRecognitionManager?: () => {
    start: (opts: { duration?: number; lang?: string }) => void
    stop: () => void
    onStart: ((res: { msg?: string }) => void) | null
    onStop: ((res: { result?: string; tempFilePath?: string }) => void) | null
    onError: ((res: { msg?: string; retcode?: number }) => void) | null
    onRecognize?: ((res: { result?: string }) => void) | null
  }
  [key: string]: unknown
}

declare const wx: {
  request: (opts: Record<string, unknown>) => {
    onChunkReceived?: (cb: (res: { data: ArrayBuffer }) => void) => void
    abort?: () => void
  }
  login: (opts: {
    success?: (res: { code?: string; errMsg?: string }) => void
    fail?: (err: { errMsg?: string }) => void
  }) => void
  getStorageSync: (key: string) => unknown
  setStorageSync: (key: string, data: unknown) => void
  removeStorageSync: (key: string) => void
  clearStorageSync: () => void
  showToast: (opts: { title: string; icon?: string; duration?: number }) => void
  showLoading: (opts: { title: string; mask?: boolean }) => void
  hideLoading: () => void
  showModal: (opts: Record<string, unknown>) => void
  navigateTo: (opts: { url: string; fail?: () => void }) => void
  redirectTo: (opts: { url: string }) => void
  reLaunch: (opts: { url: string }) => void
  switchTab: (opts: { url: string; fail?: () => void; success?: () => void }) => void
  navigateBack: (opts?: { delta?: number }) => void
  stopPullDownRefresh: () => void
  chooseMedia: (opts: Record<string, unknown>) => void
  getWindowInfo?: () => WechatMiniprogram.WindowInfo
  getSystemInfoSync: () => WechatMiniprogram.SystemInfo
  getRecorderManager: () => WechatMiniprogram.RecorderManager
  getFileSystemManager: () => {
    readFile: (opts: {
      filePath: string
      encoding?: string
      success?: (res: { data: string | ArrayBuffer }) => void
      fail?: (err: { errMsg: string }) => void
    }) => void
    writeFile: (opts: {
      filePath: string
      data: string | ArrayBuffer
      encoding?: string
      success?: () => void
      fail?: (err: { errMsg: string }) => void
    }) => void
    unlink: (opts: {
      filePath: string
      success?: () => void
      fail?: (err: { errMsg: string }) => void
    }) => void
  }
  createInnerAudioContext: () => WechatMiniprogram.InnerAudioContext
  env?: { USER_DATA_PATH?: string }
  uploadFile: (opts: Record<string, unknown>) => void
  authorize: (opts: {
    scope: string
    success?: () => void
    fail?: () => void
    complete?: () => void
  }) => void
  getSetting: (opts: {
    success?: (res: { authSetting: Record<string, boolean> }) => void
    fail?: () => void
  }) => void
  openSetting: (opts?: object) => void
  getRealtimeLogManager?: () => WechatMiniprogram.RealtimeLogManager
  getLogManager?: (opts?: { level?: number }) => WechatMiniprogram.LogManager
  [key: string]: unknown
}
