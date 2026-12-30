import { GoogleGenAI } from '@google/genai'
import { prisma } from '../lib/prisma.js'

let aiClient: GoogleGenAI | null = null

const getAiClient = (): GoogleGenAI => {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    })
  }
  return aiClient
}

const RAG_AVAILABILITY_TTL_MS = 60_000
let ragAvailabilityCache: { hasChunks: boolean; checkedAt: number } | null = null

export const resetRagAvailabilityCache = (): void => {
  ragAvailabilityCache = null
}

async function hasIndexedChunks(): Promise<boolean> {
  if (typeof prisma.documentChunk?.findFirst !== 'function') {
    return true
  }

  const now = Date.now()
  if (
    ragAvailabilityCache &&
    now - ragAvailabilityCache.checkedAt < RAG_AVAILABILITY_TTL_MS
  ) {
    return ragAvailabilityCache.hasChunks
  }

  const existing = await prisma.documentChunk.findFirst({
    where: {
      document: {
        status: 'READY'
      }
    },
    select: { id: true }
  })

  const hasChunks = existing !== null
  ragAvailabilityCache = { hasChunks, checkedAt: now }
  return hasChunks
}

async function embedText(text: string): Promise<number[]> {
  const response = await getAiClient().models.embedContent({
    model: 'gemini-embedding-2',
    contents: text,
    config: {
      outputDimensionality: 768,
    },
  })

  const values = response.embeddings?.[0]?.values

  if (!values) {
    throw new Error('Không nhận được embedding từ Gemini.')
  }

  return values
}

export const RAG_DISTANCE_THRESHOLD = 0.38

export function filterRelevantChunks<T extends { distance: number }>(
  results: T[],
  threshold = RAG_DISTANCE_THRESHOLD
): T[] {
  return results.filter(
    (item) => typeof item.distance === 'number' && item.distance <= threshold
  )
}

export async function semanticSearch(
  query: string,
  limit = 3,
) {
  if (process.env.NODE_ENV !== 'test' && !process.env.GEMINI_API_KEY) {
    return []
  }

  if (!(await hasIndexedChunks())) {
    return []
  }

  const queryEmbedding = await embedText(query)

  const results = await prisma.$queryRaw<
    Array<{
      id: string
      content: string
      chunkIndex: number
      imageUrl: string | null
      distance: number
    }>
  >`
    SELECT
      "id",
      "content",
      "chunkIndex",
      "imageUrl",
      "embedding" <=> ${JSON.stringify(queryEmbedding)}::vector AS distance
    FROM "DocumentChunk"
    WHERE "embedding" IS NOT NULL
    ORDER BY "embedding" <=> ${JSON.stringify(queryEmbedding)}::vector
    LIMIT ${limit}
  `

  return results
}

export function buildContext(
  results: Array<{
    content: string
    chunkIndex: number
    imageUrl?: string | null
  }>,
): string {
  return results
    .map((result) => {
      const chunkText = `[Chunk ${result.chunkIndex}]\n${result.content}`

      if (result.imageUrl && result.imageUrl.trim()) {
        return `${chunkText}\n\n[Image URL]\n${result.imageUrl.trim()}`
      }

      return chunkText
    })
    .join('\n\n')
}

export function buildRagPrompt(
  question: string,
  context: string,
): string {
  return `Hãy trả lời câu hỏi dựa trên thông tin trong CONTEXT bên dưới.

Nếu CONTEXT không chứa đủ thông tin để trả lời, hãy nói rằng không tìm thấy thông tin phù hợp trong tài liệu.

CONTEXT:
${context}

CÂU HỎI:
${question}
`
}