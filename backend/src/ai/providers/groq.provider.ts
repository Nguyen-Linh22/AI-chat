import Groq from 'groq-sdk'
import {
  normalizeAIInput,
  type AIProvider,
  type AIRequestInput
} from './ai.provider.js'

const buildGroqMessages = (input: AIRequestInput) => {
  const { systemInstruction, messages } = normalizeAIInput(input)
  return [
    ...(systemInstruction
      ? [{ role: 'system' as const, content: systemInstruction }]
      : []),
    ...messages.map((message) => ({
      role: message.role,
      content: message.content
    }))
  ]
}

export class GroqProvider implements AIProvider {
  private client: Groq

  constructor(apiKey: string) {
    this.client = new Groq({
      apiKey
    })
  }

  async generateResponse(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): Promise<string> {
    const response =
      await this.client.chat.completions.create(
        {
          model,
          messages: buildGroqMessages(input)
        },
        {
          signal
        }
      )

    return (
      response.choices[0]?.message?.content ??
      ''
    )
  }

  async *generateResponseStream(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const stream =
      await this.client.chat.completions.create(
        {
          model,
          messages: buildGroqMessages(input),
          stream: true
        },
        {
          signal
        }
      )

    for await (const chunk of stream) {
      if (signal?.aborted) {
        throw new Error('This operation was aborted')
      }

      const content =
        chunk.choices[0]?.delta?.content

      if (content) {
        yield content
      }
    }
  }
}
