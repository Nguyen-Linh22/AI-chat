import { create } from 'zustand'
import type { Message } from '../services/messageService'

export const MAX_CACHED_CHATS = 20

interface PaginationEntry {
  nextCursor: string | null
  hasMore: boolean
}

function upsertLruCache(
  messagesCache: Record<string, Message[]>,
  paginationCache: Record<string, PaginationEntry>,
  scrollPositions: Record<string, number>,
  chatId: string,
  messages: Message[],
  activeChatId: string | null,
  pagination?: PaginationEntry
): {
  messagesCache: Record<string, Message[]>
  paginationCache: Record<string, PaginationEntry>
  scrollPositions: Record<string, number>
} {
  // Re-insert chatId at the end so JS object key order tracks LRU recency
  const nextCache: Record<string, Message[]> = { ...messagesCache }
  delete nextCache[chatId]
  nextCache[chatId] = messages

  const nextPagination: Record<string, PaginationEntry> = pagination
    ? { ...paginationCache, [chatId]: pagination }
    : { ...paginationCache }
  let nextScroll = scrollPositions

  const keys = Object.keys(nextCache)
  if (keys.length > MAX_CACHED_CHATS) {
    let toEvict = keys.length - MAX_CACHED_CHATS
    for (const key of keys) {
      if (toEvict <= 0) break
      if (key === chatId || key === activeChatId) continue
      delete nextCache[key]
      delete nextPagination[key]
      if (nextScroll === scrollPositions) {
        nextScroll = { ...scrollPositions }
      }
      delete nextScroll[key]
      toEvict--
    }
  }

  return {
    messagesCache: nextCache,
    paginationCache: nextPagination,
    scrollPositions: nextScroll,
  }
}

function mutateCachedMessage(
  messagesCache: Record<string, Message[]>,
  activeChatId: string | null,
  messageId: string,
  updater: (msgs: Message[]) => Message[]
): Record<string, Message[]> {
  // Fast path: active chat avoids scanning all cached sessions on every stream tick
  if (activeChatId && Object.prototype.hasOwnProperty.call(messagesCache, activeChatId)) {
    const activeMsgs = messagesCache[activeChatId]
    if (activeMsgs.some((m) => m.id === messageId)) {
      return {
        ...messagesCache,
        [activeChatId]: updater(activeMsgs),
      }
    }
  }

  let updatedCache: Record<string, Message[]> | null = null
  for (const [cId, msgs] of Object.entries(messagesCache)) {
    if (cId === activeChatId) continue
    if (msgs.some((m) => m.id === messageId)) {
      if (!updatedCache) {
        updatedCache = { ...messagesCache }
      }
      updatedCache[cId] = updater(msgs)
    }
  }
  return updatedCache ?? messagesCache
}

interface MessageState {
  activeChatId: string | null
  messages: Message[]
  loadingMessages: boolean
  messageError: string | null
  streamingMessageId: string | null
  abortCurrentStream: (() => void) | null

  // Pagination state for reverse infinite scroll
  nextCursor: string | null
  hasMoreOlder: boolean
  loadingOlder: boolean
  olderError: string | null
  paginationCache: Record<string, PaginationEntry>

  // In-Memory RAM Cache cho từng cuộc trò chuyện (0ms latency khi chuyển tab, giới hạn LRU)
  messagesCache: Record<string, Message[]>
  // Vị trí cuộn đã lưu cho mỗi chat (Scroll Restoration)
  scrollPositions: Record<string, number>

  setActiveChatId: (chatId: string | null) => void
  setMessages: (messages: Message[]) => void
  setCachedMessages: (chatId: string, messages: Message[], nextCursor?: string | null, hasMore?: boolean) => void
  getCachedMessages: (chatId: string) => Message[] | undefined
  saveScrollPosition: (chatId: string, scrollTop: number) => void
  getScrollPosition: (chatId: string) => number | undefined
  switchChat: (chatId: string) => boolean
  deleteChatCache: (chatId: string) => void

  setPagination: (chatId: string, nextCursor: string | null, hasMore: boolean) => void
  prependMessages: (chatId: string, olderMessages: Message[]) => void
  setLoadingOlder: (loading: boolean) => void
  setOlderError: (error: string | null) => void

  addMessage: (message: Message) => void
  removeMessage: (messageId: string) => void

  updateMessage: (
    messageId: string,
    content: string
  ) => void

  replaceMessageId: (
    oldMessageId: string,
    newMessageId: string
  ) => void

  replaceMessage: (
    oldMessageId: string,
    newMessage: Message
  ) => void

  setStreamingMessageId: (
    messageId: string | null
  ) => void

  setAbortCurrentStream: (
    abort: (() => void) | null
  ) => void

  clearMessages: () => void
  clearAll: () => void

