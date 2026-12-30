import { describe, expect, it } from 'vitest'
import {
  getGoogleAuthStartUrl,
  getGoogleOAuthErrorMessage,
} from './googleAuth'

describe('googleAuth Service (OAuth 2.0 Redirect)', () => {
  it('builds backend OAuth start URL with origin page param', () => {
    expect(getGoogleAuthStartUrl('login')).toMatch(/\/api\/auth\/google\/start\?from=login$/)
    expect(getGoogleAuthStartUrl('register')).toMatch(/\/api\/auth\/google\/start\?from=register$/)
  })

  it('maps known safe OAuth error codes to Vietnamese user messages', () => {
    expect(getGoogleOAuthErrorMessage(null)).toBeNull()
    expect(getGoogleOAuthErrorMessage('cancelled')).toContain('hủy đăng nhập')
    expect(getGoogleOAuthErrorMessage('conflict')).toContain('đã được đăng ký bằng mật khẩu')
    expect(getGoogleOAuthErrorMessage('invalid_state')).toContain('hết hạn hoặc không hợp lệ')
    expect(getGoogleOAuthErrorMessage('not_configured')).toContain('chưa được cấu hình')
    expect(getGoogleOAuthErrorMessage('unknown_code')).toContain('thất bại')
  })
})
