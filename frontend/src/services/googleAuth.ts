import { API_URL } from './apiClient'

export type GoogleAuthOriginPage = 'login' | 'register'

const GOOGLE_OAUTH_ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'Bạn đã hủy đăng nhập bằng Google.',
  conflict:
    'Email này đã được đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng mật khẩu hiện tại (tính năng liên kết tài khoản hiện chưa khả dụng).',
  invalid_state: 'Phiên xác thực Google đã hết hạn hoặc không hợp lệ. Vui lòng thử lại.',
  not_configured: 'Dịch vụ đăng nhập Google chưa được cấu hình đầy đủ trên máy chủ.',
  auth_failed: 'Xác thực với Google thất bại. Vui lòng thử lại.',
}

/**
 * Tạo URL khởi chạy luồng Google OAuth 2.0 Authorization Code qua backend.
 * Hoạt động độc lập với accounts.google.com/gsi/* nên không bị Cốc Cốc Adblock / Brave Shields chặn.
 */
export const getGoogleAuthStartUrl = (from: GoogleAuthOriginPage): string => {
  return `${API_URL}/api/auth/google/start?from=${from}`
}

/**
 * Chuyển mã lỗi an toàn từ query param ?google_error=... thành thông báo tiếng Việt thân thiện.
 */
export const getGoogleOAuthErrorMessage = (errorCode: string | null): string | null => {
  if (!errorCode) return null
  return GOOGLE_OAUTH_ERROR_MESSAGES[errorCode] || GOOGLE_OAUTH_ERROR_MESSAGES.auth_failed
}

/**
 * Điều hướng trình duyệt sang endpoint khởi tạo Google OAuth 2.0 của backend.
 */
export const startGoogleOAuthRedirect = (from: GoogleAuthOriginPage): void => {
  window.location.assign(getGoogleAuthStartUrl(from))
}
