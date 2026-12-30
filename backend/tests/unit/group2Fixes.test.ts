import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import type { Request, Response } from 'express'

const {
  chatSessionFindFirstMock,
  chatSessionUpdateMock,
  messageCreateMock,
  prismaDisconnectMock
} = vi.hoisted(() => ({
  chatSessionFindFirstMock: vi.fn(),
  chatSessionUpdateMock: vi.fn(),
  messageCreateMock: vi.fn(),
  prismaDisconnectMock: vi.fn()
}))

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    chatSession: {
      findFirst: chatSessionFindFirstMock,
      update: chatSessionUpdateMock
    },
    message: {
      create: messageCreateMock
    },
    $disconnect: prismaDisconnectMock
  }
}))

import {
  buildAutoChatTitle,
  createMessage,
  createAssistantMessage,
  DEFAULT_CHAT_TITLE
} from '../../src/services/message.service.js'
import { renameChatSchema } from '../../src/validators/chat.validator.js'
import { validateUploadedFile } from '../../src/validators/file.validator.js'

describe('Group 2 Backend Fixes (#9, #11)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('#9 ChatSession.updatedAt & auto-title', () => {
    it('buildAutoChatTitle normalizes whitespace and truncates cleanly to <= 50 chars', () => {
      expect(buildAutoChatTitle('   Xin   chào\n\tthế giới   ')).toBe('Xin chào thế giới')
      const longMsg = 'Đây là một câu hỏi rất dài vượt quá năm mươi ký tự để kiểm tra cắt tiêu đề tự động'
      const title = buildAutoChatTitle(longMsg)
      expect(title.length).toBeLessThanOrEqual(50)
      expect(title.endsWith('...')).toBe(true)
    })

    it('createMessage updates updatedAt and auto-titles default chats from first user message', async () => {
      chatSessionFindFirstMock.mockResolvedValueOnce({
        id: 'chat-1',
        userId: 'user-1',
        title: DEFAULT_CHAT_TITLE
      })
      messageCreateMock.mockResolvedValueOnce({
        id: 'msg-1',
        sessionId: 'chat-1',
        role: 'user',
        content: 'Giải thích React hooks giúp tôi'
      })
      chatSessionUpdateMock.mockResolvedValueOnce({})

      await createMessage('chat-1', 'user-1', 'Giải thích React hooks giúp tôi')

      expect(chatSessionUpdateMock).toHaveBeenCalledWith({
        where: { id: 'chat-1' },
        data: {
          updatedAt: expect.any(Date),
          title: 'Giải thích React hooks giúp tôi'
        }
      })
    })

    it('createMessage updates updatedAt without overwriting custom chat title', async () => {
      chatSessionFindFirstMock.mockResolvedValueOnce({
        id: 'chat-1',
        userId: 'user-1',
        title: 'Tiêu đề người dùng tự đặt'
      })
      messageCreateMock.mockResolvedValueOnce({
        id: 'msg-2',
        sessionId: 'chat-1',
        role: 'user',
        content: 'Tin nhắn tiếp theo'
      })
      chatSessionUpdateMock.mockResolvedValueOnce({})

      await createMessage('chat-1', 'user-1', 'Tin nhắn tiếp theo')

      expect(chatSessionUpdateMock).toHaveBeenCalledWith({
        where: { id: 'chat-1' },
        data: {
          updatedAt: expect.any(Date)
        }
      })
    })

    it('createAssistantMessage touches chatSession.updatedAt', async () => {
      chatSessionFindFirstMock.mockResolvedValueOnce({
        id: 'chat-1',
        userId: 'user-1',
        title: 'Chat'
      })
      messageCreateMock.mockResolvedValueOnce({
        id: 'msg-ai',
        sessionId: 'chat-1',
        role: 'ai',
        content: 'Phản hồi AI'
      })
      chatSessionUpdateMock.mockResolvedValueOnce({})

      await createAssistantMessage('chat-1', 'user-1', 'Phản hồi AI')

      expect(chatSessionUpdateMock).toHaveBeenCalledWith({
        where: { id: 'chat-1' },
        data: { updatedAt: expect.any(Date) }
      })
    })
  })

  describe('#11 Sync title length (50) and file upload allowlist (PDF/TXT only)', () => {
    const tmpFiles: string[] = []

    afterEach(() => {
      for (const f of tmpFiles.splice(0)) {
        if (fs.existsSync(f)) {
          fs.unlinkSync(f)
        }
      }
    })

    it('renameChatSchema enforces 50-char maximum matching frontend', () => {
      expect(renameChatSchema.safeParse({ title: 'a'.repeat(50) }).success).toBe(true)
      const tooLong = renameChatSchema.safeParse({ title: 'a'.repeat(51) })
      expect(tooLong.success).toBe(false)
      if (!tooLong.success) {
        expect(tooLong.error.issues[0].message).toContain('50 ký tự')
      }
    })

    it('validateUploadedFile rejects PNG image uploads', () => {
      const tmpPath = path.join(os.tmpdir(), `test-${Date.now()}.png`)
      fs.writeFileSync(tmpPath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      tmpFiles.push(tmpPath)

      const statusMock = vi.fn().mockReturnThis()
      const jsonMock = vi.fn()
      const nextMock = vi.fn()
      const req = {
        file: {
          originalname: 'photo.png',
          mimetype: 'image/png',
          size: 8,
          path: tmpPath
        }
      } as unknown as Request
      const res = { status: statusMock, json: jsonMock } as unknown as Response

      validateUploadedFile(req, res, nextMock)

      expect(statusMock).toHaveBeenCalledWith(400)
      expect(nextMock).not.toHaveBeenCalled()
    })

    it('validateUploadedFile accepts valid TXT uploads', () => {
      const tmpPath = path.join(os.tmpdir(), `test-${Date.now()}.txt`)
      fs.writeFileSync(tmpPath, 'Hello world')
      tmpFiles.push(tmpPath)

      const statusMock = vi.fn().mockReturnThis()
      const jsonMock = vi.fn()
      const nextMock = vi.fn()
      const req = {
        file: {
          originalname: 'notes.txt',
          mimetype: 'text/plain',
          size: 11,
          path: tmpPath
        }
      } as unknown as Request
      const res = { status: statusMock, json: jsonMock } as unknown as Response

      validateUploadedFile(req, res, nextMock)

      expect(nextMock).toHaveBeenCalledTimes(1)
      expect(statusMock).not.toHaveBeenCalled()
    })
  })
})
