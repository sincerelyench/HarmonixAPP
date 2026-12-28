// app.ts — Harmonix Mini Program entry point

import { store } from './store/store'
import { wxLogin } from './api/auth'
import { flushLoginQueue } from './api/client'
import { logger } from './utils/logger'
import { IS_DEV } from './config'
import { isPrivacyAccepted } from './utils/legalContent'
import {
  clearStableOpenId,
  ensureDevOpenId,
  readStableOpenId,
  rememberIdentity,
} from './utils/loginIdentity'

App<IAppOption>({
  globalData: store.data,

  onLaunch() {
    logger.info('app', 'onLaunch')
    // Do not store.reset() here. That cleared the JWT and every storage key,
    // then a new wx.login code (or a new random dev openid) created a new user.
    // Profile, traits, and chat stayed on the previous id.
    if (store.get('token')) {
      flushLoginQueue()
      this._emitLoginDone()
      return
    }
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
    if (store.get('token')) {
      this._emitLoginDone()
      return
    }
    this._loginDone = false
    this._doLogin()
  },

  _doLogin() {
    const stable = readStableOpenId()
    if (stable) {
      this._exchange(stable, true)
      return
    }
    if (IS_DEV) {
      // One openid per install. A new random id on every launch is a new user.
      this._exchange(ensureDevOpenId(), true)
      return
    }
    wx.login({
      success: (res) => {
        if (res.code) {
          this._exchange(res.code, false)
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
      },
    })
  },

  _exchange(codeOrOpenId: string, canRetryWithWx: boolean) {
    wxLogin(codeOrOpenId)
      .then((resp) => {
        rememberIdentity(codeOrOpenId, resp.identity_mode)
        store.set('currentUserId', resp.user_id)
        store.set('token', resp.access_token)
        logger.info(
          'app',
          `logged in as user ${resp.user_id} mode=${resp.identity_mode || 'unset'} new=${resp.is_new_user}`,
        )
        flushLoginQueue()
        this._emitLoginDone()
      })
      .catch((err) => {
        logger.warn('app', `wx_login failed: ${String(err)}`)
        // Stored dev openid is rejected once WeChat credentials are enabled.
        if (canRetryWithWx && !IS_DEV) {
          clearStableOpenId()
          wx.login({
            success: (res) => {
              if (res.code) this._exchange(res.code, false)
              else {
                flushLoginQueue()
                this._emitLoginDone()
              }
            },
            fail: () => {
              flushLoginQueue()
              this._emitLoginDone()
            },
          })
          return
        }
        flushLoginQueue()
        this._emitLoginDone()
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
