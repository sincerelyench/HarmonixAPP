// api/auth.ts

import { apiRequest } from './client'

export interface WxLoginResponse {
  access_token: string
  token_type: string
  user_id: number
  is_new_user: boolean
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
