import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import ErrorBoundary from '../components/ErrorBoundary'
import { groupChatsByDate } from '../utils/chatDateGroups'
import { useChatStore } from '../stores/chatStore'
import { useMessageStore, MAX_CACHED_CHATS } from '../stores/messageStore'
import { deleteMessage } from '../services/messageService'
import { apiClient } from '../services/apiClient'
import type { ChatSession } from '../services/chatService'
import { useAuthStore } from '../stores/authStore'

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/authService')>()
  return {
    ...actual,
    getCurrentUser: vi.fn().mockResolvedValue(null),
  }
})

describe('Group 2 Frontend Fixes (#9, #11, #12, #13)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useChatStore.setState({ chats: [], currentChatId: null })
    useMessageStore.getState().clearAll()
    useAuthStore.setState({ user: null, authChecked: true })
  })

  describe('#9 updatedAt grouping & chatStore.touchChat', () => {
    it('groups chats using updatedAt over createdAt', () => {
      const refDate = new Date(2026, 9, 12, 14, 0, 0)
      const chats: ChatSession[] = [
        {
          id: 'chat-old-created-fresh-updated',
          userId: 'u1',
          title: 'Active old chat',
          createdAt: new Date(2026, 8, 1, 10, 0, 0).toISOString(),
          updatedAt: new Date(2026, 9, 12, 13, 0, 0).toISOString(),
        },
      ]

      const groups = groupChatsByDate(chats, refDate)
      expect(groups).toHaveLength(1)
      expect(groups[0].id).toBe('today')
      expect(groups[0].label).toBe('Hôm nay')
    })

    it('touchChat updates title/updatedAt and moves chat to top of list', () => {
      useChatStore.setState({
        chats: [
          { id: 'c1', userId: 'u1', title: 'Chat 1', createdAt: '2026-01-01', updatedAt: '2026-01-02' },
          { id: 'c2', userId: 'u1', title: 'Đoạn chat mới', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
        ],
        currentChatId: 'c2',
      })

      useChatStore.getState().touchChat('c2', {
        title: 'Tiêu đề tự động',
        updatedAt: '2026-01-05T00:00:00.000Z',
      })

      const chats = useChatStore.getState().chats
      expect(chats[0].id).toBe('c2')
      expect(chats[0].title).toBe('Tiêu đề tự động')
      expect(chats[0].updatedAt).toBe('2026-01-05T00:00:00.000Z')
    })
  })

  describe('#11 deleteMessage client endpoint', () => {
    it('calls DELETE /api/chats/:chatId/messages/:messageId', async () => {
      const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValue({
        ok: true,
      } as Response)

      await deleteMessage('chat-1', 'msg-1')
      expect(deleteSpy).toHaveBeenCalledWith('/api/chats/chat-1/messages/msg-1')
    })

    it('throws when deleteMessage response is not ok', async () => {
      vi.spyOn(apiClient, 'delete').mockResolvedValue({
        ok: false,
      } as Response)

      await expect(deleteMessage('chat-1', 'msg-1')).rejects.toThrow('Không thể xóa tin nhắn')
    })
  })

  describe('#12 404 Route & ErrorBoundary', () => {
    it('renders 404 NotFoundPage for unknown routes', () => {
      render(
        <MemoryRouter initialEntries={['/duong-dan-khong-ton-tai']}>
          <App />
        </MemoryRouter>
      )

      expect(screen.getByText('404')).toBeInTheDocument()
      expect(screen.getByText('Không tìm thấy trang')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Quay lại đoạn chat/i })).toHaveAttribute('href', '/chat')
    })

    it('ErrorBoundary catches render exceptions and displays fallback UI', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      function Boom(): never {
        throw new Error('Test render crash')
      }

      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>
      )

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(screen.getByText('Đã xảy ra lỗi không mong muốn')).toBeInTheDocument()
      consoleErrorSpy.mockRestore()
    })
  })

  describe('#13 messageStore LRU eviction & fast-path updateMessage', () => {
    it('evicts oldest cached chats when exceeding MAX_CACHED_CHATS while preserving active chat', () => {
      const store = useMessageStore.getState()
      store.setActiveChatId('chat-0')

      for (let i = 0; i < MAX_CACHED_CHATS + 5; i++) {
        useMessageStore.getState().setCachedMessages(`chat-${i}`, [
          {
            id: `m-${i}`,
            chatSessionId: `chat-${i}`,
            role: 'user',
            content: `msg ${i}`,
            createdAt: '2026-01-01T00:00:00.000Z',
            attachments: [],
          },
        ])
      }

      const { messagesCache } = useMessageStore.getState()
      expect(Object.keys(messagesCache).length).toBe(MAX_CACHED_CHATS)
      expect(messagesCache['chat-0']).toBeDefined() // activeChatId preserved
      expect(messagesCache[`chat-${MAX_CACHED_CHATS + 4}`]).toBeDefined()
      expect(messagesCache['chat-1']).toBeUndefined() // evicted as oldest non-active
    })

    it('updateMessage updates only active chat cache without mutating other cached entries', () => {
      const otherChatMsgs = [
        {
          id: 'other-1',
          chatSessionId: 'chat-other',
          role: 'user' as const,
          content: 'Other',
          createdAt: '2026-01-01T00:00:00.000Z',
          attachments: [],
        },
      ]
      useMessageStore.getState().setCachedMessages('chat-other', otherChatMsgs)
      useMessageStore.getState().setActiveChatId('chat-active')
      useMessageStore.getState().setCachedMessages('chat-active', [
        {
          id: 'active-1',
          chatSessionId: 'chat-active',
          role: 'assistant',
          content: 'Hel',
          createdAt: '2026-01-01T00:00:00.000Z',
          attachments: [],
        },
      ])

      useMessageStore.getState().updateMessage('active-1', 'Hello')

      const state = useMessageStore.getState()
      expect(state.messages[0].content).toBe('Hello')
      expect(state.messagesCache['chat-active'][0].content).toBe('Hello')
      // Reference equality proves unrelated cache entry wasn't scanned/cloned
      expect(state.messagesCache['chat-other']).toBe(otherChatMsgs)
    })
  })
})
