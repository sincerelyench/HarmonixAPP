// app.ts — Harmonix Mini Program entry point

import { store } from './store/store'
import { wxLogin } from './api/auth'
import { logger } from './utils/logger'

App<IAppOption>({
  globalData: store.data,

  onLaunch() {
    logger.info('app', 'onLaunch')
    // Auto-login: wx.login → backend JWT
    this._doLogin()
  },

  _doLogin() {
    wx.login({
      success: (res) => {
        if (!res.code) {
          logger.warn('app', 'wx.login returned no code')
          return
        }
        wxLogin(res.code)
          .then((resp) => {
            store.set('currentUserId', resp.user_id)
            store.set('token', resp.access_token)
            logger.info('app', `logged in as user ${resp.user_id}`)
            // Notify any waiting pages
            this._emitLoginDone()
          })
          .catch((err) => {
            logger.warn('app', `wx_login failed: ${String(err)}`)
            // Leave token null — pages will handle unauthenticated state
          })
      },
      fail: (err) => {
        logger.warn('app', `wx.login failed: ${JSON.stringify(err)}`)
      },
    })
  },

  _emitLoginDone() {
    // Pages that mounted before login completes can call app.waitForLogin()
    this._loginResolvers?.forEach((fn) => fn())
    this._loginResolvers = []
    this._loginDone = true
  },

  /** Returns a promise that resolves once wx_login has completed. */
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
