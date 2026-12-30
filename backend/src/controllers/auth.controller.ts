import crypto from 'node:crypto'
import { Request, Response } from 'express'
import {
  registerUser,
  loginUser,
  getCurrentUser,
  revokeUserSessions
} from '../services/auth.service.js'
import {
  authenticateWithGoogle,
  createGoogleOAuthAuthorizationUrl,
  exchangeGoogleAuthorizationCode,
  GOOGLE_ACCOUNT_CONFLICT_ERROR
} from '../services/google-auth.service.js'
import { getGoogleRedirectUri } from '../config/auth.config.js'
import {
  getAuthCookieOptions,
  getAuthClearCookieOptions,
  GOOGLE_OAUTH_TX_COOKIE_NAME,
  getGoogleOAuthTxCookieOptions,
  getGoogleOAuthTxClearCookieOptions
} from '../config/cookie.config.js'

export { getAuthCookieOptions, getAuthClearCookieOptions }

export const register = async (
  req: Request,
  res: Response
) => {
  try {
    const { email, password } = req.body

    const user = await registerUser(email, password)

    return res.status(201).json({
      message: 'Đăng ký tài khoản thành công',
      user
    })
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'Email đã được sử dụng'
    ) {
      return res.status(409).json({
        message: error.message
      })
    }

    console.error('Register error:', error)

    return res.status(500).json({
      message: 'Đã xảy ra lỗi khi đăng ký'
    })
  }
}

export const login = async (
  req: Request,
  res: Response
) => {
  try {
    const { email, password } = req.body

    const { user, accessToken } = await loginUser(
  email,
  password
)

    res.cookie('token', accessToken, getAuthCookieOptions())

return res.status(200).json({
  message: 'Đăng nhập thành công',
  user
})
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'Email hoặc mật khẩu không đúng'
    ) {
      return res.status(401).json({
        message: error.message
      })
    }

    console.error('Login error:', error)

    return res.status(500).json({
      message: 'Đã xảy ra lỗi khi đăng nhập'
    })
  }
}
export const me = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = req.userId

    if (!userId) {
      return res.status(401).json({
        message: 'Bạn chưa đăng nhập'
      })
    }

    const user = await getCurrentUser(userId)

    return res.status(200).json({
      user
    })
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'Không tìm thấy người dùng'
    ) {
      return res.status(404).json({
        message: error.message
      })
    }

    console.error('Get current user error:', error)

    return res.status(500).json({
      message: 'Đã xảy ra lỗi khi lấy thông tin người dùng'
    })
  }
}
export const logout = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = req.userId

    if (userId) {
      await revokeUserSessions(userId)
    }
  } catch (error) {
    console.error('Revoke user session error on logout:', error)
  }

  res.clearCookie('token', getAuthClearCookieOptions())

  return res.status(200).json({
    message: 'Đăng xuất thành công'
  })
}

export const googleAuth = async (
  req: Request,
  res: Response
) => {
  try {
    const { credential } = req.body

    const { user, accessToken, isNewUser } = await authenticateWithGoogle(credential)

    res.cookie('token', accessToken, getAuthCookieOptions())

    return res.status(isNewUser ? 201 : 200).json({
      message: isNewUser ? 'Đăng ký tài khoản Google thành công' : 'Đăng nhập Google thành công',
      user
    })
  } catch (error: any) {
    if (error?.message === 'GOOGLE_CLIENT_ID_MISSING') {
      console.error('Google Auth configuration error: GOOGLE_CLIENT_ID is not configured on server')
      return res.status(500).json({
        message: 'Dịch vụ đăng nhập Google chưa được cấu hình'
      })
    }

    if (error?.message?.includes('Email này đã được đăng ký bằng mật khẩu')) {
      return res.status(409).json({
        message: error.message
      })
    }

    if (
      error?.message?.includes('Google ID Token') ||
      error?.message?.includes('chưa được xác minh') ||
      error?.message?.includes('audience không khớp') ||
      error?.message?.includes('không hợp lệ')
    ) {
      return res.status(401).json({
        message: error.message
      })
    }

    console.error('Google Auth unexpected error:', {
      name: error?.name,
      message: error?.message,
      code: error?.code
    })
    return res.status(500).json({
      message: 'Đã xảy ra lỗi khi xác thực với Google'
    })
  }
}

