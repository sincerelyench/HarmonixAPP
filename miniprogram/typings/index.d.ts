// typings/index.d.ts — global type augmentation for app

interface IAppOption extends WechatMiniprogram.IAnyObject {
  globalData: import('../store/store').StoreData
  waitForLogin: () => Promise<void>
  startLoginAfterConsent: () => void
  _doLogin: () => void
  _emitLoginDone: () => void
  _loginDone: boolean
  _loginResolvers: Array<() => void>
}
