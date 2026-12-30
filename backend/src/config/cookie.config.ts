import { CookieOptions } from 'express'
import { JWT_EXPIRES_IN } from './auth.config.js'

export const DEFAULT_AUTH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

const UNIT_TO_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000
}

/**
 * Chuyển giá trị thời lượng kiểu JWT_EXPIRES_IN (VD: '7d', '24h', '30m', '60s', 3600)
 * sang milliseconds để đồng bộ cookie.maxAge. Trả về fallbackMs nếu không hợp lệ.
 */
export const parseDurationToMs = (
  value: string | number | undefined,
  fallbackMs: number = DEFAULT_AUTH_COOKIE_MAX_AGE_MS
): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? Math.floor(value * 1000) : fallbackMs
  }
  if (typeof value !== 'string') {
    return fallbackMs
  }
  const trimmed = value.trim()
  if (!trimmed) {
    return fallbackMs
  }
  // Chuỗi số thuần theo chuẩn jsonwebtoken tính bằng giây
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed)
    return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds * 1000) : fallbackMs
  }
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d|w)$/i.exec(trimmed)
  if (!match) {
    return fallbackMs
  }
  const amount = Number(match[1])
  const multiplier = UNIT_TO_MS[match[2].toLowerCase()]
  if (!Number.isFinite(amount) || amount <= 0 || !multiplier) {
    return fallbackMs
  }
  return Math.floor(amount * multiplier)
}

export const isProduction = (): boolean => process.env.NODE_ENV === 'production'

export const getAuthCookieOptions = (): CookieOptions => {
  const prod = isProduction()
  const maxAge = parseDurationToMs(
    process.env.JWT_EXPIRES_IN ?? JWT_EXPIRES_IN,
    DEFAULT_AUTH_COOKIE_MAX_AGE_MS
  )
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/',
    maxAge
  }
}

export const getAuthClearCookieOptions = (): CookieOptions => {
  const prod = isProduction()
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/'
  }
}

export const GOOGLE_OAUTH_TX_COOKIE_NAME = 'google_oauth_tx'
export const GOOGLE_OAUTH_TX_MAX_AGE_MS = 10 * 60 * 1000

export const getGoogleOAuthTxCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: 'lax',
  path: '/api/auth/google/callback',
  maxAge: GOOGLE_OAUTH_TX_MAX_AGE_MS
})

export const getGoogleOAuthTxClearCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: isProduction(),
  sameSite: 'lax',
  path: '/api/auth/google/callback'
})
