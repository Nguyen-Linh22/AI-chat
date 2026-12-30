import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ChatArea from '../components/ChatArea'
import App from '../App'
import { useAuthStore } from '../stores/authStore'
import { useChatStore } from '../stores/chatStore'
import { useMessageStore } from '../stores/messageStore'
import { useAIStore } from '../stores/aiStore'

const {
  createChatMock,
  streamMessageMock,
  getMessagesMock,
  getCurrentUserMock,
  getAIModelsMock,
  getChatsMock,
} = vi.hoisted(() => ({
  createChatMock: vi.fn(),
  streamMessageMock: vi.fn(),
  getMessagesMock: vi.fn(),
  getCurrentUserMock: vi.fn(),
  getAIModelsMock: vi.fn(),
  getChatsMock: vi.fn(),
}))

vi.mock('../services/chatService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/chatService')>()
  return {
    ...actual,
    createChat: createChatMock,
    getChats: getChatsMock,
  }
})

vi.mock('../services/streamService', () => ({
  streamMessage: streamMessageMock,
}))

vi.mock('../services/messageService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/messageService')>()
  return {
    ...actual,
    getMessages: getMessagesMock,
  }
})

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/authService')>()
  return {
    ...actual,
    getCurrentUser: getCurrentUserMock,
  }
})

vi.mock('../services/aiService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/aiService')>()
  return {
    ...actual,
    getAIModels: getAIModelsMock,
  }
})

describe('Priority Fixes Integration Regressions (#2, #3, #4)', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    useAuthStore.setState({
      user: { id: 'u-1', email: 'alice@example.com', createdAt: '2026-01-01T00:00:00Z' },
      authChecked: true,
    })
    useChatStore.setState({ chats: [], currentChatId: null })
    useMessageStore.getState().clearAll()
    useAIStore.setState({
      models: [{ id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash', provider: 'gemini', model: 'gemini-3.6-flash', available: true }],
      selectedModelId: 'gemini-3.6-flash',
    })

    getAIModelsMock.mockResolvedValue([
      { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash', provider: 'gemini', model: 'gemini-3.6-flash', available: true },
    ])
    getChatsMock.mockResolvedValue([])
    getMessagesMock.mockResolvedValue({ messages: [], nextCursor: null, hasMore: false })
  })

  it('#2 & #3: auto-creating chat from WelcomeScreen does not self-abort stream, and 2nd message does not prepend 1st answer', async () => {
    const user = userEvent.setup()

    createChatMock.mockResolvedValueOnce({
      id: 'new-chat-1',
      userId: 'u-1',
      title: 'Đoạn chat mới',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    })

    let firstSignalAborted = false
    let observedSecondStreamTexts: string[] = []

    streamMessageMock
      .mockImplementationOnce(async (_chatId, _content, _modelId, onChunk, signal) => {
        // Yield so ChatArea's useEffect([currentChatId]) runs while stream #1 is in flight
        await new Promise((resolve) => setTimeout(resolve, 30))
        firstSignalAborted = Boolean(signal?.aborted)
        onChunk('First reply')
        return {
          userMessage: {
            id: 'u-msg-1',
            chatSessionId: 'new-chat-1',
            role: 'user',
            content: 'Hello 1',
            createdAt: '2026-01-01T00:00:01Z',
            attachments: [],
          },
          assistantMessage: {
            id: 'ai-msg-1',
            chatSessionId: 'new-chat-1',
            role: 'assistant',
            content: 'First reply',
            createdAt: '2026-01-01T00:00:02Z',
            attachments: [],
          },
        }
      })
      .mockImplementationOnce(async (_chatId, _content, _modelId, onChunk) => {
        onChunk('Second reply')
        await new Promise((resolve) => setTimeout(resolve, 60))
        const streamingMsgs = useMessageStore.getState().messages
        const activeAssistant = streamingMsgs[streamingMsgs.length - 1]
        observedSecondStreamTexts.push(activeAssistant?.content ?? '')
        return {
          userMessage: {
            id: 'u-msg-2',
            chatSessionId: 'new-chat-1',
            role: 'user',
            content: 'Hello 2',
            createdAt: '2026-01-01T00:00:03Z',
            attachments: [],
          },
          assistantMessage: {
            id: 'ai-msg-2',
            chatSessionId: 'new-chat-1',
            role: 'assistant',
            content: 'Second reply',
            createdAt: '2026-01-01T00:00:04Z',
            attachments: [],
          },
        }
      })

    render(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatArea />
      </MemoryRouter>
    )

    const textarea = screen.getByPlaceholderText('Nhập tin nhắn...')
    await user.type(textarea, 'Hello 1{Enter}')

    await waitFor(() => {
      expect(screen.getByText('First reply')).toBeInTheDocument()
      expect(textarea).not.toBeDisabled()
      expect(textarea).toHaveValue('')
    }, { timeout: 3000 })

    expect(firstSignalAborted).toBe(false)
    expect(getMessagesMock).not.toHaveBeenCalled()

    await user.type(textarea, 'Hello 2')

    // Wait for ChatInput 1500ms cooldown to expire before submitting 2nd message
    const sendButton = screen.getByRole('button', { name: 'Gửi' })
    await waitFor(() => {
      expect(sendButton).not.toBeDisabled()
    }, { timeout: 3000 })

    await user.click(sendButton)

    await waitFor(() => {
      expect(screen.getByText('Second reply')).toBeInTheDocument()
      expect(observedSecondStreamTexts.length).toBeGreaterThan(0)
    }, { timeout: 3000 })

    expect(observedSecondStreamTexts[0]).not.toContain('First reply')
    expect(observedSecondStreamTexts[0].startsWith('Second')).toBe(true)
  }, 15000)

  it('#4: redirects unauthenticated visitor from /chat to /login without showing hardcoded test user', async () => {
    useAuthStore.setState({ user: null, authChecked: false })
    getCurrentUserMock.mockResolvedValueOnce(null)

    render(
      <MemoryRouter initialEntries={['/chat']}>
        <App />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByTestId('login-page-root')).toBeInTheDocument()
    })

    expect(screen.queryByText('Test User 2')).not.toBeInTheDocument()
    expect(screen.queryByText('testuser2@ai.com')).not.toBeInTheDocument()
  })
})
