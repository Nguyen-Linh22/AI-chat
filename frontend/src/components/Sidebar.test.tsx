import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Sidebar from './Sidebar'
import { useMessageStore } from '../stores/messageStore'

const {
  mockUseNavigate,
  mockUseAuthStore,
  mockUseChatStore,
  mockCreateChat,
  mockDeleteChat,
  mockRenameChat,
  mockLogout,
  mockClearChats,
} = vi.hoisted(() => ({
  mockUseNavigate: vi.fn(),
  mockUseAuthStore: vi.fn(),
  mockUseChatStore: vi.fn(),
  mockCreateChat: vi.fn(),
  mockDeleteChat: vi.fn(),
  mockRenameChat: vi.fn(),
  mockLogout: vi.fn(),
  mockClearChats: vi.fn(),
}))

vi.mock('react-router-dom', () => ({
  useNavigate: mockUseNavigate,
}))

vi.mock('../stores/authStore', () => ({
  useAuthStore: mockUseAuthStore,
}))

vi.mock('../stores/chatStore', () => ({
  useChatStore: mockUseChatStore,
}))

vi.mock('../services/chatService', () => ({
  createChat: mockCreateChat,
  deleteChat: mockDeleteChat,
  renameChat: mockRenameChat,
}))

vi.mock('../services/authService', () => ({
  logout: mockLogout,
}))

