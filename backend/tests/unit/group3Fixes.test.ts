import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  parseDurationToMs,
  getAuthCookieOptions,
  DEFAULT_AUTH_COOKIE_MAX_AGE_MS
} from '../../src/config/cookie.config.js'
import {
  parseAiTimeoutMs,
  DEFAULT_AI_TIMEOUT_MS
} from '../../src/ai/ai.config.js'
import {
  buildChatRequest,
  CHAT_SYSTEM_INSTRUCTION
} from '../../src/ai/prompts/chat.prompt.js'
import {
  getAIInputLength,
  type AIPromptInput
} from '../../src/ai/providers/ai.provider.js'

const {
  geminiGenerateContentMock,
  geminiGenerateContentStreamMock,
  openaiResponsesCreateMock,
  groqCompletionsCreateMock
} = vi.hoisted(() => ({
  geminiGenerateContentMock: vi.fn(),
  geminiGenerateContentStreamMock: vi.fn(),
  openaiResponsesCreateMock: vi.fn(),
  groqCompletionsCreateMock: vi.fn()
}))

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContent: geminiGenerateContentMock,
      generateContentStream: geminiGenerateContentStreamMock
    }
  }
}))

vi.mock('openai', () => ({
  default: class {
    responses = {
      create: openaiResponsesCreateMock
    }
  }
}))

vi.mock('groq-sdk', () => ({
  default: class {
    chat = {
      completions: {
        create: groqCompletionsCreateMock
      }
    }
  }
}))

import { GeminiProvider } from '../../src/ai/providers/gemini.provider.js'
import { OpenAIProvider } from '../../src/ai/providers/openai.provider.js'
import { GroqProvider } from '../../src/ai/providers/groq.provider.js'
import { OllamaProvider } from '../../src/ai/providers/ollama.provider.js'