const getFrontendOrigin = (): string => {
  const configured = process.env.FRONTEND_URL?.trim()
  if (configured) {
    return configured.replace(/\/$/, '')
  }
  return 'http://localhost:5173'
}

const resolveGoogleCallbackUri = (req: Request): string => {
  const configured = getGoogleRedirectUri()
  if (configured) return configured
  const host = req.get('host') || `localhost:${process.env.PORT || 3000}`
  return `${req.protocol}://${host}/api/auth/google/callback`
}

const sanitizeOAuthReturnPath = (value: unknown): '/login' | '/register' => {
  return value === 'register' || value === '/register' ? '/register' : '/login'
}

const timingSafeStringEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export const googleAuthStart = (req: Request, res: Response) => {
  const returnTo = sanitizeOAuthReturnPath(req.query.from)
  const frontendOrigin = getFrontendOrigin()

  try {
    const redirectUri = resolveGoogleCallbackUri(req)
    const { url, state, codeVerifier } = createGoogleOAuthAuthorizationUrl(redirectUri)

    res.cookie(
      GOOGLE_OAUTH_TX_COOKIE_NAME,
      JSON.stringify({ state, codeVerifier, returnTo }),
      getGoogleOAuthTxCookieOptions()
    )

    return res.redirect(302, url)
  } catch (error: any) {
    const errorCode =
      error?.message === 'GOOGLE_OAUTH_NOT_CONFIGURED'
        ? 'not_configured'
        : 'auth_failed'
    console.error('Google OAuth start error:', error?.message)
    return res.redirect(302, `${frontendOrigin}${returnTo}?google_error=${errorCode}`)
  }
}

export const googleAuthCallback = async (req: Request, res: Response) => {
  const frontendOrigin = getFrontendOrigin()
  const rawTxCookie = req.cookies?.[GOOGLE_OAUTH_TX_COOKIE_NAME]

  // Luôn xóa cookie transaction ngay khi callback chạy để tránh replay state
  res.clearCookie(GOOGLE_OAUTH_TX_COOKIE_NAME, getGoogleOAuthTxClearCookieOptions())

  let parsedTx: { state?: unknown; codeVerifier?: unknown; returnTo?: unknown } | null = null
  if (typeof rawTxCookie === 'string' && rawTxCookie.trim()) {
    try {
      parsedTx = JSON.parse(rawTxCookie)
    } catch {
      parsedTx = null
    }
  }

  const returnTo = sanitizeOAuthReturnPath(parsedTx?.returnTo)

  if (typeof req.query.error === 'string' && req.query.error.trim()) {
    return res.redirect(302, `${frontendOrigin}${returnTo}?google_error=cancelled`)
  }

  const code = typeof req.query.code === 'string' ? req.query.code.trim() : ''
  const returnedState = typeof req.query.state === 'string' ? req.query.state.trim() : ''
  const expectedState = typeof parsedTx?.state === 'string' ? parsedTx.state : ''
  const codeVerifier = typeof parsedTx?.codeVerifier === 'string' ? parsedTx.codeVerifier : ''

  if (
    !code ||
    !returnedState ||
    !expectedState ||
    !codeVerifier ||
    !timingSafeStringEqual(returnedState, expectedState)
  ) {
    return res.redirect(302, `${frontendOrigin}${returnTo}?google_error=invalid_state`)
  }

  try {
    const redirectUri = resolveGoogleCallbackUri(req)
    const { accessToken } = await exchangeGoogleAuthorizationCode(
      code,
      codeVerifier,
      redirectUri
    )

    res.cookie('token', accessToken, getAuthCookieOptions())
    return res.redirect(302, `${frontendOrigin}/chat`)
  } catch (error: any) {
    let errorCode = 'auth_failed'
    if (error?.message === 'GOOGLE_OAUTH_NOT_CONFIGURED' || error?.message === 'GOOGLE_CLIENT_ID_MISSING') {
      errorCode = 'not_configured'
    } else if (error?.message === GOOGLE_ACCOUNT_CONFLICT_ERROR) {
      errorCode = 'conflict'
    }

    console.error('Google OAuth callback error:', {
      name: error?.name,
      message: error?.message,
      code: error?.code
    })
    return res.redirect(302, `${frontendOrigin}${returnTo}?google_error=${errorCode}`)
  }
}
