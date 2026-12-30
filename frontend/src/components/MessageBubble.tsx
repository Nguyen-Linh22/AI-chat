import { useEffect, useState } from 'react'
import type { Attachment } from '../services/messageService'
import { useThemeStore } from '../stores/themeStore'
import { MarkdownRenderer } from './MarkdownRenderer'

interface MessageBubbleProps {
  role: 'user' | 'ai'
  content: string
  createdAt?: string
  isStreaming?: boolean
  attachments?: Attachment[]
  onRegenerate?: () => void
  onDelete?: () => void
}

function formatMessageClock(dateStr?: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function MessageBubble({
  role,
  content,
  createdAt,
  attachments = [],
  isStreaming = false,
  onRegenerate,
  onDelete,
}: MessageBubbleProps) {
  const [isCopied, setIsCopied] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const theme = useThemeStore((state) => state.theme)
  const isZyricon = theme === 'zyricon'

  useEffect(() => {
    if (!confirmingDelete) return
    const timer = window.setTimeout(() => setConfirmingDelete(false), 4000)
    return () => window.clearTimeout(timer)
  }, [confirmingDelete])

  const handleCopy = async () => {
    try {
      const cleanContent = content.replace(/\s?▌/g, '')
      await navigator.clipboard.writeText(cleanContent)

      setIsCopied(true)

      setTimeout(() => {
        setIsCopied(false)
      }, 1500)
    } catch (error) {
      console.error('Không thể copy message:', error)
    }
  }

  const handleConfirmDelete = () => {
    setConfirmingDelete(false)
    onDelete?.()
  }

  const isUser = role === 'user'
  const clockLabel = formatMessageClock(createdAt)

  return (
    <div
      className={`chat-message-enter group flex w-full ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      <div
        className={`rounded-2xl px-4 py-3.5 transition-colors duration-150 ${
          isUser
            ? isZyricon
              ? 'max-w-[85%] sm:max-w-[75%] rounded-br-sm bg-gradient-to-br from-[#3B2568]/80 via-[#2D1B4E]/90 to-[#20103A]/95 border border-[#694788]/40 text-[#F7F3F6] shadow-[0_4px_24px_rgba(35,16,56,0.45)]'
              : 'max-w-[82%] sm:max-w-[72%] rounded-br-sm bg-slate-900 dark:bg-[#1A2436] border border-slate-800/90 dark:border-white/10 text-white shadow-xs'
            : isZyricon
            ? 'w-full rounded-bl-sm bg-[#120B1C]/92 border border-[#694788]/25 text-[#EBDDE9] shadow-[0_4px_28px_rgba(7,4,11,0.55)] backdrop-blur-xl'
            : 'w-full bg-white dark:bg-[#121824]/90 border border-slate-200/75 dark:border-white/[0.07] text-slate-800 dark:text-slate-100 shadow-2xs dark:shadow-none'
        }`}
      >
        {!isUser ? (
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                data-testid="ai-avatar"
                aria-label="AI Avatar"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                  isZyricon
                    ? 'bg-[#3B2568]/40 text-[#C27595] border border-[#694788]/40 shadow-[0_0_12px_rgba(194,117,149,0.25)]'
                    : 'bg-amber-100/80 text-amber-800 dark:bg-indigo-500/15 dark:text-indigo-300 border border-amber-300/60 dark:border-indigo-500/30'
                } select-none`}
              >
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 0L14.59 9.41L24 12L14.59 14.59L12 24L9.41 14.59L0 12L9.41 9.41L12 0Z" />
                </svg>
              </div>
              <span
                className={`text-xs font-semibold ${
                  isZyricon ? 'text-[#C4A5B8]' : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                AI
              </span>
              {clockLabel && !isStreaming && (
                <time
                  dateTime={createdAt}
                  className={`text-[11px] tabular-nums ${
                    isZyricon ? 'text-[#8F7686]' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {clockLabel}
                </time>
              )}
            </div>
            {isStreaming && (
              <span
                className={`flex items-center gap-1.5 text-[11px] font-medium ${
                  isZyricon ? 'text-[#C27595]' : 'text-amber-600 dark:text-indigo-400'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping motion-reduce:hidden rounded-full ${
                      isZyricon ? 'bg-[#C27595]' : 'bg-amber-500 dark:bg-indigo-400'
                    } opacity-75`}
                  ></span>
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      isZyricon ? 'bg-[#C27595]' : 'bg-amber-500 dark:bg-indigo-400'
                    }`}
                  ></span>
                </span>
                <span>AI đang trả lời...</span>
              </span>
            )}
          </div>
        ) : (
          <div className="mb-1.5 flex items-center justify-end gap-2">
            {onDelete && !isStreaming && (
              confirmingDelete ? (
                <div className="mr-auto flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="rounded-md bg-rose-600 px-2 py-0.5 font-medium text-white hover:bg-rose-700 transition cursor-pointer"
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="rounded-md px-1.5 py-0.5 text-white/75 hover:bg-white/10 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  title="Xóa tin nhắn"
                  aria-label="Xóa tin nhắn"
                  className="mr-auto rounded-md p-1 text-white/50 opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 hover:bg-white/10 hover:text-rose-300 cursor-pointer focus-visible:ring-1 focus-visible:ring-rose-400/50 focus-visible:outline-none"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              )
            )}
            {clockLabel && (
              <time
                dateTime={createdAt}
                className="text-[11px] tabular-nums text-white/55"
              >
                {clockLabel}
              </time>
            )}
            <span
              className={`text-xs font-semibold ${
                isZyricon ? 'text-[#C4A5B8]' : 'text-slate-200'
              }`}
            >
              Bạn
            </span>
            <div
              data-testid="user-avatar"
              aria-label="User Avatar"
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${
                isZyricon
                  ? 'bg-[#3B2568]/50 text-[#F7F3F6] border border-[#694788]/40 shadow-[0_0_10px_rgba(105,71,136,0.3)]'
                  : 'bg-white/10 text-white/90 border border-white/15'
              } select-none`}
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mb-3 flex flex-col gap-2">
            {attachments.map((attachment) => (
              <a
                key={attachment.id}
                href={attachment.fileUrl}
                target="_blank"
                rel="noreferrer"
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition border ${
                  isZyricon
                    ? 'bg-[#1A102A]/80 text-[#EBDDE9] border-[#694788]/30 hover:bg-[#25173D]/90 hover:border-[#98578D]/50 shadow-xs'
                    : isUser
                    ? 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-800 dark:text-gray-200 border-slate-200/80 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                <svg
                  className={`h-4 w-4 ${
                    isZyricon ? 'text-[#C27595]' : isUser ? 'text-amber-300' : 'text-emerald-600 dark:text-indigo-400'
                  } shrink-0`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>

                <span className="min-w-0 truncate">
                  {attachment.fileName}
                </span>
              </a>
            ))}
          </div>
        )}

        <div className={`markdown-prose text-[15px] leading-[1.68] ${isStreaming ? 'ai-typewriter-container' : ''}`}>
          {isStreaming && !content && (
            <span
              className={`ai-cursor text-sm ${
                isZyricon ? 'text-[#C27595]' : 'text-amber-500 dark:text-indigo-400'
              } select-none`}
            >
              ▌
            </span>
          )}

          <MarkdownRenderer
            content={content}
            variant="message"
            isUser={isUser}
            isStreaming={isStreaming}
          />
        </div>

        {!isUser && !isStreaming && (
          <div
            className={`mt-3 flex flex-wrap items-center gap-1.5 border-t pt-2 opacity-80 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 ${
              isZyricon
                ? 'border-[#694788]/20'
                : 'border-slate-200/70 dark:border-white/[0.06]'
            }`}
          >
            <button
              type="button"
              onClick={handleCopy}
              title="Sao chép nội dung"
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all duration-150 active:scale-95 cursor-pointer focus-visible:ring-1 focus-visible:outline-none ${
                isZyricon
                  ? 'text-[#C4A5B8] hover:bg-[#694788]/25 hover:text-[#F7F3F6] focus-visible:ring-[#C27595]/50'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-amber-50/80 dark:hover:bg-white/[0.07] hover:text-amber-800 dark:hover:text-white focus-visible:ring-amber-600 dark:focus-visible:ring-slate-400/60'
              }`}
            >
              {isCopied ? (
                <>
                  <svg
                    className={`h-3.5 w-3.5 ${isZyricon ? 'text-[#C27595]' : 'text-amber-600 dark:text-emerald-400'}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span
                    className={`${isZyricon ? 'text-[#C27595]' : 'text-amber-600 dark:text-emerald-400'} font-medium`}
                  >
                    Đã copy
                  </span>
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  <span>Copy</span>
                </>
              )}
            </button>
            <span className="sr-only" aria-live="polite">
              {isCopied ? 'Đã sao chép nội dung vào khay nhớ tạm' : ''}
            </span>

            {onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                title="Tạo lại câu trả lời"
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all duration-150 active:scale-95 cursor-pointer focus-visible:ring-1 focus-visible:outline-none ${
                  isZyricon
                    ? 'text-[#C4A5B8] hover:bg-[#694788]/25 hover:text-[#C27595] focus-visible:ring-[#C27595]/50'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-amber-50/80 dark:hover:bg-white/[0.07] hover:text-amber-700 dark:hover:text-white focus-visible:ring-amber-600 dark:focus-visible:ring-slate-400/60'
                }`}
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Regenerate</span>
              </button>
            )}

            {onDelete && (
              confirmingDelete ? (
                <div className="ml-auto flex items-center gap-1.5 text-xs">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 zyricon:text-[#C4A5B8]">
                    Xóa tin nhắn này?
                  </span>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 font-medium text-white hover:bg-rose-700 transition cursor-pointer"
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="rounded-lg px-2 py-1 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  title="Xóa tin nhắn"
                  aria-label="Xóa tin nhắn"
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all duration-150 active:scale-95 cursor-pointer focus-visible:ring-1 focus-visible:outline-none ${
                    isZyricon
                      ? 'text-[#C4A5B8] hover:bg-[#B91E2B]/20 hover:text-[#ff6b78] focus-visible:ring-[#B91E2B]/50'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 focus-visible:ring-rose-500/50'
                  }`}
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Xóa</span>
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default MessageBubble
