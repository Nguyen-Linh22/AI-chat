import { useRef, useState, useEffect, useCallback, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChatStore } from '../stores/chatStore'
import { useAIStore } from '../stores/aiStore'
import { useMessageStore } from '../stores/messageStore'
import { useThemeStore } from '../stores/themeStore'
import { streamMessage } from '../services/streamService'
import { createChat } from '../services/chatService'
import { useTypewriterQueue } from '../hooks/useTypewriterQueue'
import { ExpandedEditorModal } from './chat/ExpandedEditorModal'
import './chat/AttachmentSpeedDial.css'

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MiB (10,485,760 bytes)
const ALLOWED_EXTENSIONS = ['.pdf', '.txt'] as const
const DEFAULT_CHAT_TITLE = 'Đoạn chat mới'
const MAX_CHAT_TITLE_LENGTH = 50

const buildAutoChatTitle = (text: string): string => {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  return normalized.length <= MAX_CHAT_TITLE_LENGTH
    ? normalized
    : `${normalized.slice(0, MAX_CHAT_TITLE_LENGTH - 3).trimEnd()}...`
}

interface FileValidationResult {
  isValid: boolean
  error?: string
}

const validateFile = (file: File): FileValidationResult => {
  if (file.size === 0) {
    return {
      isValid: false,
      error: 'File không được để rỗng.'
    }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      isValid: false,
      error: 'File không được vượt quá 10 MB.'
    }
  }

  const lastDot = file.name.lastIndexOf('.')
  const ext = lastDot !== -1 ? file.name.slice(lastDot).toLowerCase() : ''

  if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
    return {
      isValid: false,
      error: 'Chỉ hỗ trợ file tài liệu định dạng PDF hoặc TXT.'
    }
  }

  // Nếu trình duyệt cung cấp MIME type (không rỗng), kiểm tra tính tương thích với extension
  if (file.type) {
    const normalizedType = file.type.toLowerCase()
    if (ext === '.pdf' && normalizedType !== 'application/pdf') {
      return {
        isValid: false,
        error: 'Định dạng MIME không khớp với file PDF.'
      }
    }
    if (ext === '.txt' && normalizedType !== 'text/plain') {
      return {
        isValid: false,
        error: 'Định dạng MIME không khớp với file TXT.'
      }
    }
  }

  return { isValid: true }
}

