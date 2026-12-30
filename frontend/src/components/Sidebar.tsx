import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  createChat,
  deleteChat,
  renameChat,
  type ChatSession,
} from '../services/chatService'
import { logout } from '../services/authService'
import { useAuthStore } from '../stores/authStore'
import { useChatStore } from '../stores/chatStore'
import { useMessageStore } from '../stores/messageStore'
import { ChatActionMenu } from './chat/ChatActionMenu'
import { DeleteChatModal } from './chat/DeleteChatModal'
import { NewChatButton } from './chat/NewChatButton'
import { SearchChatButton } from './chat/SearchChatButton'
import { SearchChatModal } from './chat/SearchChatModal'
import { groupChatsByDate, formatRelativeChatTime } from '../utils/chatDateGroups'
import sidebarDragonLogo from '../assets/sidebar-dragon-logo.webp'
import {
  Sidebar as SidebarContainer,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuAction,
  SidebarFooter,
} from './ui/sidebar'

interface SidebarProps {
  isOpen?: boolean
  onClose?: () => void
  isCollapsed?: boolean
  onToggleCollapse?: () => void
}

function Sidebar({
  isOpen = false,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const navigate = useNavigate()

  const user = useAuthStore((state) => state.user)
  const clearUser = useAuthStore((state) => state.clearUser)

  const chats = useChatStore((state) => state.chats)
  const addChat = useChatStore((state) => state.addChat)
  const removeChat = useChatStore((state) => state.removeChat)
  const updateChat = useChatStore((state) => state.updateChat)
  const setCurrentChatId = useChatStore((state) => state.setCurrentChatId)
  const currentChatId = useChatStore((state) => state.currentChatId)
  const clearChats = useChatStore((state) => state.clearChats)

  // Auto-scroll active chat into viewport & spring-gliding active pill (Prompt #417)
  const activeChatRef = useRef<HTMLLIElement | null>(null)
  const historyListRef = useRef<HTMLDivElement | null>(null)
  const activePillRef = useRef<HTMLDivElement | null>(null)
  const pillInitializedRef = useRef(false)
  const prevCollapsedRef = useRef(isCollapsed)

  useEffect(() => {
    if (currentChatId && activeChatRef.current) {
      if (typeof activeChatRef.current.scrollIntoView === 'function') {
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches

        activeChatRef.current.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'nearest',
        })
      }
    }
  }, [currentChatId])

  const syncActivePill = useCallback((instant: boolean) => {
    const pill = activePillRef.current
    const container = historyListRef.current
    const activeItem = activeChatRef.current
    if (!pill || !container) return

    if (!activeItem || !currentChatId) {
      pill.style.setProperty('--pill-o', '0')
      return
    }

    const containerRect = container.getBoundingClientRect()
    const itemRect = activeItem.getBoundingClientRect()
    const x = itemRect.left - containerRect.left
    const y = itemRect.top - containerRect.top
    const w = itemRect.width
    const h = itemRect.height

    if (instant) {
      pill.style.transition = 'none'
    }

    pill.style.setProperty('--pill-x', `${x}px`)
    pill.style.setProperty('--pill-y', `${y}px`)
    pill.style.setProperty('--pill-w', `${w}px`)
    pill.style.setProperty('--pill-h', `${h}px`)
    pill.style.setProperty('--pill-o', w > 0 && h > 0 ? '1' : '0')

    if (instant) {
      void pill.offsetWidth
      pill.style.transition = ''
    }
  }, [currentChatId])

  // Prompt #417 ArrowDown / ArrowUp keyboard navigation across chat items
  const handleChatNavKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const container = historyListRef.current
    if (!container) return
    const items = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-sidebar-chat-btn="true"]')
    )
    const idx = items.indexOf(event.currentTarget)
    if (idx === -1) return
    const target = event.key === 'ArrowDown' ? items[idx + 1] : items[idx - 1]
    if (!target) return
    event.preventDefault()
    target.focus()
  }, [])

  // Search Modal State
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  // Action Menu & Context Menu State
  const [activeMenuChatId, setActiveMenuChatId] = useState<string | null>(null)
  const [menuMode, setMenuMode] = useState<'popover' | 'context-menu'>('popover')
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | undefined>(undefined)
  const [popoverAnchor, setPopoverAnchor] = useState<{ top: number; bottom: number; left: number; right: number } | undefined>(undefined)

  // Inline Rename State
  const [editingChatId, setEditingChatId] = useState<string | null>(null)
  const [renameTitle, setRenameTitle] = useState('')
  const [renameLoading, setRenameLoading] = useState(false)
  const [renameError, setRenameError] = useState<string | null>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    const modeChanged = prevCollapsedRef.current !== isCollapsed
    const shouldSnap = !pillInitializedRef.current || modeChanged
    syncActivePill(shouldSnap)
    pillInitializedRef.current = Boolean(currentChatId && activeChatRef.current)
    prevCollapsedRef.current = isCollapsed
  }, [currentChatId, chats, isCollapsed, editingChatId, syncActivePill])

  useEffect(() => {
    const container = historyListRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      syncActivePill(true)
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [syncActivePill])

  // Delete Confirmation Modal State
  const [deleteTargetChat, setDeleteTargetChat] = useState<ChatSession | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [createChatError, setCreateChatError] = useState<string | null>(null)

  // Global Shortcut: Ctrl+K / Cmd+K to open conversation search
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        // Do not intercept if delete modal or rename is active
        if (deleteTargetChat || editingChatId) return

        event.preventDefault()
        setIsSearchOpen((prev) => !prev)
      }
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown)
    }
  }, [deleteTargetChat, editingChatId])

  // M7-F04: Close mobile sidebar drawer on Escape and restore focus to opener button
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (event.defaultPrevented) return

      // Do not close mobile drawer if modal, menu, rename, or search is active
      if (deleteTargetChat || activeMenuChatId || editingChatId || isSearchOpen) {
        return
      }

      // Only close if in mobile viewport (desktop sidebar is static)
      const isMobile = () => {
        if (typeof window === 'undefined') return false
        if (typeof window.matchMedia === 'function') {
          const mql = window.matchMedia('(min-width: 768px)')
          if (typeof mql?.matches === 'boolean') {
            return !mql.matches
          }
        }
        return typeof window.innerWidth === 'number' && window.innerWidth < 768
      }

      if (!isMobile()) return

      event.preventDefault()
      onClose?.()

      // Restore focus to the mobile menu open button if present
      const openButton = document.querySelector<HTMLElement>(
        'button[aria-label="Mở menu danh sách đoạn chat"]'
      )
      if (openButton && document.contains(openButton) && typeof openButton.focus === 'function') {
        openButton.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose, deleteTargetChat, activeMenuChatId, editingChatId, isSearchOpen])

  const handleCreateChat = async () => {
    try {
      setCreateChatError(null)
      useMessageStore.getState().abortCurrentStream?.()
      const chat = await createChat()
      addChat(chat)
      setCurrentChatId(chat.id)
      navigate(`/c/${chat.id}`)
      onClose?.()
    } catch (error) {
      console.error('Không thể tạo chat mới:', error)
      setCreateChatError('Không thể tạo đoạn chat mới. Vui lòng thử lại.')
    }
  }

  const handleSelectChat = (chatId: string) => {
    if (currentChatId === chatId) {
      window.dispatchEvent(new CustomEvent('ai-chat-scroll-to-bottom'))
      onClose?.()
      return
    }
    useMessageStore.getState().abortCurrentStream?.()
    setCurrentChatId(chatId)
    navigate(`/c/${chatId}`)
    onClose?.()
  }

  // --- Rename Handlers ---
  const handleStartRename = (chat: ChatSession) => {
    setActiveMenuChatId(null)
    setEditingChatId(chat.id)
    setRenameTitle(chat.title)
    setRenameError(null)
  }

  const handleCancelRename = () => {
    setEditingChatId(null)
    setRenameTitle('')
    setRenameError(null)
  }

  const handleRenameSubmit = async (chatId: string, currentTitle: string) => {
    const trimmedTitle = renameTitle.trim()

    if (!trimmedTitle) {
      setRenameError('Tên cuộc trò chuyện không được để trống')
      return
    }

    if (trimmedTitle.length > 50) {
      setRenameError('Tên cuộc trò chuyện không được vượt quá 50 ký tự')
      return
    }

    if (trimmedTitle === currentTitle) {
      handleCancelRename()
      return
    }

    try {
      setRenameLoading(true)
      setRenameError(null)
      const updatedChat = await renameChat(chatId, trimmedTitle)
      updateChat(updatedChat)
      handleCancelRename()
    } catch (error) {
      console.error('Không thể đổi tên chat:', error)
      setRenameError('Không thể đổi tên đoạn chat. Vui lòng thử lại.')
    } finally {
      setRenameLoading(false)
    }
  }

  useEffect(() => {
    if (editingChatId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [editingChatId])

  // --- Delete Handlers ---
  const handleStartDelete = (chat: ChatSession) => {
    setActiveMenuChatId(null)
    setDeleteTargetChat(chat)
    setDeleteError(null)
  }

  const handleCancelDelete = () => {
    if (isDeleting) return
    setDeleteTargetChat(null)
    setDeleteError(null)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTargetChat || isDeleting) return

    const chatId = deleteTargetChat.id

    try {
      setIsDeleting(true)
      setDeleteError(null)

      // If the target chat is actively streaming, abort its stream early
      const store = useMessageStore.getState()
      if (store.activeChatId === chatId) {
        store.abortCurrentStream?.()
      }

      await deleteChat(chatId)

      // Hardening B: Purge cache and remove chat only after successful deletion on server
      useMessageStore.getState().deleteChatCache(chatId)
      removeChat(chatId)

      if (currentChatId === chatId) {
        const remainingChats = chats.filter((c) => c.id !== chatId)
        if (remainingChats.length > 0) {
          setCurrentChatId(remainingChats[0].id)
          navigate(`/c/${remainingChats[0].id}`)
        } else {
          setCurrentChatId(null)
          navigate('/chat')
        }
      }

      setDeleteTargetChat(null)
    } catch (error) {
      console.error('Không thể xóa chat:', error)
      setDeleteError('Không thể xóa đoạn chat. Vui lòng thử lại.')
    } finally {
      setIsDeleting(false)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
    } catch (error) {
      console.error('Không thể đăng xuất:', error)
    } finally {
      const abortCurrentStream =
        useMessageStore.getState().abortCurrentStream
      if (abortCurrentStream) {
        abortCurrentStream()
      }

      useMessageStore.getState().clearAll()
      clearChats?.()
      clearUser()
      navigate('/login')
    }
  }

  const dateGroups = groupChatsByDate(chats)

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={`fixed inset-0 z-40 bg-black/60 zyricon:bg-black/75 backdrop-blur-xs zyricon:backdrop-blur-sm transition-opacity duration-200 ease-out md:hidden motion-reduce:transition-none ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <SidebarContainer isOpen={isOpen} isCollapsed={isCollapsed}>
        {/* Floating Circular Edge Collapse Toggle (Prompt #417 .u417-tg) */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="sidebar-edge-toggle hidden md:grid place-items-center bg-white dark:bg-[#131923] zyricon:bg-[#140E20] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] zyricon:text-[#C4A5B8] zyricon:hover:text-[#F7F3F6] shadow-[0_0_0_1px_rgba(15,23,42,0.12),0_2px_6px_-2px_rgba(15,23,42,0.28)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.14),0_2px_8px_-2px_rgba(0,0,0,0.72)] zyricon:shadow-[0_0_0_1px_rgba(194,117,149,0.3),0_2px_10px_-2px_rgba(7,4,11,0.85)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 dark:focus-visible:outline-indigo-400 zyricon:focus-visible:outline-[#C27595]"
          title={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          aria-label={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          aria-expanded={!isCollapsed}
          aria-controls="app-sidebar"
        >
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7.5 2.5 4 6l3.5 3.5" />
          </svg>
        </button>

        {/* Sidebar Header */}
        <SidebarHeader>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="group/logo relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] dark:bg-[#0B0F17] zyricon:bg-[#140E20] select-none shadow-xs border border-amber-500/35 dark:border-indigo-500/35 zyricon:border-[#98578D]/40 ring-1 ring-amber-500/15 dark:ring-indigo-500/15 zyricon:ring-[#98578D]/20"
              aria-hidden="true"
            >
              <img
                src={sidebarDragonLogo}
                alt=""
                aria-hidden="true"
                className="h-5 w-5 object-contain select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
              />
              {/* Status Dot */}
              <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-amber-500 dark:bg-indigo-400 zyricon:bg-[#C27595] ring-2 ring-white dark:ring-[#131923] zyricon:ring-[#0C0814] zyricon:shadow-[0_0_6px_rgba(194,117,149,0.8)]" aria-hidden="true" />
            </div>

            {/* Title & subtitle container with Prompt #417 staggered label motion */}
            <div
              className={`sidebar-label-motion flex flex-col min-w-0 select-none ${
                isCollapsed
                  ? 'max-w-0 pointer-events-none'
                  : 'max-w-[140px]'
              }`}
            >
              <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white zyricon:text-[#F7F3F6] leading-none truncate">
                AI Chat
              </h1>
              <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] zyricon:text-[#C4A5B8] font-medium mt-1 flex items-center gap-1 truncate">
                <span className="inline-block h-1 w-1 rounded-full bg-amber-500/70 dark:bg-indigo-400/70 zyricon:bg-[#C27595] shrink-0" />
                Workspace
              </span>
            </div>
          </div>

          {/* Mobile close button (only visible on mobile screens) */}
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] zyricon:border-[#694788]/30 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-[#94A3B8] dark:hover:bg-[#1A2230] dark:hover:text-[#F1F5F9] zyricon:text-[#C4A5B8] zyricon:hover:bg-[#1D152D] zyricon:hover:text-[#F7F3F6] zyricon:hover:border-[#98578D]/50 md:hidden cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:focus-visible:ring-indigo-400/50 zyricon:focus-visible:ring-[#C27595] focus-visible:outline-none ml-auto shrink-0"
            aria-label="Đóng thanh bên"
            title="Đóng thanh bên"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </SidebarHeader>

        {/* Search Chat Button */}
        <SearchChatButton
          onClick={() => setIsSearchOpen(true)}
          isCollapsed={isCollapsed}
        />

        {/* New Chat Button */}
        <NewChatButton
          onClick={handleCreateChat}
          isCollapsed={isCollapsed}
        />

        {createChatError && !isCollapsed && (
          <div
            role="alert"
            className="mx-1 mb-2 flex items-center justify-between gap-2 rounded-xl border border-[#B91E2B]/30 bg-[#B91E2B]/10 px-2.5 py-1.5 text-[11px] text-[#B91E2B] dark:text-[#ff6b78]"
          >
            <span className="min-w-0 leading-snug">{createChatError}</span>
            <button
              type="button"
              onClick={() => setCreateChatError(null)}
              aria-label="Đóng thông báo lỗi"
              className="shrink-0 rounded p-0.5 hover:bg-[#B91E2B]/15 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* Sidebar Content (Chat History) */}
        <SidebarContent className={chats.length === 0 ? 'flex flex-col' : ''}>
          <span className="sr-only">Lịch sử chat</span>

          {chats.length === 0 ? (
            isCollapsed ? (
              <div
                className="my-auto flex flex-col items-center justify-center py-6 text-slate-400 dark:text-gray-500 zyricon:text-[#8F7686] opacity-60"
                title="Chưa có cuộc trò chuyện"
                aria-label="Chưa có cuộc trò chuyện"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span className="sr-only">Chưa có cuộc trò chuyện</span>
              </div>
            ) : (
              <div className="my-auto flex flex-col items-center justify-center px-3 py-8 text-center text-slate-400 dark:text-gray-500 select-none">
                <div className="relative mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-slate-100 to-slate-200/50 dark:from-white/[0.06] dark:to-white/[0.02] zyricon:from-[#1D152D] zyricon:to-[#140E20] text-slate-500 dark:text-indigo-400/80 zyricon:text-[#C27595] ring-1 ring-slate-200/80 dark:ring-white/[0.08] zyricon:ring-[#694788]/30 shadow-xs zyricon:shadow-[0_0_15px_rgba(105,71,136,0.2)]">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-gray-400 zyricon:text-[#E4D7EE]">
                  Chưa có cuộc trò chuyện
                </p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-[#94A3B8] zyricon:text-[#8F7686] max-w-[170px] leading-tight">
                  Nhấn "Chat mới" để bắt đầu cuộc trò chuyện
                </p>
              </div>
            )
          ) : (
            <div ref={historyListRef} className="relative space-y-3">
              {/* Spring-gliding active pill (Prompt #417 .u417-pl) */}
              <div
                ref={activePillRef}
                aria-hidden="true"
                data-testid="sidebar-active-pill"
                className="sidebar-active-pill border border-amber-300/80 dark:border-indigo-500/40 zyricon:border-[#98578D]/55 bg-white/95 dark:bg-transparent zyricon:bg-transparent dark:bg-gradient-to-r dark:from-[rgba(49,46,129,0.42)] dark:to-[rgba(30,27,75,0.28)] zyricon:bg-gradient-to-r zyricon:from-[rgba(105,71,136,0.38)] zyricon:to-[rgba(194,117,149,0.2)] shadow-xs dark:shadow-[0_2px_12px_rgba(0,0,0,0.45)] zyricon:shadow-[0_2px_12px_rgba(7,4,11,0.7)]"
              />

              {isCollapsed ? (
                /* Collapsed Icon-Only Chat History */
                <SidebarMenu className="relative z-10 items-center">
                  {chats.map((chat) => {
                    const isActive = currentChatId === chat.id
                    return (
                      <SidebarMenuItem
                        key={chat.id}
                        ref={isActive ? activeChatRef : undefined}
                        className="rounded-xl"
                        onContextMenu={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          handleCancelRename()
                          setMenuMode('context-menu')
                          setContextMenuPos({ x: e.clientX, y: e.clientY })
                          setActiveMenuChatId(chat.id)
                        }}
                      >
                        <SidebarMenuButton
                          data-sidebar-chat-btn="true"
                          isActive={isActive}
                          tooltip={chat.title}
                          onClick={() => handleSelectChat(chat.id)}
                          onKeyDown={handleChatNavKeyDown}
                          aria-label={chat.title}
                          className={`sidebar-nav-btn relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors duration-200 ${
                            isActive
                              ? 'border-transparent bg-transparent text-amber-700 dark:text-indigo-300 zyricon:text-[#C27595]'
                              : 'border-transparent bg-transparent hover:bg-amber-50/60 dark:hover:bg-[#1E1B4B]/30 hover:border-amber-200/50 zyricon:hover:bg-[rgba(105,71,136,0.18)] text-slate-600 dark:text-[#94A3B8] zyricon:text-[#8F7686] hover:border-slate-300 dark:hover:border-indigo-500/20 zyricon:hover:border-[#694788]/40 hover:text-slate-900 dark:hover:text-white zyricon:hover:text-[#F7F3F6]'
                          }`}
                        >
                          <svg className="sidebar-item-icon h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                          {isActive && (
                            <div
                              className="sidebar-active-indicator absolute -left-1 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-[#F59E0B] to-[#EA580C] dark:from-[#6366F1] dark:to-[#4F46E5] zyricon:bg-[#C27595] shadow-[0_0_6px_rgba(245,158,11,0.6)] dark:shadow-[0_0_8px_rgba(99,102,241,0.8)] zyricon:shadow-[0_0_6px_rgba(194,117,149,0.8)]"
                              aria-hidden="true"
                            />
                          )}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              ) : (
                /* Expanded Time-Grouped Chat History */
                dateGroups.map((group) => (
                  <SidebarGroup key={group.id} className="relative z-10">
                    <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                    <SidebarMenu>
                      {group.chats.map((chat) => {
                        const isActive = currentChatId === chat.id
                        const isEditing = editingChatId === chat.id
                        const isMenuOpen = activeMenuChatId === chat.id
                        const timeAgo = formatRelativeChatTime(chat.updatedAt || chat.createdAt)

                        return (
                          <SidebarMenuItem
                            key={chat.id}
                            ref={isActive ? activeChatRef : undefined}
                            onContextMenu={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              handleCancelRename()
                              setMenuMode('context-menu')
                              setContextMenuPos({ x: e.clientX, y: e.clientY })
                              setActiveMenuChatId(chat.id)
                            }}
                            className={`relative rounded-xl border p-2.5 pl-3 transition-colors duration-200 overflow-hidden ${
                              isActive
                                ? 'sidebar-active-item border-transparent bg-transparent'
                                : 'border-transparent hover:border-slate-200 dark:hover:border-indigo-500/20 zyricon:hover:border-[#694788]/30 bg-transparent hover:bg-slate-100/80 dark:hover:bg-[#1E1B4B]/30 zyricon:hover:bg-[rgba(105,71,136,0.15)]'
                            }`}
                          >
                            {/* Active Indicator Bar */}
                            {isActive && (
                              <div
                                className="sidebar-active-indicator absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-gradient-to-b from-[#F59E0B] to-[#EA580C] dark:from-[#6366F1] dark:to-[#4F46E5] zyricon:bg-gradient-to-b zyricon:from-[#C27595] zyricon:to-[#98578D] shadow-[0_0_8px_rgba(245,158,11,0.5)] dark:shadow-[0_0_8px_rgba(99,102,241,0.8)] zyricon:shadow-[0_0_8px_rgba(194,117,149,0.8)]"
                                aria-hidden="true"
                              />
                            )}

                            {isEditing ? (
                              <div
                                className={`w-full ${renameError ? 'animate-ui-shake' : ''}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="flex items-center gap-1.5">
                                  <svg className="h-4 w-4 shrink-0 text-amber-600 dark:text-indigo-400 zyricon:text-[#C27595]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                  </svg>
                                  <input
                                    ref={renameInputRef}
                                    type="text"
                                    value={renameTitle}
                                    maxLength={50}
                                    disabled={renameLoading}
                                    onChange={(e) => {
                                      setRenameTitle(e.target.value)
                                      setRenameError(null)
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault()
                                        handleRenameSubmit(chat.id, chat.title)
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        handleCancelRename()
                                      }
                                    }}
                                    className="w-full rounded-lg border border-amber-500 dark:border-indigo-500 zyricon:border-[#98578D] bg-white dark:bg-[#0B0F17] zyricon:bg-[#140E20] px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white zyricon:text-[#F7F3F6] outline-none shadow-xs focus:ring-1 focus:ring-amber-500 dark:focus:ring-indigo-400 zyricon:focus:ring-[#C27595]"
                                    aria-label="Tên cuộc trò chuyện mới"
                                    aria-invalid={renameError ? 'true' : undefined}
                                    aria-describedby={renameError ? 'rename-chat-error' : undefined}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRenameSubmit(chat.id, chat.title)}
                                    disabled={renameLoading}
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-r from-[#F59E0B] to-[#EA580C] hover:from-[#EA580C] hover:to-[#F59E0B] dark:from-[#4F46E5] dark:to-[#7C3AED] dark:hover:from-[#7C3AED] dark:hover:to-[#4F46E5] zyricon:bg-[#98578D] zyricon:hover:bg-[#C27595] text-xs font-bold text-white transition cursor-pointer disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:ring-amber-500/50 dark:focus-visible:ring-indigo-400/50 zyricon:focus-visible:ring-[#C27595] focus-visible:outline-none"
                                    title="Lưu tên"
                                    aria-label="Lưu tên"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={handleCancelRename}
                                    disabled={renameLoading}
                                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 dark:border-white/10 zyricon:border-[#694788]/30 bg-slate-100 dark:bg-white/5 zyricon:bg-[#140E20] text-slate-600 dark:text-gray-400 zyricon:text-[#C4A5B8] hover:text-slate-900 dark:hover:text-white zyricon:hover:text-white transition cursor-pointer disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-slate-400 dark:focus-visible:ring-white/40 zyricon:focus-visible:ring-[#C27595] focus-visible:outline-none"
                                    title="Hủy"
                                    aria-label="Hủy đổi tên"
                                  >
                                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </button>
                                </div>

                                <div className="mt-1 flex items-center justify-between text-[11px] pl-5">
                                  <span className="text-slate-600 dark:text-gray-400 zyricon:text-[#8F7686]">
                                    {renameTitle.length}/50
                                  </span>
                                  {renameError && (
                                    <span id="rename-chat-error" role="alert" aria-live="polite" className="text-[#B91E2B] dark:text-[#ff5c6a] truncate max-w-[140px] font-medium" title={renameError}>
                                      {renameError}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <>
                                <SidebarMenuButton
                                  data-sidebar-chat-btn="true"
                                  isActive={isActive}
                                  onClick={() => handleSelectChat(chat.id)}
                                  onKeyDown={handleChatNavKeyDown}
                                  className="sidebar-nav-btn pr-7 hover:bg-transparent dark:hover:bg-transparent"
                                  tooltip={chat.title}
                                >
                                  <div className="flex items-center justify-between gap-2 min-w-0">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <svg
                                        className={`sidebar-item-icon h-4 w-4 shrink-0 ${
                                          isActive
                                            ? 'text-amber-600 dark:text-indigo-400 zyricon:text-[#C27595]'
                                            : 'text-slate-400 dark:text-gray-400 zyricon:text-[#8F7686] group-hover:text-slate-600 dark:group-hover:text-gray-300 zyricon:group-hover:text-[#C4A5B8]'
                                        }`}
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                        strokeWidth={1.75}
                                        aria-hidden="true"
                                      >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                      </svg>
                                      <p
                                        className={`sidebar-label-motion truncate text-xs ${
                                          isActive
                                            ? 'font-semibold text-slate-900 dark:text-white zyricon:text-[#F7F3F6]'
                                            : 'font-medium text-slate-700 dark:text-gray-300 zyricon:text-[#E4D7EE] group-hover:text-slate-900 dark:group-hover:text-white zyricon:group-hover:text-white'
                                        }`}
                                      >
                                        {chat.title}
                                      </p>
                                    </div>
                                    {timeAgo && (
                                      <span
                                        className={`sidebar-label-motion text-[11px] shrink-0 tabular-nums tracking-tight ${
                                          isActive
                                            ? 'text-slate-600 dark:text-gray-300 zyricon:text-[#C4A5B8]'
                                            : 'text-slate-500 dark:text-[#94A3B8] zyricon:text-[#8F7686]'
                                        }`}
                                      >
                                        {timeAgo}
                                      </span>
                                    )}
                                  </div>
                                </SidebarMenuButton>

                                {/* Action "..." Button on Hover / Focus */}
                                <div className="absolute right-2 top-2.5 flex items-center">
                                  <SidebarMenuAction
                                    show={isMenuOpen}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      if (isMenuOpen && menuMode === 'popover') {
                                        setActiveMenuChatId(null)
                                      } else {
                                        handleCancelRename()
                                        const rect = e.currentTarget.getBoundingClientRect()
                                        setPopoverAnchor({
                                          top: rect.top,
                                          bottom: rect.bottom,
                                          left: rect.left,
                                          right: rect.right,
                                        })
                                        setMenuMode('popover')
                                        setActiveMenuChatId(chat.id)
                                      }
                                    }}
                                    title={`Thao tác với đoạn chat "${chat.title}"`}
                                    aria-label={`Thao tác với đoạn chat "${chat.title}"`}
                                    aria-haspopup="menu"
                                    aria-expanded={isMenuOpen}
                                  >
                                    <svg className="h-3.5 w-3.5 text-slate-500 dark:text-gray-400 zyricon:text-[#C4A5B8]" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                      <circle cx="12" cy="5" r="1.75" />
                                      <circle cx="12" cy="12" r="1.75" />
                                      <circle cx="12" cy="19" r="1.75" />
                                    </svg>
                                  </SidebarMenuAction>
                                </div>
                              </>
                            )}
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroup>
                ))
              )}
            </div>
          )}
        </SidebarContent>

        {/* Sidebar Footer */}
        <SidebarFooter>
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-gradient-to-br dark:from-[#1E2837] dark:to-[#131923] zyricon:from-[#221838] zyricon:to-[#140E20] text-slate-700 dark:text-[#F1F5F9] zyricon:text-[#F7F3F6] ring-1 ring-slate-200 dark:ring-white/[0.1] zyricon:ring-[#694788]/40 select-none cursor-pointer hover:ring-amber-400/50 dark:hover:ring-indigo-400/50 zyricon:hover:ring-[#C27595]/50 transition"
                title={(user as { name?: string } | null)?.name || (user?.email ? user.email : 'Tài khoản')}
              >
                <svg className="h-4 w-4 text-slate-600 dark:text-[#94A3B8] zyricon:text-[#C4A5B8]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-amber-500 dark:bg-indigo-400 zyricon:bg-[#C27595] ring-1.5 ring-white dark:ring-[#131923] zyricon:ring-[#0C0814]" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.08] zyricon:border-[#694788]/30 bg-slate-100/70 dark:bg-[#1A2230] zyricon:bg-[#140E20] text-slate-600 hover:text-[#B91E2B] dark:text-[#94A3B8] dark:hover:text-[#ff6b78] zyricon:text-[#C4A5B8] zyricon:hover:text-[#ff6b78] hover:bg-[#B91E2B]/10 dark:hover:bg-[#B91E2B]/15 zyricon:hover:bg-[#B91E2B]/20 hover:border-[#B91E2B]/30 zyricon:hover:border-[#B91E2B]/50 transition-all cursor-pointer focus-visible:ring-2 focus-visible:ring-[#B91E2B]/50 focus-visible:outline-none"
                aria-label="Đăng xuất"
                title="Đăng xuất"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 px-1 mb-2.5">
                <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-gradient-to-br dark:from-[#1E2837] dark:to-[#131923] zyricon:from-[#221838] zyricon:to-[#140E20] text-slate-700 dark:text-[#F1F5F9] zyricon:text-[#F7F3F6] ring-1 ring-slate-200 dark:ring-white/[0.1] zyricon:ring-[#694788]/40 select-none">
                  <svg className="h-4 w-4 text-slate-500 dark:text-[#94A3B8] zyricon:text-[#C4A5B8]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-amber-500 dark:bg-indigo-400 zyricon:bg-[#C27595] ring-1.5 ring-white dark:ring-[#131923] zyricon:ring-[#0C0814]" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-[#F1F5F9] zyricon:text-[#F7F3F6]">
                    {(user as { name?: string } | null)?.name || (user?.email ? user.email.split('@')[0] : 'Người dùng')}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-[#94A3B8] zyricon:text-[#8F7686]">
                    {user?.email ?? ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-white/[0.08] zyricon:border-[#694788]/30 bg-slate-100/70 dark:bg-[#1A2230] zyricon:bg-[#140E20] py-1.5 text-xs font-medium text-slate-700 dark:text-[#94A3B8] zyricon:text-[#C4A5B8] transition-all hover:bg-[#B91E2B]/10 dark:hover:bg-[#B91E2B]/20 zyricon:hover:bg-[#B91E2B]/20 hover:border-[#B91E2B]/40 zyricon:hover:border-[#B91E2B]/50 hover:text-[#B91E2B] dark:hover:text-[#ff6b78] zyricon:hover:text-[#ff6b78] text-center cursor-pointer active:scale-95 focus-visible:ring-2 focus-visible:ring-[#B91E2B]/50 focus-visible:outline-none"
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                >
                  Đăng xuất
                </button>
              </div>
            </>
          )}
        </SidebarFooter>
      </SidebarContainer>

      {/* Floating Action Menu (Popover or Context Menu) */}
      {activeMenuChatId && (() => {
        const targetChat = chats.find((c) => c.id === activeMenuChatId)
        if (!targetChat) return null
        return (
          <ChatActionMenu
            isOpen={true}
            mode={menuMode}
            position={contextMenuPos}
            anchorRect={popoverAnchor}
            onRename={() => handleStartRename(targetChat)}
            onDelete={() => handleStartDelete(targetChat)}
            onClose={() => setActiveMenuChatId(null)}
          />
        )
      })()}

      {/* Delete Confirmation Modal */}
      {deleteTargetChat && (
        <DeleteChatModal
          isOpen={true}
          chatTitle={deleteTargetChat.title}
          isDeleting={isDeleting}
          error={deleteError}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
        />
      )}

      {/* Search Chat Modal */}
      <SearchChatModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        chats={chats}
        currentChatId={currentChatId}
        onSelectChat={handleSelectChat}
      />
    </>
  )
}

export default Sidebar