describe('Sidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    mockUseNavigate.mockReturnValue(vi.fn())

    mockUseAuthStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        user: {
          email: 'test@example.com',
        },
        clearUser: vi.fn(),
      })
    )

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Cuộc trò chuyện thứ nhất',
          },
          {
            id: 'chat-2',
            title: 'Cuộc trò chuyện thứ hai',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
        clearChats: mockClearChats,
      })
    )
  })

  it('should render chat list and current user email', () => {
    render(<Sidebar />)

    expect(
      screen.getByText('Cuộc trò chuyện thứ nhất')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Cuộc trò chuyện thứ hai')
    ).toBeInTheDocument()

    expect(
      screen.getByText('test@example.com')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Lịch sử chat')
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: /Chat mới/i })
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Đăng xuất' })
    ).toBeInTheDocument()
  })

  it('should show empty state when there are no chats', () => {
    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: null,
      })
    )

    render(<Sidebar />)

    expect(
      screen.getByText('Chưa có cuộc trò chuyện')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Cuộc trò chuyện thứ nhất')
    ).not.toBeInTheDocument()

    expect(
      screen.queryByText('Cuộc trò chuyện thứ hai')
    ).not.toBeInTheDocument()
  })

  it('should create a new chat and navigate to it', async () => {
    const user = userEvent.setup()

    const newChat = {
      id: 'chat-new',
      title: 'Đoạn chat mới',
    }

    const addChat = vi.fn()
    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [],
        addChat,
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: null,
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    mockCreateChat.mockResolvedValue(newChat)

    render(<Sidebar />)

    await user.click(
      screen.getByRole('button', { name: /Chat mới/i })
    )

    expect(mockCreateChat).toHaveBeenCalledTimes(1)

    expect(addChat).toHaveBeenCalledWith(newChat)

    expect(setCurrentChatId).toHaveBeenCalledWith('chat-new')

    expect(navigate).toHaveBeenCalledWith('/c/chat-new')
  })

  it('should select a chat and navigate to it', async () => {
    const user = userEvent.setup()

    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Cuộc trò chuyện thứ nhất',
          },
          {
            id: 'chat-2',
            title: 'Cuộc trò chuyện thứ hai',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    render(<Sidebar />)

    await user.click(
      screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ hai/i,
      })
    )

    expect(setCurrentChatId).toHaveBeenCalledWith('chat-2')

    expect(navigate).toHaveBeenCalledWith('/c/chat-2')
  })

  it('should not navigate when selecting the active chat', async () => {
    const user = userEvent.setup()

    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Cuộc trò chuyện thứ nhất',
          },
          {
            id: 'chat-2',
            title: 'Cuộc trò chuyện thứ hai',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    render(<Sidebar />)

    await user.click(
      screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ nhất/i,
      })
    )

    expect(setCurrentChatId).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('should rename a chat and update the store via inline edit', async () => {
    const user = userEvent.setup()

    const updateChat = vi.fn()
    const navigate = vi.fn()

    const updatedChat = {
      id: 'chat-1',
      title: 'Tên chat mới',
    }

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Tên chat cũ',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat,
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)
    mockRenameChat.mockResolvedValue(updatedChat)

    render(<Sidebar />)

    // Open action menu
    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))

    // Click "Đổi tên"
    await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

    // Inline input appears
    const input = screen.getByLabelText('Tên cuộc trò chuyện mới')
    expect(input).toBeInTheDocument()
    expect(input).toHaveValue('Tên chat cũ')

    // Type new title and press Enter
    await user.clear(input)
    await user.type(input, 'Tên chat mới{Enter}')

    expect(mockRenameChat).toHaveBeenCalledWith('chat-1', 'Tên chat mới')
    expect(updateChat).toHaveBeenCalledWith(updatedChat)
  })

  it('should not rename a chat when inline edit is cancelled with Escape', async () => {
    const user = userEvent.setup()

    const updateChat = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Tên chat cũ',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat,
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

    const input = screen.getByLabelText('Tên cuộc trò chuyện mới')
    expect(input).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByLabelText('Tên cuộc trò chuyện mới')).not.toBeInTheDocument()
    expect(mockRenameChat).not.toHaveBeenCalled()
    expect(updateChat).not.toHaveBeenCalled()
  })

  it('should not rename a chat when the new title is empty after trimming', async () => {
    const user = userEvent.setup()

    const updateChat = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Tên chat cũ',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat,
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

    const input = screen.getByLabelText('Tên cuộc trò chuyện mới')
    await user.clear(input)
    await user.type(input, '     {Enter}')

    expect(screen.getByText('Tên cuộc trò chuyện không được để trống')).toBeInTheDocument()
    expect(mockRenameChat).not.toHaveBeenCalled()
    expect(updateChat).not.toHaveBeenCalled()
  })

  it('should show error and keep input open when rename API fails', async () => {
    const user = userEvent.setup()

    const updateChat = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Tên chat cũ',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat,
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    mockRenameChat.mockRejectedValue(new Error('Network error'))

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

    const input = screen.getByLabelText('Tên cuộc trò chuyện mới')
    await user.clear(input)
    await user.type(input, 'Tên mới thất bại{Enter}')

    expect(mockRenameChat).toHaveBeenCalledWith('chat-1', 'Tên mới thất bại')
    expect(await screen.findByText('Không thể đổi tên đoạn chat. Vui lòng thử lại.')).toBeInTheDocument()
    expect(input).toBeInTheDocument()
    expect(input).toHaveValue('Tên mới thất bại')
    expect(updateChat).not.toHaveBeenCalled()
  })

  it('should not delete a chat when deletion is cancelled in modal', async () => {
    const user = userEvent.setup()

    const removeChat = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Tên chat cần giữ',
          },
        ],
        addChat: vi.fn(),
        removeChat,
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Xóa đoạn chat này?')).toBeInTheDocument()
    expect(screen.getAllByText('Tên chat cần giữ')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Hủy bỏ' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockDeleteChat).not.toHaveBeenCalled()
    expect(removeChat).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('should delete an inactive chat without navigating', async () => {
    const user = userEvent.setup()

    const removeChat = vi.fn()
    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Chat đang active',
          },
          {
            id: 'chat-2',
            title: 'Chat cần xóa',
          },
        ],
        addChat: vi.fn(),
        removeChat,
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)
    mockDeleteChat.mockResolvedValue(undefined)

    render(<Sidebar />)

    const actionButtons = screen.getAllByRole('button', { name: /Thao tác với đoạn chat/ })
    await user.click(actionButtons[1])
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getAllByText('Chat cần xóa')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    expect(mockDeleteChat).toHaveBeenCalledWith('chat-2')
    expect(removeChat).toHaveBeenCalledWith('chat-2')
    expect(setCurrentChatId).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('should delete the active chat and navigate to the remaining chat', async () => {
    const user = userEvent.setup()

    const removeChat = vi.fn()
    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Chat đang active',
          },
          {
            id: 'chat-2',
            title: 'Chat còn lại',
          },
        ],
        addChat: vi.fn(),
        removeChat,
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)
    mockDeleteChat.mockResolvedValue(undefined)

    render(<Sidebar />)

    const actionButtons = screen.getAllByRole('button', { name: /Thao tác với đoạn chat/ })
    await user.click(actionButtons[0])
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    expect(mockDeleteChat).toHaveBeenCalledWith('chat-1')
    expect(removeChat).toHaveBeenCalledWith('chat-1')
    expect(setCurrentChatId).toHaveBeenCalledWith('chat-2')
    expect(navigate).toHaveBeenCalledWith('/c/chat-2')
  })

  it('should delete the active last chat and navigate to the chat home', async () => {
    const user = userEvent.setup()

    const removeChat = vi.fn()
    const setCurrentChatId = vi.fn()
    const navigate = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Chat cuối cùng',
          },
        ],
        addChat: vi.fn(),
        removeChat,
        updateChat: vi.fn(),
        setCurrentChatId,
        currentChatId: 'chat-1',
      })
    )

    mockUseNavigate.mockReturnValue(navigate)
    mockDeleteChat.mockResolvedValue(undefined)

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    expect(mockDeleteChat).toHaveBeenCalledWith('chat-1')
    expect(removeChat).toHaveBeenCalledWith('chat-1')
    expect(setCurrentChatId).toHaveBeenCalledWith(null)
    expect(navigate).toHaveBeenCalledWith('/chat')
  })

  it('should show error and keep modal open when delete API fails', async () => {
    const user = userEvent.setup()

    const removeChat = vi.fn()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Chat cần xóa',
          },
        ],
        addChat: vi.fn(),
        removeChat,
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    mockDeleteChat.mockRejectedValue(new Error('Delete error'))

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    expect(await screen.findByText('Không thể xóa đoạn chat. Vui lòng thử lại.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(removeChat).not.toHaveBeenCalled()
  })

  it('should open context menu on right click and allow renaming', async () => {
    const user = userEvent.setup()

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Chat chuột phải',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
      })
    )

    render(<Sidebar />)

    const chatItem = screen.getByRole('button', { name: /^Chat chuột phải/i })
    fireEvent.contextMenu(chatItem)

    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

    expect(screen.getByLabelText('Tên cuộc trò chuyện mới')).toBeInTheDocument()
  })

  it('should logout, clear user, and navigate to login', async () => {
    const user = userEvent.setup()

    const clearUser = vi.fn()
    const navigate = vi.fn()

    mockUseAuthStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        user: { email: 'test@example.com' },
        clearUser,
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    mockLogout.mockResolvedValue(undefined)

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))

    expect(mockLogout).toHaveBeenCalledTimes(1)
    expect(clearUser).toHaveBeenCalledTimes(1)
    expect(mockClearChats).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith('/login')
  })

  it('should clear user and navigate to login even when logout API fails', async () => {
    const user = userEvent.setup()

    const clearUser = vi.fn()
    const navigate = vi.fn()

    mockUseAuthStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        user: { email: 'test@example.com' },
        clearUser,
      })
    )

    mockUseNavigate.mockReturnValue(navigate)

    mockLogout.mockRejectedValue(new Error('Logout API failed'))

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))

    expect(mockLogout).toHaveBeenCalledTimes(1)
    expect(clearUser).toHaveBeenCalledTimes(1)
    expect(mockClearChats).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith('/login')
  })

  it('should render active indicator bar for selected chat and neutral styling for inactive chat', () => {
    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          {
            id: 'chat-1',
            title: 'Active Chat',
          },
          {
            id: 'chat-2',
            title: 'Inactive Chat',
          },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-1',
        clearChats: mockClearChats,
      })
    )

    const { container } = render(<Sidebar />)

    // Active indicator bar
    const indicator = container.querySelector('.sidebar-active-indicator')
    expect(indicator).toBeInTheDocument()

    // Active chat title
    const activeTitle = screen.getByText('Active Chat')
    expect(activeTitle.className).toContain('font-semibold')
    expect(activeTitle.className).toContain('dark:text-white')

    // Inactive chat title
    const inactiveTitle = screen.getByText('Inactive Chat')
    expect(inactiveTitle.className).toContain('text-gray-300')
  })

  it('should be expanded by default and render collapse button', () => {
    const { container } = render(<Sidebar />)
    const aside = container.querySelector('aside')
    expect(aside?.className).toContain('w-[240px]')
    expect(aside?.className).toContain('md:w-[240px]')
    expect(screen.getByRole('button', { name: 'Thu gọn thanh bên' })).toBeInTheDocument()
  })

  it('should call onToggleCollapse when collapse button is clicked', () => {
    const onToggleCollapse = vi.fn()
    render(<Sidebar onToggleCollapse={onToggleCollapse} />)
    const button = screen.getByRole('button', { name: 'Thu gọn thanh bên' })
    fireEvent.click(button)
    expect(onToggleCollapse).toHaveBeenCalledTimes(1)
  })

  it('should apply collapsed classes when isCollapsed is true', () => {
    const { container } = render(<Sidebar isCollapsed={true} />)
    const aside = container.querySelector('aside')
    expect(aside?.className).toContain('md:w-[64px]')
    expect(screen.getByRole('button', { name: 'Mở rộng thanh bên' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Chat mới' })).toBeInTheDocument()
  })

  it('should maintain mobile sidebar behavior with isOpen', () => {
    const onClose = vi.fn()
    const { container, rerender } = render(<Sidebar isOpen={false} onClose={onClose} />)
    let aside = container.querySelector('aside')
    expect(aside?.className).toContain('-translate-x-full')

    rerender(<Sidebar isOpen={true} onClose={onClose} />)
    aside = container.querySelector('aside')
    expect(aside?.className).toContain('translate-x-0')
    const closeBtn = screen.getByRole('button', { name: 'Đóng thanh bên' })
    fireEvent.click(closeBtn)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // === Fix1-Hardening-B Regression Tests ===
  it('Fix1-Hardening-B: preserves messagesCache when deleteChat API fails', async () => {
    const user = userEvent.setup()
    const cachedMsg = {
      id: 'msg-preserved',
      chatSessionId: 'chat-fail',
      role: 'user' as const,
      content: 'Important unsaved query',
      createdAt: '2026-09-27T00:00:00Z',
      attachments: [],
    }

    useMessageStore.setState({
      activeChatId: 'chat-fail',
      messages: [cachedMsg],
      messagesCache: {
        'chat-fail': [cachedMsg],
      },
    })

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [{ id: 'chat-fail', title: 'Chat fail delete' }],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-fail',
      })
    )

    mockDeleteChat.mockRejectedValueOnce(new Error('500 Internal Server Error'))

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))
    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    // Error is shown
    expect(await screen.findByText('Không thể xóa đoạn chat. Vui lòng thử lại.')).toBeInTheDocument()

    // Cache must NOT be wiped
    const store = useMessageStore.getState()
    expect(store.messagesCache['chat-fail']).toEqual([cachedMsg])
    expect(store.messages).toEqual([cachedMsg])
  })

  it('Fix1-Hardening-B: aborts active stream early when active chat is deleted', async () => {
    const user = userEvent.setup()
    let aborted = false

    useMessageStore.setState({
      activeChatId: 'chat-streaming',
      streamingMessageId: 'stream-active',
      abortCurrentStream: () => {
        aborted = true
      },
      messages: [],
      messagesCache: {
        'chat-streaming': [],
      },
    })

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [{ id: 'chat-streaming', title: 'Streaming Chat' }],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-streaming',
      })
    )

    mockDeleteChat.mockResolvedValueOnce(undefined)

    render(<Sidebar />)

    await user.click(screen.getByRole('button', { name: /Thao tác với đoạn chat/ }))
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))
    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    expect(aborted).toBe(true)
    expect(useMessageStore.getState().messagesCache['chat-streaming']).toBeUndefined()
  })

  it('Fix1-Hardening-B: deleting chat A does not affect chat B cache or stream', async () => {
    const user = userEvent.setup()
    let chatBStreamAborted = false

    const chatBMsg = {
      id: 'msg-b',
      chatSessionId: 'chat-b',
      role: 'user' as const,
      content: 'Chat B preserved message',
      createdAt: '2026-09-27T00:00:00Z',
      attachments: [],
    }

    useMessageStore.setState({
      activeChatId: 'chat-b',
      messages: [chatBMsg],
      streamingMessageId: 'stream-b',
      abortCurrentStream: () => {
        chatBStreamAborted = true
      },
      messagesCache: {
        'chat-a': [],
        'chat-b': [chatBMsg],
      },
    })

    mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
      selector({
        chats: [
          { id: 'chat-a', title: 'Chat A' },
          { id: 'chat-b', title: 'Chat B' },
        ],
        addChat: vi.fn(),
        removeChat: vi.fn(),
        updateChat: vi.fn(),
        setCurrentChatId: vi.fn(),
        currentChatId: 'chat-b',
      })
    )

    mockDeleteChat.mockResolvedValueOnce(undefined)

    render(<Sidebar />)

    // Open chat-a menu
    const actionButtons = screen.getAllByRole('button', { name: /Thao tác với đoạn chat/ })
    await user.click(actionButtons[0])
    await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))
    await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))

    // Chat B stream must NOT have been aborted
    expect(chatBStreamAborted).toBe(false)
    // Chat B cache must be preserved
    expect(useMessageStore.getState().messagesCache['chat-b']).toEqual([chatBMsg])
    expect(useMessageStore.getState().messages).toEqual([chatBMsg])
    // Chat A cache must be purged
    expect(useMessageStore.getState().messagesCache['chat-a']).toBeUndefined()
  })

  describe('M7-F04: Mobile Sidebar Escape Key Interaction', () => {
    it('should close mobile sidebar drawer on Escape when open in mobile viewport', () => {
      const onClose = vi.fn()
      // Simulate mobile viewport
      window.innerWidth = 500
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      render(<Sidebar isOpen={true} onClose={onClose} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('should restore focus to opener button when mobile sidebar closes via Escape', () => {
      const onClose = vi.fn()
      window.innerWidth = 500
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      // Create an opener button in document
      const openerButton = document.createElement('button')
      openerButton.setAttribute('aria-label', 'Mở menu danh sách đoạn chat')
      document.body.appendChild(openerButton)

      render(<Sidebar isOpen={true} onClose={onClose} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(document.activeElement).toBe(openerButton)

      document.body.removeChild(openerButton)
    })

    it('should NOT close sidebar on Escape in desktop viewport', () => {
      const onClose = vi.fn()
      window.innerWidth = 1024
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      render(<Sidebar isOpen={true} onClose={onClose} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
    })

    it('should NOT call onClose on Escape when sidebar is closed', () => {
      const onClose = vi.fn()
      window.innerWidth = 500
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      render(<Sidebar isOpen={false} onClose={onClose} />)

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).not.toHaveBeenCalled()
    })

    it('should NOT close mobile sidebar on Escape if DeleteChatModal is open', async () => {
      const user = userEvent.setup()
      const onClose = vi.fn()
      window.innerWidth = 500
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
        selector({
          chats: [{ id: 'chat-1', title: 'Test Chat' }],
          addChat: vi.fn(),
          removeChat: vi.fn(),
          updateChat: vi.fn(),
          setCurrentChatId: vi.fn(),
          currentChatId: 'chat-1',
        })
      )

      render(<Sidebar isOpen={true} onClose={onClose} />)

      // Open action menu then open delete modal
      const actionBtn = screen.getByRole('button', { name: /Thao tác với đoạn chat/ })
      await user.click(actionBtn)
      await user.click(screen.getByRole('menuitem', { name: /Xóa/i }))

      expect(screen.getByRole('dialog')).toBeInTheDocument()

      // Press Escape - should close modal, not the mobile sidebar
      fireEvent.keyDown(document, { key: 'Escape' })

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(onClose).not.toHaveBeenCalled()
    })

    it('cleans up keydown event listener on unmount', () => {
      const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')
      const { unmount } = render(<Sidebar isOpen={true} onClose={vi.fn()} />)

      unmount()
      expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function))
      removeEventListenerSpy.mockRestore()
    })

    it('M7: should scroll active chat into view with auto behavior when prefers-reduced-motion is enabled', () => {
      const originalMatchMedia = window.matchMedia
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))

      const scrollIntoViewMock = vi.fn()
      window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock

      try {
        mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
          selector({
            chats: [{ id: 'chat-active', title: 'Active Chat', updatedAt: new Date().toISOString() }],
            currentChatId: 'chat-active',
            isSidebarCollapsed: false,
            setCurrentChatId: vi.fn(),
            setSidebarCollapsed: vi.fn(),
            loadChats: vi.fn(),
            clearChats: vi.fn(),
          })
        )

        render(<Sidebar isOpen={true} onClose={vi.fn()} />)

        expect(scrollIntoViewMock).toHaveBeenCalledWith(
          expect.objectContaining({
            behavior: 'auto',
            block: 'nearest',
          })
        )
      } finally {
        window.matchMedia = originalMatchMedia
      }
    })
  })

  describe('Conversation Search Integration', () => {
    it('should render the search button in the sidebar', () => {
      render(<Sidebar />)
      expect(
        screen.getByRole('button', { name: /Tìm kiếm cuộc trò chuyện/i })
      ).toBeInTheDocument()
    })

    it('should open the search modal when clicking search button', () => {
      render(<Sidebar />)
      const searchButton = screen.getByRole('button', { name: /Tìm kiếm cuộc trò chuyện/i })
      fireEvent.click(searchButton)

      expect(screen.getByRole('dialog', { name: /Tìm kiếm cuộc trò chuyện/i })).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Tìm kiếm theo tiêu đề cuộc trò chuyện...')).toBeInTheDocument()
    })

    it('should open the search modal when pressing Ctrl+K', () => {
      render(<Sidebar />)
      fireEvent.keyDown(window, { key: 'k', ctrlKey: true })

      expect(screen.getByRole('dialog', { name: /Tìm kiếm cuộc trò chuyện/i })).toBeInTheDocument()
    })

    it('should navigate and close modal when selecting a chat from search', () => {
      const navigateMock = vi.fn()
      mockUseNavigate.mockReturnValue(navigateMock)

      render(<Sidebar />)
      const searchButton = screen.getByRole('button', { name: /Tìm kiếm cuộc trò chuyện/i })
      fireEvent.click(searchButton)

      expect(screen.getByRole('dialog', { name: /Tìm kiếm cuộc trò chuyện/i })).toBeInTheDocument()

      const dialog = screen.getByRole('dialog', { name: /Tìm kiếm cuộc trò chuyện/i });
      const resultItem = within(dialog).getByText('Cuộc trò chuyện thứ hai')
      fireEvent.click(resultItem)

      expect(navigateMock).toHaveBeenCalledWith('/c/chat-2')
      expect(screen.queryByRole('dialog', { name: /Tìm kiếm cuộc trò chuyện/i })).not.toBeInTheDocument()
    })
  })

  describe('M7.2.2-A: Accessibility Hardening', () => {
    it('assigns distinct accessible names to chat action buttons disambiguating by title', () => {
      render(<Sidebar />)
      expect(
        screen.getByRole('button', {
          name: 'Thao tác với đoạn chat "Cuộc trò chuyện thứ nhất"',
        })
      ).toBeInTheDocument()
      expect(
        screen.getByRole('button', {
          name: 'Thao tác với đoạn chat "Cuộc trò chuyện thứ hai"',
        })
      ).toBeInTheDocument()
    })

    it('sets aria-current="page" on the active chat and omits it on inactive chats', () => {
      render(<Sidebar />)
      const activeBtn = screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ nhất/i,
      })
      const inactiveBtn = screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ hai/i,
      })
      expect(activeBtn).toHaveAttribute('aria-current', 'page')
      expect(inactiveBtn).not.toHaveAttribute('aria-current')
    })

    it('sets aria-expanded and aria-controls on the sidebar collapse button', () => {
      const { rerender } = render(<Sidebar isCollapsed={false} />)
      const collapseBtn = screen.getByRole('button', { name: 'Thu gọn thanh bên' })
      expect(collapseBtn).toHaveAttribute('aria-expanded', 'true')
      expect(collapseBtn).toHaveAttribute('aria-controls', 'app-sidebar')

      rerender(<Sidebar isCollapsed={true} />)
      const expandBtn = screen.getByRole('button', { name: 'Mở rộng thanh bên' })
      expect(expandBtn).toHaveAttribute('aria-expanded', 'false')
      expect(expandBtn).toHaveAttribute('aria-controls', 'app-sidebar')
    })

    it('provides id and accessible name for the sidebar complementary landmark', () => {
      const { container } = render(<Sidebar />)
      const aside = container.querySelector('aside')
      expect(aside).toHaveAttribute('id', 'app-sidebar')
      expect(aside).toHaveAttribute('aria-label', 'Thanh bên cuộc trò chuyện')
      expect(
        screen.getByRole('complementary', { name: 'Thanh bên cuộc trò chuyện' })
      ).toBeInTheDocument()
    })

    it('links rename error with aria-invalid, aria-describedby and role="alert"', async () => {
      const user = userEvent.setup()
      render(<Sidebar />)

      await user.click(
        screen.getByRole('button', {
          name: 'Thao tác với đoạn chat "Cuộc trò chuyện thứ nhất"',
        })
      )
      await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

      const input = screen.getByLabelText('Tên cuộc trò chuyện mới')
      expect(input).not.toHaveAttribute('aria-invalid')
      expect(input).not.toHaveAttribute('aria-describedby')

      // Clear input and press Enter to trigger validation error
      await user.clear(input)
      await user.keyboard('{Enter}')

      expect(input).toHaveAttribute('aria-invalid', 'true')
      expect(input).toHaveAttribute('aria-describedby', 'rename-chat-error')

      const alert = screen.getByRole('alert')
      expect(alert).toHaveAttribute('id', 'rename-chat-error')
      expect(alert).toHaveAttribute('aria-live', 'polite')
      expect(alert).toHaveTextContent('Tên cuộc trò chuyện không được để trống')
    })

    it('ensures Save and Cancel rename buttons have visible focus indicator classes', async () => {
      const user = userEvent.setup()
      render(<Sidebar />)

      await user.click(
        screen.getByRole('button', {
          name: 'Thao tác với đoạn chat "Cuộc trò chuyện thứ nhất"',
        })
      )
      await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

      const saveBtn = screen.getByRole('button', { name: 'Lưu tên' })
      const cancelBtn = screen.getByRole('button', { name: 'Hủy đổi tên' })

      expect(saveBtn.className).toContain('focus-visible:ring-2')
      expect(saveBtn.className).toContain('focus-visible:ring-emerald-500/50')
      expect(cancelBtn.className).toContain('focus-visible:ring-2')
      expect(cancelBtn.className).toContain('focus-visible:ring-slate-400')
    })

    it('uses WCAG AA compliant text color tokens for empty state, rename counter, and search kbd', async () => {
      const user = userEvent.setup()

      // 1. Rename counter contrast
      render(<Sidebar />)
      await user.click(
        screen.getByRole('button', {
          name: 'Thao tác với đoạn chat "Cuộc trò chuyện thứ nhất"',
        })
      )
      await user.click(screen.getByRole('menuitem', { name: /Đổi tên/i }))

      const counter = screen.getByText(/24\/50/)
      expect(counter.className).toContain('text-slate-600')
      expect(counter.className).not.toContain('text-slate-400')

      // 2. SearchChatButton kbd contrast
      const kbd = screen.getByText(/Ctrl K|⌘K/)
      expect(kbd.className).toContain('text-slate-600')
      expect(kbd.className).not.toContain('text-slate-400')

      // 3. Empty state subtitle contrast
      mockUseChatStore.mockImplementation((selector: (state: unknown) => unknown) =>
        selector({
          chats: [],
          addChat: vi.fn(),
          removeChat: vi.fn(),
          updateChat: vi.fn(),
          setCurrentChatId: vi.fn(),
          currentChatId: null,
          clearChats: mockClearChats,
        })
      )

      render(<Sidebar />)
      const emptyDesc = screen.getByText('Nhấn "Chat mới" để bắt đầu cuộc trò chuyện')
      expect(emptyDesc.className).toContain('text-slate-600')
      expect(emptyDesc.className).not.toContain('text-slate-400')
    })

    it('marks mobile close button SVG as aria-hidden="true"', () => {
      render(<Sidebar isOpen={true} />)
      const closeBtn = screen.getByRole('button', { name: 'Đóng thanh bên' })
      const svg = closeBtn.querySelector('svg')
      expect(svg).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe('Prompt #417 Sidebar Motion & Keyboard Navigation', () => {
    it('renders floating edge toggle button and sliding active pill', () => {
      const { container } = render(<Sidebar isCollapsed={false} />)

      const edgeToggle = container.querySelector('.sidebar-edge-toggle')
      expect(edgeToggle).toBeInTheDocument()
      expect(edgeToggle).toHaveAttribute('aria-expanded', 'true')
      expect(edgeToggle).toHaveAttribute('aria-controls', 'app-sidebar')

      const pill = screen.getByTestId('sidebar-active-pill')
      expect(pill).toBeInTheDocument()
      expect(pill).toHaveAttribute('aria-hidden', 'true')
    })

    it('moves focus between chat items with ArrowDown and ArrowUp keys', () => {
      render(<Sidebar />)

      const firstChatBtn = screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ nhất/i,
      })
      const secondChatBtn = screen.getByRole('button', {
        name: /^Cuộc trò chuyện thứ hai/i,
      })

      firstChatBtn.focus()
      expect(document.activeElement).toBe(firstChatBtn)

      fireEvent.keyDown(firstChatBtn, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(secondChatBtn)

      fireEvent.keyDown(secondChatBtn, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(firstChatBtn)
    })

    it('syncs sliding pill CSS coordinates to the active chat item', () => {
      const originalGetBcr = HTMLElement.prototype.getBoundingClientRect
      HTMLElement.prototype.getBoundingClientRect = function () {
        if (this.classList.contains('sidebar-active-item')) {
          return {
            x: 0,
            y: 48,
            top: 48,
            left: 0,
            right: 210,
            bottom: 88,
            width: 210,
            height: 40,
            toJSON: () => {},
          } as DOMRect
        }
        return {
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          right: 210,
          bottom: 200,
          width: 210,
          height: 200,
          toJSON: () => {},
        } as DOMRect
      }

      try {
        render(<Sidebar />)
        const pill = screen.getByTestId('sidebar-active-pill')
        expect(pill.style.getPropertyValue('--pill-y')).toBe('48px')
        expect(pill.style.getPropertyValue('--pill-h')).toBe('40px')
        expect(pill.style.getPropertyValue('--pill-o')).toBe('1')
      } finally {
        HTMLElement.prototype.getBoundingClientRect = originalGetBcr
      }
    })
  })
})
