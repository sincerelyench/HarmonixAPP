import { apiRequest } from './client'
import type { Ha2User } from '../store/store'

export interface AuthSessionResponse {
  session: { user: Ha2User } | null
  token?: string
}

export function login(loginName: string, password: string, city: string) {
  return apiRequest<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    data: { login: loginName, password, city },
  })
}

export function register(email: string, password: string, city: string) {
  return apiRequest<AuthSessionResponse>('/auth/register', {
    method: 'POST',
    data: { email, password, city },
  })
}

export function fetchSession() {
  return apiRequest<AuthSessionResponse>('/auth/session', { method: 'GET' })
}

export function logout() {
  return apiRequest<{ ok?: boolean }>('/auth/logout', { method: 'POST' })
}
