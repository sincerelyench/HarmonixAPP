import { store } from './store/store'
import { fetchSession } from './api/auth'
import { logger } from './utils/toast'

App<IAppOption>({
  globalData: {
    token: store.get('token'),
    user: store.get('user'),
    loginDone: false,
  },

  onLaunch() {
    logger.info('app', 'ha2 miniprogram onLaunch')
    this._restoreSession()
  },

  async _restoreSession() {
    const token = store.get('token')
    if (!token) {
      this._emitLoginDone()
      return
    }
    try {
      const res = await fetchSession()
      if (res.session?.user) {
        store.set('user', res.session.user)
        this.globalData.user = res.session.user
        this.globalData.token = token
        logger.info('app', `session restored: ${res.session.user.id}`)
      } else {
        store.clear()
        this.globalData.token = null
        this.globalData.user = null
      }
    } catch (e) {
      logger.warn('app', `session restore failed: ${String(e)}`)
    } finally {
      this._emitLoginDone()
    }
  },

  _emitLoginDone() {
    this._loginResolvers?.forEach((fn) => fn())
    this._loginResolvers = []
    this._loginDone = true
    this.globalData.loginDone = true
  },

  waitForLogin(): Promise<void> {
    if (this._loginDone) return Promise.resolve()
    return new Promise((resolve) => {
      this._loginResolvers = this._loginResolvers ?? []
      this._loginResolvers.push(resolve)
    })
  },

  _loginDone: false,
  _loginResolvers: [] as Array<() => void>,
})
