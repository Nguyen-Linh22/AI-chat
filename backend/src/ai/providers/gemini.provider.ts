import { GoogleGenAI } from '@google/genai'
import {
  normalizeAIInput,
  type AIProvider,
  type AIRequestInput
} from './ai.provider.js'

const buildGeminiParams = (input: AIRequestInput, signal?: AbortSignal) => {
  if (typeof input === 'string') {
    return {
      contents: input,
      config: {
        abortSignal: signal
      }
    }
  }

  const { systemInstruction, messages } = normalizeAIInput(input)
  return {
    contents: messages.map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }]
    })),
    config: {
      ...(systemInstruction ? { systemInstruction } : {}),
      abortSignal: signal
    }
  }
}

export class GeminiProvider implements AIProvider {
  private client: GoogleGenAI

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({
      apiKey
    })
  }

  async generateResponse(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): Promise<string> {
    const { contents, config } = buildGeminiParams(input, signal)
    const response =
      await this.client.models.generateContent({
        model,
        contents,
        config
      })

    return response.text ?? ''
  }

  async *generateResponseStream(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const { contents, config } = buildGeminiParams(input, signal)
    const stream =
      await this.client.models.generateContentStream({
        model,
        contents,
        config
      })

    for await (const chunk of stream) {
      if (signal?.aborted) {
        throw new Error('This operation was aborted')
      }

      const text = chunk.text

      if (text) {
        yield text
      }
    }
  }
}
