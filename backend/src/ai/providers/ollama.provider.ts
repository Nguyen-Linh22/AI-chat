import {
  normalizeAIInput,
  type AIProvider,
  type AIRequestInput
} from './ai.provider.js'

export class ProviderUnavailableError extends Error {
  statusCode = 503

  constructor(message: string) {
    super(message)
    this.name = 'ProviderUnavailableError'
  }
}

const isConnectionError = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false
  const cause = (error as { cause?: { code?: string } }).cause
  const code = cause?.code || (error as { code?: string }).code
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EHOSTUNREACH' ||
    error.message === 'fetch failed'
  )
}

export class OllamaProvider implements AIProvider {
  private baseUrl: string

  constructor() {
    this.baseUrl =
      process.env.OLLAMA_BASE_URL ||
      'http://localhost:11434'
  }

  private buildRequest(
    input: AIRequestInput,
    model: string,
    stream: boolean
  ): { endpoint: string; body: Record<string, unknown> } {
    if (typeof input === 'string') {
      return {
        endpoint: '/api/generate',
        body: { model, prompt: input, stream }
      }
    }

    const { systemInstruction, messages } = normalizeAIInput(input)
    return {
      endpoint: '/api/chat',
      body: {
        model,
        messages: [
          ...(systemInstruction
            ? [{ role: 'system', content: systemInstruction }]
            : []),
          ...messages
        ],
        stream
      }
    }
  }

  private async fetchOllama(
    endpoint: string,
    body: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<Response> {
    try {
      return await fetch(`${this.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal
      })
    } catch (error) {
      if (signal?.aborted) {
        throw error
      }
      if (isConnectionError(error)) {
        throw new ProviderUnavailableError(
          `Không thể kết nối tới Ollama (${this.baseUrl}). Hãy khởi động Ollama hoặc chuyển sang mô hình AI khác.`
        )
      }
      throw error
    }
  }

  async generateResponse(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): Promise<string> {
    const { endpoint, body } = this.buildRequest(input, model, false)
    const response = await this.fetchOllama(endpoint, body, signal)

    if (!response.ok) {
      throw new Error(
        `Ollama request failed: ${response.status}`
      )
    }

    const data = await response.json()

    return data.message?.content ?? data.response ?? ''
  }

  async *generateResponseStream(
    input: AIRequestInput,
    model: string,
    signal?: AbortSignal
  ): AsyncGenerator<string> {
    const { endpoint, body } = this.buildRequest(input, model, true)
    const response = await this.fetchOllama(endpoint, body, signal)

    if (!response.ok) {
      throw new Error(
        `Ollama request failed: ${response.status}`
      )
    }

    if (!response.body) {
      throw new Error(
        'Ollama không trả về response body'
      )
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()

    let buffer = ''

    while (true) {
      if (signal?.aborted) {
        try {
          await reader.cancel()
        } catch {}
        throw new Error('This operation was aborted')
      }

      const { value, done } =
        await reader.read()

      if (done) {
        break
      }

      buffer += decoder.decode(value, {
        stream: true
      })

      const lines = buffer.split('\n')

      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.trim()) {
          continue
        }

        const data = JSON.parse(line)
        const text = data.message?.content ?? data.response

        if (text) {
          yield text
        }

        if (data.done) {
          return
        }
      }
    }
  }
}
