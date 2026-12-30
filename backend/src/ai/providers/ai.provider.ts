export interface AIMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AIPromptInput {
  systemInstruction: string
  messages: AIMessage[]
}

export type AIRequestInput = string | AIPromptInput

export interface NormalizedAIInput {
  systemInstruction?: string
  messages: AIMessage[]
}

export const normalizeAIInput = (input: AIRequestInput): NormalizedAIInput => {
  if (typeof input === 'string') {
    return {
      messages: [{ role: 'user', content: input }]
    }
  }

  return {
    systemInstruction: input.systemInstruction,
    messages: input.messages
  }
}

export const getAIInputLength = (input: AIRequestInput): number => {
  if (typeof input === 'string') {
    return input.length
  }

  return (
    input.systemInstruction.length +
    input.messages.reduce((sum, message) => sum + message.content.length, 0)
  )
}

export interface AIProvider {
  generateResponse(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): Promise<string>

  generateResponseStream(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string>
}
