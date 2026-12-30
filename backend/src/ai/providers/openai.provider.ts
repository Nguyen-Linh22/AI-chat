import OpenAI from 'openai'
import {
  normalizeAIInput,
  type AIProvider,
  type AIRequestInput
} from './ai.provider.js'

const buildOpenAIParams = (input: AIRequestInput) => {
  if (typeof input === 'string') {
    return { input }
  }

  const { systemInstruction, messages } = normalizeAIInput(input)
  return {
    ...(systemInstruction ? { instructions: systemInstruction } : {}),
    input: messages.map((message) => ({
      role: message.role,
      content: message.content
    }))
  }
}

export class OpenAIProvider implements AIProvider {
  private client: OpenAI

  constructor(apiKey: string) {
    this.client = new OpenAI({
      apiKey
    })
  }

  async generateResponse(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): Promise<string> {
    const response = await this.client.responses.create(
      {
        model,
        ...buildOpenAIParams(input)
      },
      { signal }
    )

    return response.output_text
  }

  async *generateResponseStream(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const stream = await this.client.responses.create(
      {
        model,
        ...buildOpenAIParams(input),
        stream: true
      },
      { signal }
    )

    for await (const event of stream) {
      if (signal?.aborted) {
        throw new Error('This operation was aborted')
      }

      if (
        event.type ===
        'response.output_text.delta'
      ) {
        yield event.delta
      }
    }
  }
}
