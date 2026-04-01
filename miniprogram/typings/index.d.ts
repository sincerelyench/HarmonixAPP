// typings/index.d.ts — global type augmentation for app

interface IAppOption {
  globalData: import('../store/store').StoreData
  waitForLogin: () => Promise<void>
  _doLogin: () => void
  _emitLoginDone: () => void
  _loginDone: boolean
  _loginResolvers: Array<() => void>
}
