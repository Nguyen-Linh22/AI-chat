import { describe, it, expect, vi, beforeEach } from 'vitest'

const { chatSessionFindFirstMock, messageFindManyMock } = vi.hoisted(() => ({
  chatSessionFindFirstMock: vi.fn(),
  messageFindManyMock: vi.fn()
}))

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    chatSession: {
      findFirst: chatSessionFindFirstMock
    },
    message: {
      findMany: messageFindManyMock
    }
  }
}))

import { getChatHistory } from '../../src/ai/context/chat-history.service.js'

describe('getChatHistory', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    chatSessionFindFirstMock.mockResolvedValue({ id: 'chat-1', userId: 'user-1' })
  })

  it('returns the newest N messages reversed into chronological order (oldest -> newest)', async () => {
    // Prisma returns newest first because of orderBy createdAt desc
    messageFindManyMock.mockResolvedValueOnce([
      { id: 'm3', role: 'user', content: 'Turn 3' },
      { id: 'm2', role: 'ai', content: 'Turn 2' },
      { id: 'm1', role: 'user', content: 'Turn 1' }
    ])

    const history = await getChatHistory('chat-1', 'user-1', 20)

    expect(history).toEqual([
      { role: 'user', content: 'Turn 1' },
      { role: 'assistant', content: 'Turn 2' },
      { role: 'user', content: 'Turn 3' }
    ])
  })

  it('applies excludeMessageId and beforeCreatedAt filters when provided', async () => {
    const cutoff = new Date('2026-01-01T10:00:00Z')
    messageFindManyMock.mockResolvedValueOnce([])

    await getChatHistory('chat-1', 'user-1', 10, {
      excludeMessageId: 'msg-current',
      beforeCreatedAt: cutoff
    })

    expect(messageFindManyMock).toHaveBeenCalledWith({
      where: {
        sessionId: 'chat-1',
        id: { not: 'msg-current' },
        createdAt: { lt: cutoff }
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10
    })
  })
})
