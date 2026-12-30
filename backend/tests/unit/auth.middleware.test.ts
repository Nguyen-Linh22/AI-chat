import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'

const { userFindUniqueMock } = vi.hoisted(() => ({
  userFindUniqueMock: vi.fn()
}))

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: userFindUniqueMock
    }
  }
}))

import { authMiddleware } from '../../src/middlewares/auth.middleware.js'

describe('authMiddleware', () => {
  const originalSecret = process.env.JWT_SECRET

  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret-key-at-least-32-characters'
  })

  afterEach(() => {
    process.env.JWT_SECRET = originalSecret
  })

  it('returns 401 when JWT signature is invalid', async () => {
    const req = { cookies: { token: 'invalid.jwt.token' } } as unknown as Request
    const json = vi.fn()
    const status = vi.fn().mockReturnValue({ json })
    const res = { status } as unknown as Response
    const next = vi.fn() as unknown as NextFunction

    await authMiddleware(req, res, next)

    expect(status).toHaveBeenCalledWith(401)
    expect(next).not.toHaveBeenCalled()
  })

  it('forwards transient database errors to next(error) instead of returning 401', async () => {
    const validToken = jwt.sign(
      { userId: 'user-1', tokenVersion: 0 },
      process.env.JWT_SECRET!
    )
    const dbError = new Error('Connection terminated unexpectedly')
    userFindUniqueMock.mockRejectedValueOnce(dbError)

    const req = { cookies: { token: validToken } } as unknown as Request
    const status = vi.fn()
    const res = { status } as unknown as Response
    const next = vi.fn() as unknown as NextFunction

    await authMiddleware(req, res, next)

    expect(status).not.toHaveBeenCalled()
    expect(next).toHaveBeenCalledWith(dbError)
  })
})