function ChatInput() {
  const navigate = useNavigate()
  const currentChatId = useChatStore((state) => state.currentChatId)
  const addChat = useChatStore((state) => state.addChat)
  const setCurrentChatId = useChatStore((state) => state.setCurrentChatId)
  const models = useAIStore((state) => state.models)
  const selectedModelId = useAIStore((state) => state.selectedModelId)
  const effectiveModelId = selectedModelId || (models && models.length > 0 ? models[0].id : null)
  const selectedModel = models?.find((m) => m.id === (selectedModelId || effectiveModelId)) || models?.[0]

  const addMessage = useMessageStore((state) => state.addMessage)
  const updateMessage = useMessageStore((state) => state.updateMessage)
  const streamingMessageId = useMessageStore((state) => state.streamingMessageId)
  const setStreamingMessageId = useMessageStore((state) => state.setStreamingMessageId)
  const abortCurrentStream = useMessageStore((state) => state.abortCurrentStream)
  const setAbortCurrentStream = useMessageStore((state) => state.setAbortCurrentStream)
  const replaceMessage = useMessageStore((state) => state.replaceMessage)
  const removeMessage = useMessageStore((state) => state.removeMessage)

  const theme = useThemeStore((state) => state.theme)
  const isZyricon = theme === 'zyricon'

  const [content, setContent] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [isCooldown, setIsCooldown] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isAttachmentOpen, setIsAttachmentOpen] = useState(false)
  const [attachNotice, setAttachNotice] = useState<string | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const isActive = isSending || isTyping || Boolean(streamingMessageId)

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const attachmentButtonRef = useRef<HTMLButtonElement | null>(null)
  const attachmentPopoverRef = useRef<HTMLDivElement | null>(null)
  const attachNoticeTimerRef = useRef<number | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const currentRunIdRef = useRef<string | null>(null)
  const dragCounterRef = useRef<number>(0)
  // true khi user chủ động bấm Dừng (phân biệt với lỗi thật sự)
  const isStoppingRef = useRef(false)
  const { enqueue, waitDrained, flushAll, reset: resetQueue } = useTypewriterQueue()

  const MAX_HEIGHT = 200

  const isMountedRef = useRef(true)

  // Patch 2.3: Unmount hardening - hủy stream đang hoạt động và giải phóng typewriter queue
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      currentRunIdRef.current = null
      dragCounterRef.current = 0
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
      if (attachNoticeTimerRef.current !== null) {
        window.clearTimeout(attachNoticeTimerRef.current)
        attachNoticeTimerRef.current = null
      }
      resetQueue()
    }
  }, [resetQueue])

  const showAttachNotice = useCallback((message: string) => {
    setAttachNotice(message)
    if (attachNoticeTimerRef.current !== null) {
      window.clearTimeout(attachNoticeTimerRef.current)
    }
    attachNoticeTimerRef.current = window.setTimeout(() => {
      if (isMountedRef.current) {
        setAttachNotice(null)
      }
      attachNoticeTimerRef.current = null
    }, 1800)
  }, [])

  // Prompt #011 keyboard Arrow navigation across radial attachment actions
  const handleRadialItemKeyDown = useCallback((event: React.KeyboardEvent<HTMLButtonElement>) => {
    const dir =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0
    if (!dir) return
    const popover = attachmentPopoverRef.current
    if (!popover) return
    const items = Array.from(
      popover.querySelectorAll<HTMLButtonElement>('button[data-attach-radial-item="true"]')
    )
    const idx = items.indexOf(event.currentTarget)
    if (idx === -1 || items.length < 2) return
    event.preventDefault()
    items[(idx + dir + items.length) % items.length]?.focus()
  }, [])

  // M6.2: Ngăn trình duyệt mở file sang tab mới khi thả file ra ngoài composer
  useEffect(() => {
    const handleWindowDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types && Array.from(event.dataTransfer.types).includes('Files')) {
        event.preventDefault()
      }
    }

    const handleWindowDrop = (event: DragEvent) => {
      if (event.dataTransfer?.types && Array.from(event.dataTransfer.types).includes('Files')) {
        event.preventDefault()
      }
    }

    window.addEventListener('dragover', handleWindowDragOver)
    window.addEventListener('drop', handleWindowDrop)

    return () => {
      window.removeEventListener('dragover', handleWindowDragOver)
      window.removeEventListener('drop', handleWindowDrop)
    }
  }, [])

  // Auto-resize textarea theo nội dung
  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    textarea.style.height = 'auto'
    const newHeight = textarea.scrollHeight

    if (newHeight > MAX_HEIGHT) {
      textarea.style.height = `${MAX_HEIGHT}px`
      textarea.style.overflowY = 'auto'
    } else {
      textarea.style.height = `${newHeight}px`
      textarea.style.overflowY = 'hidden'
    }
  }, [content])

  // Lắng nghe sự kiện click suggested prompt từ EmptyState để đưa nội dung vào composer an toàn
  useEffect(() => {
    const handlePromptSelect = (event: Event) => {
      if (isActive) {
        return
      }

      const customEvent = event as CustomEvent<string>
      if (typeof customEvent.detail === 'string') {
        const promptText = customEvent.detail
        if (content.trim()) {
          setSendError('Vui lòng xóa nội dung đang soạn thảo trước khi chọn gợi ý.')
          return
        }

        setContent(promptText)
        setSendError(null)
        textareaRef.current?.focus()
      }
    }

    window.addEventListener('ai-chat-prompt-select', handlePromptSelect)
    return () => {
      window.removeEventListener('ai-chat-prompt-select', handlePromptSelect)
    }
  }, [content, isActive])

  // M6.2.1: Attachment Popover click-outside and Escape handling
  useEffect(() => {
    if (!isAttachmentOpen) return

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (
        attachmentPopoverRef.current &&
        !attachmentPopoverRef.current.contains(target) &&
        attachmentButtonRef.current &&
        !attachmentButtonRef.current.contains(target)
      ) {
        setIsAttachmentOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setIsAttachmentOpen(false)
        attachmentButtonRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isAttachmentOpen])

  const handleSelectFile = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (!file) {
      return
    }

    const validation = validateFile(file)
    if (!validation.isValid) {
      setSendError(validation.error || 'File không hợp lệ.')
      event.target.value = ''
      return
    }

    setSendError(null)
    setSelectedFile(file)
    showAttachNotice('Đã đính kèm tài liệu')

    event.target.value = ''
  }

  const handleStop = () => {
    isStoppingRef.current = true
    // Hủy request backend (nếu còn chạy)
    abortControllerRef.current?.abort()
    // Flush ngay toàn bộ ký tự đang chờ trong queue
    flushAll()
  }

  const handleStopAction = () => {
    if (abortCurrentStream) {
      abortCurrentStream()
    } else {
      handleStop()
    }
  }

  const handleSendMessage = async () => {
    const trimmedContent = content.trim()
    const modelToUse = selectedModelId || effectiveModelId

    if (!trimmedContent || !modelToUse || isSending || isTyping || Boolean(streamingMessageId) || isCooldown) {
      return
    }

    let activeChatId = currentChatId
    const streamRunId = crypto.randomUUID()
    currentRunIdRef.current = streamRunId
    let assistantMessageId: string | null = null
    let receivedChunk = false

    try {
      setIsSending(true)
      setIsTyping(false)
      setSendError(null)

      // Nếu chưa có chat session (màn hình chào mừng hoặc URL /chat), tự động tạo chat mới
      if (!activeChatId) {
        try {
          const newChat = await createChat()
          // AUDIT-01: Nếu component đã unmount trong lúc createChat đang pending, dừng ngay luồng gửi
          if (!isMountedRef.current) {
            return
          }
          useMessageStore.getState?.()?.setActiveChatId?.(newChat.id)
          addChat?.(newChat)
          setCurrentChatId?.(newChat.id)
          activeChatId = newChat.id
          navigate(`/c/${newChat.id}`, { replace: true })
        } catch (chatError) {
          if (!isMountedRef.current) {
            return
          }
          console.error('Không thể tạo đoạn chat mới:', chatError)
          setSendError('Không thể tạo đoạn chat mới. Vui lòng thử lại.')
          setIsSending(false)
          return
        }
      }

      // AUDIT-01: Guard trước khi tạo message và khởi động stream
      if (!isMountedRef.current) {
        return
      }

      const userMessageId = crypto.randomUUID()
      const assistantMsgId = crypto.randomUUID()
      assistantMessageId = assistantMsgId

      const controller = new AbortController()
      abortControllerRef.current = controller
      setAbortCurrentStream(handleStop)

      // Thêm user message vào UI
      addMessage({
        id: userMessageId,
        chatSessionId: activeChatId,
        createdAt: new Date().toISOString(),
        role: 'user',
        content: trimmedContent,
        attachments: [],
      })

      // Tạo assistant message rỗng
      addMessage({
        id: assistantMsgId,
        chatSessionId: activeChatId,
        createdAt: new Date().toISOString(),
        role: 'assistant',
        content: '',
        attachments: [],
      })

      setStreamingMessageId(assistantMsgId)
      setIsExpanded(false)

      const result = await streamMessage(
        activeChatId,
        trimmedContent,
        modelToUse,
        (chunk) => {
          if (!isMountedRef.current || currentRunIdRef.current !== streamRunId) {
            return
          }
          receivedChunk = true
          enqueue(chunk, (content) => {
            if (!isMountedRef.current || currentRunIdRef.current !== streamRunId) {
              return
            }
            updateMessage(assistantMsgId, content)
          })
        },
        controller.signal,
        selectedFile
      )

      // Đợi typewriter drain xong rồi mới replace bằng message từ server
      setIsTyping(true)
      setIsSending(false)
      await waitDrained()

      // Patch 2.3: Guard sau waitDrained() để ngăn lượt cũ reconcile message nếu run ID đã đổi, bị hủy, unmount hoặc chat đã chuyển
      const isCurrentChatStillActive = typeof useChatStore.getState === 'function'
        ? useChatStore.getState().currentChatId === activeChatId
        : true

      if (
        !isMountedRef.current ||
        currentRunIdRef.current !== streamRunId ||
        controller.signal.aborted ||
        !isCurrentChatStillActive
      ) {
        return
      }

      setIsTyping(false)

      replaceMessage(
        userMessageId,
        result.userMessage
      )

      replaceMessage(
        assistantMsgId,
        result.assistantMessage
      )

      const chatStoreState = typeof useChatStore.getState === 'function'
        ? useChatStore.getState()
        : null
      const activeChat = chatStoreState?.chats?.find((c) => c.id === activeChatId)
      const autoTitle =
        activeChat?.title === DEFAULT_CHAT_TITLE
          ? buildAutoChatTitle(trimmedContent)
          : ''

      chatStoreState?.touchChat?.(activeChatId, {
        updatedAt: new Date().toISOString(),
        ...(autoTitle ? { title: autoTitle } : {})
      })

      setSelectedFile(null)
      setContent('')
      setIsCooldown(true)

      setTimeout(() => {
        if (isMountedRef.current) {
          setIsCooldown(false)
        }
      }, 1500)
    } catch (error) {
      if (isStoppingRef.current) {
        // User bấm Dừng: flushAll() đã được gọi, không cần reset
      } else if (error instanceof DOMException && error.name === 'AbortError') {
        console.log('STREAM: người dùng đã dừng generation')
      } else {
        resetQueue()
        console.error('Không thể streaming message:', error)
        if (isMountedRef.current && currentRunIdRef.current === streamRunId) {
          setSendError(
            error instanceof Error && error.name === 'StreamServerError'
              ? error.message
              : 'Không thể gửi tin nhắn. Vui lòng thử lại.'
          )
        }
      }

      // Fix1-D: Dọn placeholder rỗng nếu request stream thất bại hoặc bị abort trước khi có chunk đầu tiên
      if (!receivedChunk && assistantMessageId) {
        removeMessage(assistantMessageId)
      }
    } finally {
      // Fix1-C & Patch 2.3: Chỉ dọn dẹp nếu stream hiện tại vẫn là streamRunId này
      if (currentRunIdRef.current === streamRunId) {
        isStoppingRef.current = false
        resetQueue()
        if (isMountedRef.current) {
          setIsSending(false)
          setIsTyping(false)
        }
        const activeStreamingId = typeof useMessageStore.getState === 'function'
          ? useMessageStore.getState().streamingMessageId
          : null
        if (!activeStreamingId || activeStreamingId === assistantMessageId) {
          setStreamingMessageId(null)
          setAbortCurrentStream(null)
        }
        abortControllerRef.current = null
      }
    }
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const isDisabled = isActive || isCooldown || !effectiveModelId

  // M6.2: Drag-and-Drop File Helpers & Handlers
  const isFileDrag = (event: React.DragEvent): boolean => {
    const types = event.dataTransfer?.types
    return Boolean(types && Array.from(types).includes('Files'))
  }

  const handleDragEnter = (event: React.DragEvent) => {
    if (!isFileDrag(event) || isActive || isDisabled) {
      return
    }
    event.preventDefault()
    dragCounterRef.current += 1
    if (dragCounterRef.current === 1) {
      setIsDragging(true)
    }
  }

  const handleDragOver = (event: React.DragEvent) => {
    if (!isFileDrag(event) || isActive || isDisabled) {
      return
    }
    event.preventDefault()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy'
    }
  }

  const handleDragLeave = (event: React.DragEvent) => {
    if (!isFileDrag(event)) {
      return
    }
    event.preventDefault()
    dragCounterRef.current -= 1
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0
      setIsDragging(false)
    }
  }

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    dragCounterRef.current = 0
    setIsDragging(false)

    if (isActive || isDisabled) {
      return
    }

    const files = event.dataTransfer?.files
    if (!files || files.length === 0) {
      return
    }

    if (files.length > 1) {
      setSendError('Chỉ hỗ trợ đính kèm 1 file mỗi lần. Vui lòng chọn 1 file duy nhất.')
      return
    }

    const file = files[0]
    const validation = validateFile(file)
    if (!validation.isValid) {
      setSendError(validation.error || 'File không hợp lệ.')
      return
    }

    setSendError(null)
    setSelectedFile(file)
    showAttachNotice('Đã đính kèm tài liệu')
  }

  return (
    <div className="relative shrink-0 px-3 sm:px-6 pb-3.5 pt-1">
      <div className="relative mx-auto w-full max-w-3xl">
        {sendError && (
          <p
            className={`mb-2 rounded-xl border ${
              isZyricon
                ? 'border-[#B91E2B]/40 bg-[#B91E2B]/15 text-[#ff6b78]'
                : 'border-[#B91E2B]/30 bg-[#B91E2B]/10 text-[#B91E2B]'
            } px-3 py-1.5 text-xs sm:text-sm`}
          >
            {sendError}
          </p>
        )}
        {attachNotice && !isAttachmentOpen && (
          <p
            role="status"
            data-testid="attachment-status-note"
            className={`attach-status-note pointer-events-none absolute bottom-full left-1/2 mb-3 z-30 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-lg whitespace-nowrap max-w-[90%] truncate ${
              isZyricon
                ? 'bg-[#1D152D] text-[#F7F3F6] border border-[#98578D]/50'
                : 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
            }`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 dark:bg-emerald-500" aria-hidden="true" />
            <span className="truncate">{attachNotice}</span>
          </p>
        )}

        {isAttachmentOpen && (
          <div
            ref={attachmentPopoverRef}
            id="attachment-popover"
            role="dialog"
            aria-label="Đính kèm tệp"
            className={`attach-radial-pod absolute bottom-full left-1 mb-3 z-30 overflow-hidden rounded-3xl border px-4 py-3.5 backdrop-blur-2xl ${
              isZyricon
                ? 'attach-radial-pod--zyricon border-[#694788]/40 bg-[#140E20]/95 shadow-[0_16px_40px_rgba(7,4,11,0.85)] text-[#F7F3F6]'
                : 'border-slate-200/90 dark:border-white/10 bg-white/95 dark:bg-[#13141C]/95 shadow-[0_20px_44px_-16px_rgba(15,23,42,0.28)] dark:shadow-[0_20px_44px_-16px_rgba(0,0,0,0.75)]'
            }`}
          >
            <span className="attach-radial-halo" aria-hidden="true" />

            <div className="relative z-10 flex items-center gap-5">
              {/* File - Document (PDF, TXT) */}
              <div
                className="attach-radial-slot"
                style={{ '--i': 0, '--from-x': '-12px', '--from-y': '24px' } as CSSProperties}
              >
                <button
                  type="button"
                  data-attach-radial-item="true"
                  onKeyDown={handleRadialItemKeyDown}
                  onClick={() => {
                    setIsAttachmentOpen(false)
                    fileInputRef.current?.click()
                  }}
                  className={`attach-radial-orb flex h-11 w-11 items-center justify-center rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                    isZyricon
                      ? 'attach-radial-orb--doc-zyricon text-[#C27595] border border-[#98578D]/50 focus-visible:ring-[#C27595] focus-visible:ring-offset-[#140E20]'
                      : 'attach-radial-orb--doc text-white focus-visible:ring-indigo-500 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#13141C]'
                  }`}
                  title="Tài liệu (PDF, TXT)"
                  aria-label="Tài liệu (PDF, TXT)"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.5h7l4 4V20a.5.5 0 01-.5.5h-10A.5.5 0 017 20z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 3.5V8h4M10 13h5M10 16.5h5" />
                  </svg>
                </button>
                <span
                  aria-hidden="true"
                  className={`text-[11px] font-semibold whitespace-nowrap select-none ${
                    isZyricon ? 'text-[#E4D7EE]' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  PDF / TXT
                </span>
              </div>

              {/* Code Block */}
              <div
                className="attach-radial-slot"
                style={{ '--i': 1, '--from-x': '-34px', '--from-y': '24px' } as CSSProperties}
              >
                <button
                  type="button"
                  data-attach-radial-item="true"
                  onKeyDown={handleRadialItemKeyDown}
                  onClick={() => {
                    setIsAttachmentOpen(false)
                    setContent((prev) => (prev ? `${prev}\n\`\`\`\n\n\`\`\`` : '```\n\n```'))
                    showAttachNotice('Đã chèn khối mã nguồn')
                    textareaRef.current?.focus()
                  }}
                  className={`attach-radial-orb flex h-11 w-11 items-center justify-center rounded-full font-mono text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                    isZyricon
                      ? 'attach-radial-orb--code-zyricon text-[#C4A5B8] border border-[#313498]/55 focus-visible:ring-[#C27595] focus-visible:ring-offset-[#140E20]'
                      : 'attach-radial-orb--code text-white focus-visible:ring-emerald-500 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#13141C]'
                  }`}
                  title="Mã nguồn"
                  aria-label="Mã nguồn"
                >
                  &lt;/&gt;
                </button>
                <span
                  aria-hidden="true"
                  className={`text-[11px] font-semibold whitespace-nowrap select-none ${
                    isZyricon ? 'text-[#E4D7EE]' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Mã nguồn
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Floating Capsule Composer with Drag-and-Drop */}
        <div className="relative group">
          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            data-testid="composer-drop-zone"
            className={`relative flex flex-col rounded-2xl border ${
              isDragging
                ? isZyricon
                  ? 'border-dashed border-[#C27595] ring-2 ring-[#C27595]/30'
                  : 'border-dashed border-amber-500 dark:border-indigo-500 ring-2 ring-amber-500/30 dark:ring-indigo-500/30'
                : isZyricon
                ? 'border-[#694788]/35 hover:border-[#98578D]/50'
                : 'border-slate-200/90 dark:border-white/10'
            } ${
              isZyricon
                ? 'bg-[#140E20]/95 p-2.5 sm:p-3 shadow-xl backdrop-blur-xl transition-all duration-200 focus-within:border-[#C27595]/70 focus-within:ring-2 focus-within:ring-[#C27595]/20 focus-within:shadow-[0_0_24px_rgba(152,87,141,0.28)]'
                : 'bg-white/95 dark:bg-[#131924]/90 p-1.5 sm:p-2 shadow-lg dark:shadow-xl backdrop-blur-xl transition-all duration-200 focus-within:border-amber-500/60 dark:focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-amber-500/25 focus-within:shadow-[0_0_24px_rgba(245,158,11,0.2)] dark:focus-within:ring-indigo-500/25 dark:focus-within:shadow-[0_0_24px_rgba(79,70,229,0.22)]'
            }`}
          >
            {/* Drag-and-Drop Dropzone Overlay */}
            {isDragging && (
              <div
                data-testid="drop-zone-overlay"
                className={`absolute inset-0 z-20 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed ${
                  isZyricon
                    ? 'border-[#C27595] bg-[#140E20]/95 text-[#C27595]'
                    : 'border-amber-500 dark:border-indigo-500 bg-white/95 dark:bg-[#131924]/95 text-amber-700 dark:text-indigo-300'
                } backdrop-blur-md pointer-events-none p-3 select-none`}
              >
                <div className="flex items-center gap-2 font-semibold text-xs sm:text-sm">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <span>Thả file PDF hoặc TXT vào đây</span>
                </div>
                <span className={`text-[11px] ${isZyricon ? 'text-[#8F7686]' : 'text-slate-500 dark:text-gray-400'} mt-0.5`}>
                  Tối đa 10 MB • 1 file duy nhất
                </span>
              </div>
            )}
            {/* Attachment Area inside Composer */}
            {selectedFile && (
              <div className="flex flex-wrap items-center gap-2 px-1 pt-0.5 pb-1.5 max-h-28 overflow-y-auto scrollbar-thin">
                <div
                  className={`inline-flex items-center gap-2 rounded-xl border ${
                    isZyricon
                      ? 'border-[#694788]/35 bg-[#1D152D] text-[#F7F3F6] shadow-xs'
                      : 'border-slate-200/90 dark:border-white/10 bg-slate-100/90 dark:bg-white/[0.06] text-slate-700 dark:text-gray-200 shadow-2xs'
                  } px-2.5 py-1 text-xs max-w-full transition-all`}
                  data-testid="attachment-pill"
                  aria-label={`Tệp đính kèm: ${selectedFile.name}, kích thước: ${formatFileSize(selectedFile.size)}`}
                  title={`${selectedFile.name} (${formatFileSize(selectedFile.size)})`}
                >
                  <span
                    data-testid="attachment-type-badge"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                      selectedFile.name.toLowerCase().endsWith('.pdf') || selectedFile.type === 'application/pdf'
                        ? isZyricon
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-rose-500/15 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400'
                        : isZyricon
                        ? 'bg-purple-500/20 text-[#C27595]'
                        : 'bg-sky-500/15 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400'
                    } text-[11px] select-none`}
                    aria-hidden="true"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </span>

                  <span className="truncate max-w-[180px] sm:max-w-xs md:max-w-sm font-medium">
                    {selectedFile.name}
                  </span>

                  <span className={`text-[10px] font-mono ${isZyricon ? 'text-[#8F7686]' : 'text-slate-600 dark:text-gray-400'} shrink-0 select-none`}>
                    {formatFileSize(selectedFile.size)}
                  </span>

                  {isActive ? (
                    <span className={`flex items-center gap-1 text-[10px] ${isZyricon ? 'text-[#C27595]' : 'text-amber-600 dark:text-amber-400'} font-medium shrink-0 ml-0.5 select-none`}>
                      <svg
                        className="animate-spin h-3 w-3"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Đang gửi...</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      disabled={isActive}
                      className={`ml-1 -my-1 flex h-7 w-7 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full ${
                        isZyricon
                          ? 'text-[#C4A5B8] hover:text-white hover:bg-[#694788]/30'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10'
                      } transition-colors cursor-pointer text-xs disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[#B91E2B]/50 focus-visible:outline-none`}
                      title={`Xóa file ${selectedFile.name}`}
                      aria-label={`Xóa file ${selectedFile.name}`}
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            )}

            {isZyricon ? (
              /* ZYRICON COMPOSER: Full-width Textarea top with clear separation to dedicated toolbar bottom */
              <div className="flex flex-col gap-1">
                {/* Upper Tier: Textarea */}
                <div className="w-full">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={content}
                    onChange={(event) => {
                      setContent(event.target.value)
                      setSendError(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        if (event.shiftKey) {
                          return
                        }
                        event.preventDefault()
                        if (!isActive && !isDisabled && content.trim()) {
                          handleSendMessage()
                        }
                      }
                    }}
                    disabled={isActive}
                    placeholder="Nhập tin nhắn..."
                    aria-label="Nội dung tin nhắn"
                    className="min-w-0 w-full resize-none bg-transparent px-2.5 py-1 text-xs sm:text-sm text-[#F7F3F6] outline-none placeholder:text-[#8F7686] disabled:cursor-not-allowed disabled:opacity-50 scrollbar-thin font-sans leading-relaxed"
                  />
                </div>

                {/* Lower Tier: Distinct Toolbar with clear separation */}
                <div className="flex items-center justify-between pt-1.5 border-t border-[#694788]/20">
                  {/* Left Toolbar Controls */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      ref={attachmentButtonRef}
                      type="button"
                      onClick={() => {
                        setIsAttachmentOpen((prev) => {
                          if (!prev) setAttachNotice(null)
                          return !prev
                        })
                      }}
                      disabled={isActive}
                      aria-expanded={isAttachmentOpen}
                      aria-haspopup="dialog"
                      aria-controls="attachment-popover"
                      className="attach-fab attach-fab--zyricon flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1D152D] border border-[#694788]/30 text-[#C27595] font-bold text-base hover:bg-[#98578D] hover:text-white hover:border-[#C27595]/60 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[#C27595] focus-visible:outline-none"
                      title="Đính kèm file"
                      aria-label="Đính kèm file"
                    >
                      <svg className="attach-fab-icon h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
                      </svg>
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,application/pdf,text/plain"
                      onChange={handleSelectFile}
                      className="hidden"
                    />

                    {selectedModel?.name && (
                      <div
                        data-testid="model-indicator"
                        aria-label={`Mô hình AI: ${selectedModel.name}`}
                        className="flex items-center gap-1.5 rounded-lg border border-[#694788]/30 bg-[#1D152D] px-2 sm:px-2.5 py-1 text-[11px] font-medium text-[#E4D7EE] sm:max-w-[170px] select-none shrink-0 shadow-2xs"
                        title={`Mô hình AI: ${selectedModel.name}`}
                      >
                        <svg
                          className="h-3 w-3 shrink-0 text-[#C27595]"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
                          />
                        </svg>
                        <span className="hidden sm:inline truncate">{selectedModel.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Toolbar Controls */}
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => setIsExpanded(true)}
                      disabled={isActive}
                      aria-label="Mở rộng trình soạn thảo"
                      title="Mở rộng trình soạn thảo"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#C4A5B8] hover:text-[#F7F3F6] hover:bg-[#1D152D] hover:border hover:border-[#694788]/30 transition-all duration-150 active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-[#C27595] focus-visible:outline-none"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={isActive ? handleStopAction : handleSendMessage}
                      disabled={!isActive && (isDisabled || !content.trim())}
                      aria-label={isActive ? 'Dừng' : 'Gửi'}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.95] focus-visible:ring-2 focus-visible:outline-none ${
                        isActive
                          ? 'bg-[#B91E2B] hover:bg-[#9E1924] shadow-md shadow-[#B91E2B]/40 focus-visible:ring-[#B91E2B]/50'
                          : 'bg-gradient-to-r from-[#98578D] to-[#C27595] hover:from-[#A8629D] hover:to-[#D285A5] hover:scale-105 shadow-md shadow-[0_0_15px_rgba(152,87,141,0.35)] focus-visible:ring-[#C27595]'
                      }`}
                    >
                      <span className="sr-only">{isActive ? 'Dừng' : 'Gửi'}</span>
                      {isActive ? (
                        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                        </svg>
                      ) : (
                        <svg className="h-4 w-4 sm:h-3.5 sm:w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* LIGHT & DARK COMPOSER: Unified 2-tier spacious layout */
              <div className="flex flex-col gap-1">
                {/* Upper Tier: Spacious auto-expanding textarea */}
                <div className="w-full">
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={content}
                    onChange={(event) => {
                      setContent(event.target.value)
                      setSendError(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        if (event.shiftKey) {
                          return
                        }
                        event.preventDefault()
                        if (!isActive && !isDisabled && content.trim()) {
                          handleSendMessage()
                        }
                      }
                    }}
                    disabled={isActive}
                    placeholder="Nhập tin nhắn..."
                    aria-label="Nội dung tin nhắn"
                    className="min-w-0 w-full resize-none bg-transparent px-2.5 py-1.5 text-sm text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50 scrollbar-thin font-sans leading-relaxed"
                  />
                </div>

                {/* Lower Tier: Clean action toolbar */}
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/70 dark:border-white/[0.06]">
                  {/* Left Controls: Attachment + Model Indicator */}
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <button
                      ref={attachmentButtonRef}
                      type="button"
                      onClick={() => {
                        setIsAttachmentOpen((prev) => {
                          if (!prev) setAttachNotice(null)
                          return !prev
                        })
                      }}
                      disabled={isActive}
                      aria-expanded={isAttachmentOpen}
                      aria-haspopup="dialog"
                      aria-controls="attachment-popover"
                      className="attach-fab flex h-9 w-9 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F59E0B] to-[#EA580C] dark:from-[#8B6CFF] dark:to-[#5B6CFF] text-white font-bold text-base cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-[#B7A4FF] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#131924] focus-visible:outline-none"
                      title="Đính kèm file"
                      aria-label="Đính kèm file"
                    >
                      <svg className="attach-fab-icon h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m7-7H5" />
                      </svg>
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,application/pdf,text/plain"
                      onChange={handleSelectFile}
                      className="hidden"
                    />

                    {selectedModel?.name && (
                      <div
                        data-testid="model-indicator"
                        aria-label={`Mô hình AI: ${selectedModel.name}`}
                        className="flex items-center gap-1 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.05] px-1.5 sm:px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 sm:max-w-[170px] select-none shrink-0"
                        title={`Mô hình AI: ${selectedModel.name}`}
                      >
                        <svg
                          className="h-3 w-3 shrink-0 text-amber-600 dark:text-slate-300"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
                          />
                        </svg>
                        <span className="hidden sm:inline truncate">{selectedModel.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Controls: Hint + Expand + Send/Stop */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500 select-none mr-1">
                      Enter gửi · Shift+Enter xuống dòng
                    </span>

                    <button
                      type="button"
                      onClick={() => setIsExpanded(true)}
                      disabled={isActive}
                      aria-label="Mở rộng trình soạn thảo"
                      title="Mở rộng trình soạn thảo"
                      className="flex h-9 w-9 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:text-amber-800 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/[0.08] transition-all duration-150 active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-slate-400/60 focus-visible:outline-none"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="15 3 21 3 21 9" />
                        <polyline points="9 21 3 21 3 15" />
                        <line x1="21" y1="3" x2="14" y2="10" />
                        <line x1="3" y1="21" x2="10" y2="14" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={isActive ? handleStopAction : handleSendMessage}
                      disabled={!isActive && (isDisabled || !content.trim())}
                      aria-label={isActive ? 'Dừng' : 'Gửi'}
                      className={`composer-send-btn flex h-9 w-9 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-white transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-amber-600 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#131923] dark:focus-visible:ring-slate-400/60 focus-visible:outline-none ${isActive
                          ? 'bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/30 focus-visible:ring-rose-500'
                          : 'bg-amber-600 hover:bg-amber-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 hover:scale-105 shadow-sm'
                        }`}
                    >
                      <span className="sr-only">{isActive ? 'Dừng' : 'Gửi'}</span>
                      {isActive ? (
                        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                        </svg>
                      ) : (
                        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>


        {/* Expanded Editor Modal */}
        <ExpandedEditorModal
          isOpen={isExpanded}
          content={content}
          selectedFile={selectedFile}
          onChange={(val) => {
            setContent(val)
            setSendError(null)
          }}
          onClose={(newDraft) => {
            setIsExpanded(false)
            if (typeof newDraft === 'string') {
              setContent(newDraft)
            }
            textareaRef.current?.focus()
          }}
          onSend={handleSendMessage}
          onStop={handleStopAction}
          isActive={isActive}
          isDisabled={isDisabled}
          error={sendError}
          modelName={selectedModel?.name}
        />
      </div>
    </div>
  )
}

export default ChatInput