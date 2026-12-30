import { prisma } from '../lib/prisma.js'
import { cleanupCloudinaryAttachments } from './cloudinary.service.js'

export const DEFAULT_CHAT_TITLE = 'Đoạn chat mới'
export const MAX_CHAT_TITLE_LENGTH = 50

export const buildAutoChatTitle = (content: string): string => {
  const normalized = content.replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  if (normalized.length <= MAX_CHAT_TITLE_LENGTH) {
    return normalized
  }
  return `${normalized.slice(0, MAX_CHAT_TITLE_LENGTH - 3).trimEnd()}...`
}

export const createMessage = async (
  chatId: string,
  userId: string,
  content: string
) => {
  const chat = await prisma.chatSession.findFirst({
    where: {
      id: chatId,
      userId
    }
  })

  if (!chat) {
    return null
  }

  const message = await prisma.message.create({
    data: {
      sessionId: chatId,
      role: 'user',
      content
    }
  })

  const autoTitle =
    chat.title === DEFAULT_CHAT_TITLE ? buildAutoChatTitle(content) : ''

  await prisma.chatSession.update({
    where: { id: chatId },
    data: {
      updatedAt: new Date(),
      ...(autoTitle ? { title: autoTitle } : {})
    }
  })

  return message
}

export const getMessages = async (
  chatId: string,
  userId: string,
  page: number = 1,
  limit: number = 30,
  before?: string
) => {
  const chat = await prisma.chatSession.findFirst({
    where: {
      id: chatId,
      userId
    }
  })

  if (!chat) {
    return null
  }

  // Cap limit between 1 and 50 per requirement
  const effectiveLimit = Math.min(Math.max(limit, 1), 50)

  let messages: any[] = []
  let hasMore = false
  let nextCursor: string | null = null

  if (before) {
    const cursorMessage = await prisma.message.findFirst({
      where: {
        id: before,
        sessionId: chatId
      }
    })

    if (!cursorMessage) {
      return {
        messages: [],
        nextCursor: null,
        hasMore: false,
        pagination: {
          page,
          limit: effectiveLimit,
          total: 0,
          totalPages: 0
        }
      }
    }

    // Query messages strictly older than the cursor message:
    // createdAt < cursor.createdAt OR (createdAt == cursor.createdAt AND id < cursor.id)
    const rawMessages = await prisma.message.findMany({
      where: {
        sessionId: chatId,
        OR: [
          { createdAt: { lt: cursorMessage.createdAt } },
          {
            createdAt: cursorMessage.createdAt,
            id: { lt: cursorMessage.id }
          }
        ]
      },
      include: {
        attachments: true
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' }
      ],
      take: effectiveLimit + 1
    })

    if (rawMessages.length > effectiveLimit) {
      hasMore = true
      const sliced = rawMessages.slice(0, effectiveLimit)
      nextCursor = sliced[sliced.length - 1].id
      messages = sliced.reverse()
    } else {
      hasMore = false
      nextCursor = null
      messages = rawMessages.reverse()
    }
  } else {
    // Initial fetch: newest messages
    const rawMessages = await prisma.message.findMany({
      where: {
        sessionId: chatId
      },
      include: {
        attachments: true
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' }
      ],
      take: effectiveLimit + 1
    })

    if (rawMessages.length > effectiveLimit) {
      hasMore = true
      const sliced = rawMessages.slice(0, effectiveLimit)
      nextCursor = sliced[sliced.length - 1].id
      messages = sliced.reverse()
    } else {
      hasMore = false
      nextCursor = null
      messages = rawMessages.reverse()
    }
  }

  const total = await prisma.message.count({
    where: {
      sessionId: chatId
    }
  })

  const normalizedMessages = messages.map((message) => ({
    ...message,
    attachments: message.attachments.map((attachment: any) => ({
      ...attachment,
      sizeBytes: attachment.sizeBytes.toString()
    }))
  }))

  return {
    messages: normalizedMessages,
    nextCursor,
    hasMore,
    pagination: {
      page,
      limit: effectiveLimit,
      total,
      totalPages: Math.ceil(total / effectiveLimit)
    }
  }
}

export const deleteMessage = async (
  chatId: string,
  messageId: string,
  userId: string
) => {
  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      sessionId: chatId,
      session: {
        userId
      }
    },
    include: {
      attachments: true
    }
  })

  if (!message) {
    return null
  }

  await prisma.message.delete({
    where: {
      id: messageId
    }
  })

  if (message.attachments && message.attachments.length > 0) {
    await cleanupCloudinaryAttachments(message.attachments)
  }

  return {
    ...message,
    attachments: message.attachments?.map((attachment: any) => ({
      ...attachment,
      ...(attachment.sizeBytes !== undefined
        ? { sizeBytes: attachment.sizeBytes.toString() }
        : {})
    })) ?? []
  }
}

export const createAssistantMessage = async (
  chatId: string,
  userId: string,
  content: string
) => {
  const chat = await prisma.chatSession.findFirst({
    where: {
      id: chatId,
      userId
    }
  })

  if (!chat) {
    return null
  }

  const message = await prisma.message.create({
    data: {
      sessionId: chatId,
      role: 'ai',
      content
    }
  })

  await prisma.chatSession.update({
    where: { id: chatId },
    data: { updatedAt: new Date() }
  })

  return message
}

export const updateAssistantMessage = async (
  chatId: string,
  messageId: string,
  userId: string,
  content: string
) => {
  const message = await prisma.message.findFirst({
    where: {
      id: messageId,
      sessionId: chatId,
      role: 'ai',
      session: {
        userId
      }
    }
  })

  if (!message) {
    return null
  }

  const updatedMessage =
    await prisma.message.update({
      where: {
        id: messageId
      },
      data: {
        content
      }
    })

  await prisma.chatSession.update({
    where: { id: chatId },
    data: { updatedAt: new Date() }
  })

  return updatedMessage
}