  setLoadingMessages: (
    loading: boolean
  ) => void

  setMessageError: (
    error: string | null
  ) => void
}

export const useMessageStore =
  create<MessageState>((set, get) => ({
    activeChatId: null,
    messages: [],
    loadingMessages: false,
    messageError: null,
    streamingMessageId: null,
    abortCurrentStream: null,
    messagesCache: {},
    paginationCache: {},
    scrollPositions: {},
    nextCursor: null,
    hasMoreOlder: false,
    loadingOlder: false,
    olderError: null,

    setActiveChatId: (chatId) =>
      set({
        activeChatId: chatId
      }),

    setMessages: (messages) =>
      set({
        messages
      }),

    setCachedMessages: (chatId, messages, nextCursor = null, hasMore = false) =>
      set((state) => {
        const isTargetActive = state.activeChatId === chatId || state.activeChatId === null
        const nextActiveChatId = isTargetActive ? chatId : state.activeChatId
        const cacheState = upsertLruCache(
          state.messagesCache,
          state.paginationCache,
          state.scrollPositions,
          chatId,
          messages,
          nextActiveChatId,
          { nextCursor, hasMore }
        )

        return {
          messages: isTargetActive ? messages : state.messages,
          activeChatId: nextActiveChatId,
          nextCursor: isTargetActive ? nextCursor : state.nextCursor,
          hasMoreOlder: isTargetActive ? hasMore : state.hasMoreOlder,
          ...cacheState,
        }
      }),

    getCachedMessages: (chatId) => get().messagesCache[chatId],

    saveScrollPosition: (chatId, scrollTop) =>
      set((state) => ({
        scrollPositions: {
          ...state.scrollPositions,
          [chatId]: scrollTop
        }
      })),

    getScrollPosition: (chatId) => get().scrollPositions[chatId],

    switchChat: (chatId) => {
      // Fix1-B: Abort any running stream when leaving chat
      get().abortCurrentStream?.()

      const state = get()
      const cached = state.messagesCache[chatId]
      const cachedPagination = state.paginationCache[chatId]
      if (cached) {
        // Refresh LRU recency on cache hit
        const refreshedCache = { ...state.messagesCache }
        delete refreshedCache[chatId]
        refreshedCache[chatId] = cached

        set({
          activeChatId: chatId,
          messages: cached,
          messagesCache: refreshedCache,
          nextCursor: cachedPagination?.nextCursor ?? null,
          hasMoreOlder: cachedPagination?.hasMore ?? false,
          loadingMessages: false,
          loadingOlder: false,
          messageError: null,
          olderError: null,
          streamingMessageId: null,
          abortCurrentStream: null
        })
        return true // Cache hit: Instant Render (0ms latency)
      }
      set({
        activeChatId: chatId,
        messages: [],
        nextCursor: null,
        hasMoreOlder: false,
        loadingMessages: true,
        loadingOlder: false,
        messageError: null,
        olderError: null,
        streamingMessageId: null,
        abortCurrentStream: null
      })
      return false // Cache miss: Cần tải từ server
    },

    deleteChatCache: (chatId) =>
      set((state) => {
        const isActive = state.activeChatId === chatId
        if (isActive) {
          state.abortCurrentStream?.()
        }
        const updatedCache = { ...state.messagesCache }
        delete updatedCache[chatId]
        const updatedPagination = { ...state.paginationCache }
        delete updatedPagination[chatId]
        const updatedScroll = { ...state.scrollPositions }
        delete updatedScroll[chatId]

        return {
          messages: isActive ? [] : state.messages,
          activeChatId: isActive ? null : state.activeChatId,
          nextCursor: isActive ? null : state.nextCursor,
          hasMoreOlder: isActive ? false : state.hasMoreOlder,
          loadingOlder: isActive ? false : state.loadingOlder,
          olderError: isActive ? null : state.olderError,
          streamingMessageId: isActive ? null : state.streamingMessageId,
          abortCurrentStream: isActive ? null : state.abortCurrentStream,
          messagesCache: updatedCache,
          paginationCache: updatedPagination,
          scrollPositions: updatedScroll
        }
      }),

    setPagination: (chatId, nextCursor, hasMore) =>
      set((state) => {
        const isTargetActive =
          state.activeChatId === chatId ||
          (state.activeChatId === null &&
            state.messages.length > 0 &&
            state.messages.some((m) => m.chatSessionId === chatId))

        const cacheExists = Object.prototype.hasOwnProperty.call(state.messagesCache, chatId)
        if (!isTargetActive && !cacheExists) {
          return state
        }

        return {
          nextCursor: isTargetActive ? nextCursor : state.nextCursor,
          hasMoreOlder: isTargetActive ? hasMore : state.hasMoreOlder,
          paginationCache: {
            ...state.paginationCache,
            [chatId]: { nextCursor, hasMore }
          }
        }
      }),

    prependMessages: (chatId, olderMessages) =>
      set((state) => {
        const isActive =
          state.activeChatId === chatId ||
          (state.activeChatId === null &&
            state.messages.length > 0 &&
            state.messages.some((m) => m.chatSessionId === chatId))

        const cacheExists = Object.prototype.hasOwnProperty.call(state.messagesCache, chatId)
        if (!isActive && !cacheExists) {
          return state
        }
        const targetMessages = isActive
          ? state.messages
          : (state.messagesCache[chatId] ?? [])
        const existingIds = new Set(targetMessages.map((m) => m.id))
        const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m.id))
        const newChatMessages = [...uniqueOlder, ...targetMessages]
        return {
          messages: isActive ? newChatMessages : state.messages,
          messagesCache: {
            ...state.messagesCache,
            [chatId]: newChatMessages
          }
        }
      }),

    setLoadingOlder: (loading) => set({ loadingOlder: loading }),
    setOlderError: (error) => set({ olderError: error }),

    addMessage: (message) =>
      set((state) => {
        const chatId = message.chatSessionId
        const isForActiveChat = !chatId || !state.activeChatId || state.activeChatId === chatId
        const nextMessages = isForActiveChat
          ? [...state.messages, message]
          : state.messages

        const shouldUpdateCache = Boolean(
          chatId && (isForActiveChat || Object.prototype.hasOwnProperty.call(state.messagesCache, chatId))
        )

        if (!shouldUpdateCache || !chatId) {
          return {
            messages: nextMessages,
            messagesCache: state.messagesCache
          }
        }

        const cacheState = upsertLruCache(
          state.messagesCache,
          state.paginationCache,
          state.scrollPositions,
          chatId,
          [...(state.messagesCache[chatId] ?? []), message],
          state.activeChatId
        )

        return {
          messages: nextMessages,
          ...cacheState
        }
      }),

    removeMessage: (messageId) =>
      set((state) => ({
        messages: state.messages.filter((m) => m.id !== messageId),
        messagesCache: mutateCachedMessage(
          state.messagesCache,
          state.activeChatId,
          messageId,
          (msgs) => msgs.filter((m) => m.id !== messageId)
        )
      })),

    updateMessage: (messageId, content) =>
      set((state) => {
        let changed = false
        const nextMessages = state.messages.map((message) => {
          if (message.id !== messageId) return message
          changed = true
          return { ...message, content }
        })

        return {
          messages: changed ? nextMessages : state.messages,
          messagesCache: mutateCachedMessage(
            state.messagesCache,
            state.activeChatId,
            messageId,
            (msgs) =>
              msgs.map((m) =>
                m.id === messageId ? { ...m, content } : m
              )
          )
        }
      }),

    replaceMessageId: (oldMessageId, newMessageId) =>
      set((state) => ({
        messages: state.messages.map((message) =>
          message.id === oldMessageId
            ? { ...message, id: newMessageId }
            : message
        ),
        messagesCache: mutateCachedMessage(
          state.messagesCache,
          state.activeChatId,
          oldMessageId,
          (msgs) =>
            msgs.map((m) =>
              m.id === oldMessageId ? { ...m, id: newMessageId } : m
            )
        )
      })),

    replaceMessage: (oldMessageId, newMessage) =>
      set((state) => ({
        messages: state.messages.map((message) =>
          message.id === oldMessageId ? newMessage : message
        ),
        messagesCache: mutateCachedMessage(
          state.messagesCache,
          state.activeChatId,
          oldMessageId,
          (msgs) =>
            msgs.map((m) =>
              m.id === oldMessageId ? newMessage : m
            )
        )
      })),

    setStreamingMessageId: (messageId) =>
      set({
        streamingMessageId: messageId
      }),

    setAbortCurrentStream: (abort) =>
      set({
        abortCurrentStream: abort
      }),

    clearMessages: () => {
      get().abortCurrentStream?.()
      set({
        activeChatId: null,
        messages: [],
        nextCursor: null,
        hasMoreOlder: false,
        loadingOlder: false,
        olderError: null,
        streamingMessageId: null,
        abortCurrentStream: null
      })
    },

    clearAll: () => {
      get().abortCurrentStream?.()
      set({
        activeChatId: null,
        messages: [],
        messagesCache: {},
        paginationCache: {},
        scrollPositions: {},
        nextCursor: null,
        hasMoreOlder: false,
        loadingOlder: false,
        olderError: null,
        streamingMessageId: null,
        abortCurrentStream: null,
        loadingMessages: false,
        messageError: null
      })
    },

    setLoadingMessages: (loading) =>
      set({
        loadingMessages: loading
      }),

    setMessageError: (error) =>
      set({
        messageError: error
      })
  }))
