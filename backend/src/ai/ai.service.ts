import type { AIProviderName } from './ai.config.js'
import { createAIProvider } from './ai.router.js'
import type { AIRequestInput } from './providers/ai.provider.js'

export const generateAIResponse = async (
  input: AIRequestInput,
  model: string,
  providerName: AIProviderName,
  signal?: AbortSignal
): Promise<string> => {
  const provider = createAIProvider(
    providerName
  )

  return provider.generateResponse(
    input,
    model,
    signal
  )
}
