// app.ts — Harmonix Mini Program entry point

import { store } from './store/store'
import { wxLogin } from './api/auth'
import { flushLoginQueue } from './api/client'
import { logger } from './utils/logger'
import { IS_DEV } from './config'
import { isPrivacyAccepted } from './utils/legalContent'

App<IAppOption>({
  globalData: store.data,

  onLaunch() {
    logger.info('app', 'onLaunch')
    store.reset()
    // Only exchange code / create session after privacy consent (WeChat review).
    if (isPrivacyAccepted()) {
      this._doLogin()
    } else {
      logger.info('app', 'privacy not accepted yet — defer wx_login')
      flushLoginQueue()
      this._emitLoginDone()
    }
  },

  /** Call after user accepts 《用户服务协议》+《隐私政策》. */
  startLoginAfterConsent() {
    if (this._loginDone && store.get('token')) return
    this._loginDone = false
    this._doLogin()
  },

  _doLogin() {
    const doAuth = (codeOrOpenId: string, isDemo: boolean) => {
      wxLogin(codeOrOpenId)
        .then((resp) => {
          store.set('currentUserId', resp.user_id)
          store.set('token', resp.access_token)
          logger.info('app', `logged in as user ${resp.user_id} with ${isDemo ? 'demo openid' : 'code'} ${codeOrOpenId}`)
          // Unblock any API calls that were queued before login completed
          flushLoginQueue()
          // Notify any waiting pages
          this._emitLoginDone()
        })
        .catch((err) => {
          logger.warn('app', `wx_login failed: ${String(err)}`)
          // Unblock queued callers even on failure so pages can surface errors
          flushLoginQueue()
          this._emitLoginDone()
        })
    }

    if (IS_DEV) {
      const demoOpenId = 'demo_' + Math.random().toString(36).slice(-8)
      doAuth(demoOpenId, true)
    } else {
      wx.login({
        success: (res) => {
          if (res.code) {
            doAuth(res.code, false)
          } else {
            logger.warn('app', `wx.login failed to get code: ${res.errMsg || 'unknown error'}`)
            flushLoginQueue()
            this._emitLoginDone()
          }
        },
        fail: (err) => {
          logger.warn('app', `wx.login failed: ${err.errMsg || 'unknown error'}`)
          flushLoginQueue()
          this._emitLoginDone()
        }
      })
    }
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