describe('Group 3 Backend Fixes (#17, #18)', () => {
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    if (originalJwtExpiresIn === undefined) {
      delete process.env.JWT_EXPIRES_IN
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiresIn
    }
    vi.unstubAllGlobals()
  })

  describe('#17 cookie.maxAge sync with JWT_EXPIRES_IN & AI_TIMEOUT_MS NaN guard', () => {
    it('parseDurationToMs parses common JWT_EXPIRES_IN units and falls back safely', () => {
      expect(parseDurationToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000)
      expect(parseDurationToMs('1h')).toBe(60 * 60 * 1000)
      expect(parseDurationToMs('15m')).toBe(15 * 60 * 1000)
      expect(parseDurationToMs('30s')).toBe(30 * 1000)
      expect(parseDurationToMs('3600')).toBe(3600 * 1000)
      expect(parseDurationToMs(120)).toBe(120 * 1000)
      expect(parseDurationToMs('invalid')).toBe(DEFAULT_AUTH_COOKIE_MAX_AGE_MS)
      expect(parseDurationToMs('-5h')).toBe(DEFAULT_AUTH_COOKIE_MAX_AGE_MS)
      expect(parseDurationToMs('')).toBe(DEFAULT_AUTH_COOKIE_MAX_AGE_MS)
    })

    it('getAuthCookieOptions reflects JWT_EXPIRES_IN dynamically', () => {
      process.env.JWT_EXPIRES_IN = '2h'
      expect(getAuthCookieOptions().maxAge).toBe(2 * 60 * 60 * 1000)

      process.env.JWT_EXPIRES_IN = 'not-valid'
      expect(getAuthCookieOptions().maxAge).toBe(DEFAULT_AUTH_COOKIE_MAX_AGE_MS)
    })

    it('parseAiTimeoutMs guards NaN, 0, negative, and empty values', () => {
      expect(parseAiTimeoutMs(undefined)).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('')).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('abc')).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('NaN')).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('0')).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('-1000')).toBe(DEFAULT_AI_TIMEOUT_MS)
      expect(parseAiTimeoutMs('45000')).toBe(45_000)
    })
  })

  describe('#18 Multi-turn Messages + systemInstruction across all 4 AIProviders', () => {
    const sampleInput: AIPromptInput = buildChatRequest(
      'Giải thích thêm đi',
      [
        { role: 'user', content: 'TypeScript là gì?' },
        { role: 'assistant', content: 'TypeScript là superset của JavaScript.' }
      ],
      'Tên file: notes.txt\nNội dung file:\nGhi chú nội bộ',
      '[Chunk 0]\nTài liệu nội bộ về TS'
    )

    it('buildChatRequest builds structured systemInstruction + multi-turn messages', () => {
      expect(sampleInput.systemInstruction).toBe(CHAT_SYSTEM_INSTRUCTION)
      expect(sampleInput.messages).toHaveLength(3)
      expect(sampleInput.messages[0]).toEqual({
        role: 'user',
        content: 'TypeScript là gì?'
      })
      expect(sampleInput.messages[1]).toEqual({
        role: 'assistant',
        content: 'TypeScript là superset của JavaScript.'
      })
      expect(sampleInput.messages[2].role).toBe('user')
      expect(sampleInput.messages[2].content).toContain('<system_knowledge>')
      expect(sampleInput.messages[2].content).toContain('Tài liệu nội bộ về TS')
      expect(sampleInput.messages[2].content).toContain('Tên file: notes.txt')
      expect(sampleInput.messages[2].content).toContain('Giải thích thêm đi')
      expect(getAIInputLength(sampleInput)).toBeGreaterThan(CHAT_SYSTEM_INSTRUCTION.length)
    })

    it('GeminiProvider passes multi-turn contents (user/model) and config.systemInstruction', async () => {
      geminiGenerateContentMock.mockResolvedValueOnce({ text: 'Gemini reply' })

      const provider = new GeminiProvider('fake-key')
      const reply = await provider.generateResponse(sampleInput, 'gemini-3.6-flash')

      expect(reply).toBe('Gemini reply')
      expect(geminiGenerateContentMock).toHaveBeenCalledWith({
        model: 'gemini-3.6-flash',
        contents: [
          { role: 'user', parts: [{ text: 'TypeScript là gì?' }] },
          { role: 'model', parts: [{ text: 'TypeScript là superset của JavaScript.' }] },
          { role: 'user', parts: [{ text: sampleInput.messages[2].content }] }
        ],
        config: {
          systemInstruction: CHAT_SYSTEM_INSTRUCTION,
          abortSignal: undefined
        }
      })
    })

    it('OpenAIProvider passes native instructions and multi-turn input array', async () => {
      openaiResponsesCreateMock.mockResolvedValueOnce({ output_text: 'OpenAI reply' })

      const provider = new OpenAIProvider('fake-key')
      const reply = await provider.generateResponse(sampleInput, 'gpt-5-mini')

      expect(reply).toBe('OpenAI reply')
      expect(openaiResponsesCreateMock).toHaveBeenCalledWith(
        {
          model: 'gpt-5-mini',
          instructions: CHAT_SYSTEM_INSTRUCTION,
          input: sampleInput.messages
        },
        { signal: undefined }
      )
    })

    it('GroqProvider passes system message followed by multi-turn messages', async () => {
      groqCompletionsCreateMock.mockResolvedValueOnce({
        choices: [{ message: { content: 'Groq reply' } }]
      })

      const provider = new GroqProvider('fake-key')
      const reply = await provider.generateResponse(sampleInput, 'openai/gpt-oss-20b')

      expect(reply).toBe('Groq reply')
      expect(groqCompletionsCreateMock).toHaveBeenCalledWith(
        {
          model: 'openai/gpt-oss-20b',
          messages: [
            { role: 'system', content: CHAT_SYSTEM_INSTRUCTION },
            ...sampleInput.messages
          ]
        },
        { signal: undefined }
      )
    })

    it('OllamaProvider calls /api/chat with system + multi-turn messages for structured input', async () => {
      const fetchMock = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: { role: 'assistant', content: 'Ollama reply' } })
      })
      vi.stubGlobal('fetch', fetchMock)

      const provider = new OllamaProvider()
      const reply = await provider.generateResponse(sampleInput, 'qwen3:1.7b')

      expect(reply).toBe('Ollama reply')
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/api\/chat$/),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            model: 'qwen3:1.7b',
            messages: [
              { role: 'system', content: CHAT_SYSTEM_INSTRUCTION },
              ...sampleInput.messages
            ],
            stream: false
          })
        })
      )
    })
  })
})
