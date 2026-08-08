/// <reference path="./wx.d.ts" />

interface IAppOption extends WechatMiniprogram.IAnyObject {
  globalData: {
    token: string | null
    user: Ha2User | null
    loginDone: boolean
  }
  waitForLogin(): Promise<void>
  _restoreSession: () => Promise<void>
  _emitLoginDone: () => void
  _loginDone: boolean
  _loginResolvers: Array<() => void>
}

interface Ha2User {
  id: string
  email: string
  nickname: string | null
  age: number | null
  gender: string | null
  profile: Record<string, unknown> | null
}

declare const __wxConfig: { envVersion?: 'develop' | 'trial' | 'release' }
