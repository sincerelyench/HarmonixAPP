// api/auth.ts

import { apiRequest } from './client'

export interface WxLoginResponse {
  access_token: string
  token_type: string
  user_id: number
  is_new_user: boolean
  /** wechat = openid from jscode2session; dev_openid = `code` is the user key. */
  identity_mode?: 'wechat' | 'dev_openid'
}

/**
 * Exchange a WeChat code (or raw openid in dev mode) for a JWT.
 * In dev mode the backend treats the code field as a raw openid.
 */
export function wxLogin(code: string): Promise<WxLoginResponse> {
  return apiRequest<WxLoginResponse>('/auth/wx_login', {
    method: 'POST',
    data: { code } as unknown as Record<string, unknown>,
    skipLoginQueue: true,   // this IS the login call — must not wait for itself
  })
}

export interface WxPhoneResponse {
  user_id: number
  phone_bound: boolean
  phone_masked?: string | null
}

/** Bind phone via button open-type=getPhoneNumber `code` (P1-06). */
export function wxBindPhone(code: string): Promise<WxPhoneResponse> {
  return apiRequest<WxPhoneResponse>('/auth/wx_phone', {
    method: 'POST',
    data: { code } as unknown as Record<string, unknown>,
  })
}
