import { getChatHistory } from './context/chat-history.service.js'
import { buildChatRequest, MAX_AI_CONTEXT_CHARS } from './prompts/chat.prompt.js'
import { getAIInputLength } from './providers/ai.provider.js'
import { generateAIResponse } from './ai.service.js'
import { getModelById } from './model.registry.js'

export const generateChatResponse = async (
  chatId: string,
  userId: string,
  userMessage: string,
  modelId: string,
  signal?: AbortSignal,
  excludeMessageId?: string
): Promise<string | null> => {
  const history = await getChatHistory(
    chatId,
    userId,
    20,
    excludeMessageId ? { excludeMessageId } : undefined
  )

  if (!history) {
    return null
  }

  const selectedModel = getModelById(modelId)

  if (!selectedModel) {
    throw new Error(
      `AI model không được hỗ trợ: ${modelId}`
    )
  }

  if (selectedModel.available === false) {
    const error = new Error(
      selectedModel.disabledReason || `AI model không khả dụng: ${modelId}`
    )
    ;(error as any).statusCode = 400
    throw error
  }

  const aiRequest = buildChatRequest(
    userMessage,
    history,
    ''
  )

  if (getAIInputLength(aiRequest) > MAX_AI_CONTEXT_CHARS) {
    const error = new Error('Nội dung cuộc trò chuyện quá lớn để xử lý.')
    ;(error as any).statusCode = 413
    throw error
  }

  const response = await generateAIResponse(
    aiRequest,
    selectedModel.model,
    selectedModel.provider,
    signal
  )

  return response
}
