import { prisma } from '../../lib/prisma.js'
import type { ChatContextMessage } from './chat.context.js'


export interface ChatHistoryOptions {
  excludeMessageId?: string
  beforeCreatedAt?: Date
}

export const getChatHistory = async (
  chatId: string,
  userId: string,
  limit = 20,
  options?: ChatHistoryOptions
): Promise<ChatContextMessage[] | null> => {
  const chat = await prisma.chatSession.findFirst({
    where: {
      id: chatId,
      userId
    }
  })

  if (!chat) {
    return null
  }

  const messages = await prisma.message.findMany({
    where: {
      sessionId: chatId,
      ...(options?.excludeMessageId
        ? { id: { not: options.excludeMessageId } }
        : {}),
      ...(options?.beforeCreatedAt
        ? { createdAt: { lt: options.beforeCreatedAt } }
        : {})
    },
    orderBy: [
      { createdAt: 'desc' },
      { id: 'desc' }
    ],
    take: limit
  })

  // Truy vấn desc để lấy N tin nhắn mới nhất rồi đảo ngược về thứ tự thời gian tăng dần cho LLM
  return messages.reverse().map((message) => ({
    role:
      message.role === 'user'
        ? 'user'
        : 'assistant',
    content: message.content
  }))
}